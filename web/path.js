'use strict';

/** The slice of node:path the service layer uses, for forward-slash paths. */

function join(...parts) {
  const joined = parts.filter((p) => p !== '' && p != null).map(String).join('/');
  return joined.replace(/\/{2,}/g, '/') || '.';
}

function dirname(file) {
  const text = String(file).replace(/\/+$/, '');
  const at = text.lastIndexOf('/');
  if (at < 0) return '.';
  return at === 0 ? '/' : text.slice(0, at);
}

function basename(file) {
  const text = String(file).replace(/\/+$/, '');
  return text.slice(text.lastIndexOf('/') + 1);
}

module.exports = { join, dirname, basename, sep: '/' };
