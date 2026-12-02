'use strict';

/**
 * Entry point of the web version. The service layer that the desktop app runs
 * in Electron's main process runs here, in the page, and is offered to the
 * renderer under the same name the Electron preload uses, so renderer/bridge.js
 * picks it up unchanged.
 *
 * Differences from the desktop app:
 *  - settings and the notebook live in this browser's localStorage;
 *  - the library cache is in memory, for the life of the tab;
 *  - the API key is stored as typed (a browser has no OS keychain);
 *  - the local-pipe provider is not offered.
 */

/* global __SEFARIA_LENS_VERSION__ */

const { createService } = require('../src/service.js');
const { PROVIDERS } = require('../src/llm.js');
const { storageKey } = require('./fs.js');

const APP_DATA = '/sefaria-lens';

delete PROVIDERS.freebuff;

const service = createService({
  appDataDir: APP_DATA,
  version: typeof __SEFARIA_LENS_VERSION__ === 'string' ? __SEFARIA_LENS_VERSION__ : 'web',
  platform: 'web',
});

// The other hosts copy everything that crosses the bridge (IPC, JSON). Do the
// same, so the page can never edit an object the cache still holds.
function copy(value) {
  return value === undefined ? value : structuredClone(value);
}

const listeners = new Set();
function emit(payload) {
  for (const cb of listeners) {
    try { cb(copy(payload)); } catch { /* a listener error is not fatal */ }
  }
}

window.sefariaLens = {
  isDesktop: false,
  platform: 'web',
  rpc: async (method, params) => copy(await service.call(method, copy(params) || {}, { emit })),
  openExternal: (url) => {
    if (/^https?:\/\//i.test(String(url))) window.open(String(url), '_blank', 'noopener');
  },
  onEvent: (cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
};

// Leaving the page means nobody will read the answer.
window.addEventListener('pagehide', () => { service.abortAll(); });

// Another tab of the app saved: read its version instead of writing ours over it.
window.addEventListener('storage', (event) => {
  if (event.key === storageKey(`${APP_DATA}/notebook.json`)) service.study.load();
  if (event.key === storageKey(`${APP_DATA}/settings.json`)) service.settings.load();
});
