'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const nodeCrypto = require('node:crypto');

const { buildWeb, bundle, collect, webIndex } = require('../tools/build-web.js');
const webCrypto = require('../web/crypto.js');
const webPath = require('../web/path.js');

/** A page just big enough for the bundle: storage, a network stub, listeners. */
function fakePage({ stored = {}, respond } = {}) {
  const data = new Map(Object.entries(stored));
  const requests = [];
  const handlers = {};
  const localStorage = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
  const window = {
    addEventListener: (name, fn) => { handlers[name] = fn; },
    open: () => {},
  };
  const context = vm.createContext({
    window,
    localStorage,
    document: { addEventListener: () => {}, getElementById: () => null },
    fetch: async (url, init) => {
      requests.push({ url: String(url), init });
      const body = respond ? respond(String(url), init) : {};
      return { ok: true, status: 200, text: async () => JSON.stringify(body) };
    },
    TextEncoder, TextDecoder, URL, URLSearchParams, AbortController, structuredClone, setTimeout, clearTimeout, console,
    crypto: nodeCrypto.webcrypto,
  });
  return { context, window, data, requests, handlers };
}

function runBundle(page) {
  vm.runInContext(bundle({ version: '9.9.9' }), page.context, { filename: 'service.js' });
  return page.window.sefariaLens;
}

test('the browser SHA-1 matches Node for ASCII, Hebrew and block-boundary lengths', () => {
  const inputs = ['', 'abc', 'בְּרֵאשִׁית בָּרָא', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(64), 'x'.repeat(1000)];
  for (const input of inputs) {
    const expected = nodeCrypto.createHash('sha1').update(input).digest('hex');
    assert.strictEqual(webCrypto.sha1Hex(input), expected, `sha1 of ${JSON.stringify(input.slice(0, 12))}…`);
  }
  const chained = webCrypto.createHash('sha1').update('a|').update('b').digest('hex');
  assert.strictEqual(chained, nodeCrypto.createHash('sha1').update('a|').update('b').digest('hex'));
});

test('the browser path helpers agree with node:path for the calls the service makes', () => {
  assert.strictEqual(webPath.join('/sefaria-lens', 'cache'), path.posix.join('/sefaria-lens', 'cache'));
  assert.strictEqual(webPath.dirname('/sefaria-lens/notebook.json'), '/sefaria-lens');
  assert.strictEqual(webPath.basename('/sefaria-lens/notebook.json'), 'notebook.json');
});

test('the bundle reaches every src module through a browser stand-in, never a bare node: built-in', () => {
  const modules = collect();
  assert.ok(modules['src/service.js'] && modules['src/study.js'] && modules['web/main.js']);
  for (const [id, { requires }] of Object.entries(modules)) {
    for (const [spec, target] of Object.entries(requires)) {
      assert.ok(modules[target], `${id} requires ${spec}, which resolved to nothing`);
      if (spec.startsWith('node:')) assert.match(target, /^web\//);
    }
  }
});

test('the bundle runs in a page and answers app.info as the web platform', async () => {
  const page = fakePage();
  const api = runBundle(page);
  assert.strictEqual(api.isDesktop, false);
  const info = await api.rpc('app.info');
  assert.strictEqual(info.platform, 'web');
  assert.strictEqual(info.version, '9.9.9');
  assert.ok(info.providers.ollama);
  assert.strictEqual(info.providers.freebuff, undefined, 'the local-pipe provider is desktop only');
});

test('the notebook and settings persist in localStorage; the cache does not', async () => {
  const page = fakePage();
  const api = runBundle(page);
  await api.rpc('study.savePassage', { ref: 'Genesis 1:1', note: 'first words' });
  await api.rpc('settings.set', { fontSize: 24 });
  assert.deepStrictEqual([...page.data.keys()].sort(), [
    'sefaria-lens:file:/sefaria-lens/notebook.json',
    'sefaria-lens:file:/sefaria-lens/settings.json',
  ]);

  // A reload: a new page over the same storage.
  const again = fakePage({ stored: Object.fromEntries(page.data) });
  const reloaded = runBundle(again);
  const list = await reloaded.rpc('study.list');
  assert.strictEqual(list.items.length, 1);
  assert.strictEqual(list.items[0].note, 'first words');
  assert.strictEqual((await reloaded.rpc('settings.get')).fontSize, 24);
});

test('a note is refused, not lost silently, when the browser will not store it', async () => {
  const page = fakePage();
  const api = runBundle(page);
  page.context.localStorage.setItem = () => { throw Object.assign(new Error('exceeded the quota'), { name: 'QuotaExceededError' }); };
  await assert.rejects(api.rpc('study.savePassage', { ref: 'Genesis 1:2', note: 'will not fit' }));
  assert.strictEqual((await api.rpc('study.list')).items.length, 0);
});

test('requests to Sefaria leave the page without headers a browser preflight would refuse', async () => {
  const page = fakePage({ respond: () => ({ calendar_items: [] }) });
  const api = runBundle(page);
  await api.rpc('calendar.today', {});
  assert.ok(page.requests.length >= 1);
  const { url, init } = page.requests[0];
  assert.match(url, /^https:\/\/www\.sefaria\.org\/api\/calendars/);
  assert.strictEqual(init.headers['User-Agent'], undefined);
  assert.strictEqual(init.headers['Content-Type'], undefined, 'a GET carries no Content-Type');
});

test('what the page gets back is a copy, so it cannot edit what the service holds', async () => {
  const page = fakePage();
  const api = runBundle(page);
  const first = await api.rpc('settings.get');
  first.fontSize = 99;
  assert.notStrictEqual((await api.rpc('settings.get')).fontSize, 99);
});

test('another tab saving the notebook is picked up instead of overwritten', async () => {
  const page = fakePage();
  const api = runBundle(page);
  const key = 'sefaria-lens:file:/sefaria-lens/notebook.json';
  const other = fakePage();
  await runBundle(other).rpc('study.savePassage', { ref: 'Exodus 3:14', note: 'from the other tab' });
  page.data.set(key, other.data.get(key));
  page.handlers.storage({ key });
  const list = await api.rpc('study.list');
  assert.strictEqual(list.items.length, 1);
  assert.strictEqual(list.items[0].ref, 'Exodus 3:14');
});

test('the web index loads the bundle before the bridge and may reach the network', () => {
  const html = webIndex(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8'));
  assert.ok(html.indexOf('src="service.js"') < html.indexOf('src="bridge.js"'));
  assert.match(html, /connect-src https: http:\/\/localhost:\* http:\/\/127\.0\.0\.1:\*/);
  assert.match(html, /script-src 'self'/, 'scripts still come only from the site itself');
  assert.throws(() => webIndex('<html></html>'));
});

test('buildWeb writes a complete site and leaves the renderer as it was', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sefaria-lens-web-'));
  const before = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8');
  const result = buildWeb({ outDir });
  for (const name of ['index.html', 'service.js', 'bridge.js', 'app.js', 'notebook.js', 'calendar.js', 'styles.css', '.nojekyll']) {
    assert.ok(fs.existsSync(path.join(outDir, name)), `${name} is in the build`);
  }
  assert.strictEqual(result.version, require('../package.json').version);
  assert.strictEqual(fs.readFileSync(path.join(__dirname, '..', 'renderer', 'index.html'), 'utf8'), before);
  fs.rmSync(outDir, { recursive: true, force: true });
});
