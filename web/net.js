'use strict';

/** node:net does not exist in a browser; the local-pipe provider is desktop only. */
function unavailable() {
  const err = new Error('Local pipes are only available in the desktop app.');
  err.code = 'ENOTSUP';
  throw err;
}

module.exports = { connect: unavailable, createConnection: unavailable };
