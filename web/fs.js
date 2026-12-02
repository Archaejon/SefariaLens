'use strict';

/**
 * The slice of node:fs the service layer uses, over the browser's localStorage.
 *
 * Settings and the notebook are small files that must survive a reload, so
 * each is one localStorage entry. The cache folder is refused outright: the
 * Cache class then keeps its entries in memory only, which leaves the storage
 * quota (about 5 MB) to the notebook.
 *
 * A write that the browser refuses (quota, storage disabled) throws, exactly
 * as a failed disk write does, so the notebook reports it rather than
 * pretending a note was saved.
 */

const PREFIX = 'sefaria-lens:file:';

function fail(code, file) {
  const err = new Error(`${code}: ${file}`);
  err.code = code;
  return err;
}

function isCachePath(file) {
  return /(^|\/)cache(\/|$)/.test(String(file));
}

function storage() {
  // Reading the property itself can throw when storage is blocked.
  return globalThis.localStorage;
}

/** The localStorage key a file is kept under. */
function storageKey(file) {
  return PREFIX + String(file);
}

function mkdirSync(dir) {
  if (isCachePath(dir)) throw fail('EROFS', dir);
}

function readFileSync(file) {
  if (isCachePath(file)) throw fail('ENOENT', file);
  let value;
  try {
    value = storage().getItem(storageKey(file));
  } catch {
    throw fail('EACCES', file);
  }
  if (value === null || value === undefined) throw fail('ENOENT', file);
  return value;
}

function writeFileSync(file, body) {
  if (isCachePath(file)) throw fail('EROFS', file);
  try {
    storage().setItem(storageKey(file), String(body));
  } catch (err) {
    const full = err && /quota/i.test(`${err.name} ${err.message}`);
    throw fail(full ? 'ENOSPC' : 'EACCES', file);
  }
}

function unlinkSync(file) {
  if (isCachePath(file)) throw fail('ENOENT', file);
  try { storage().removeItem(storageKey(file)); } catch { throw fail('EACCES', file); }
}

function renameSync(from, to) {
  writeFileSync(to, readFileSync(from));
  unlinkSync(from);
}

const promises = {
  readdir: async (dir) => { throw fail('ENOENT', dir); },
  stat: async (file) => { throw fail('ENOENT', file); },
  unlink: async (file) => unlinkSync(file),
  writeFile: async (file, body) => writeFileSync(file, body),
};

module.exports = {
  mkdirSync, readFileSync, writeFileSync, unlinkSync, renameSync, promises, storageKey,
};
