'use strict';

/** node:os, as far as the service layer asks: a place for temporary files. */
module.exports = {
  tmpdir: () => '/tmp',
  platform: () => 'browser',
};
