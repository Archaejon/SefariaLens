'use strict';

/**
 * The slice of node:crypto the service layer uses. The hashes only name cache
 * entries and requests in flight, and the callers need them synchronously,
 * which rules out crypto.subtle. So SHA-1 is written out here.
 */

function rotl(value, bits) {
  return (value << bits) | (value >>> (32 - bits));
}

function sha1Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const len = bytes.length;
  const words = new Uint32Array((((len + 8) >> 6) + 1) << 4);
  for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
  words[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
  words[words.length - 2] = Math.floor(len / 0x20000000);
  words[words.length - 1] = (len * 8) >>> 0;

  let h0 = 0x67452301;
  let h1 = 0xefcdab89;
  let h2 = 0x98badcfe;
  let h3 = 0x10325476;
  let h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  for (let block = 0; block < words.length; block += 16) {
    for (let t = 0; t < 80; t++) {
      w[t] = t < 16 ? words[block + t] : rotl(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1);
    }
    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    for (let t = 0; t < 80; t++) {
      let f;
      let k;
      if (t < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (t < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (t < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const next = (rotl(a, 5) + f + e + k + w[t]) | 0;
      e = d;
      d = c;
      c = rotl(b, 30);
      b = a;
      a = next;
    }
    h0 = (h0 + a) | 0;
    h1 = (h1 + b) | 0;
    h2 = (h2 + c) | 0;
    h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0;
  }
  return [h0, h1, h2, h3, h4].map((h) => (h >>> 0).toString(16).padStart(8, '0')).join('');
}

function createHash(algorithm) {
  if (algorithm !== 'sha1') throw new Error(`Unsupported hash: ${algorithm}`);
  let text = '';
  return {
    update(part) { text += String(part); return this; },
    digest() { return sha1Hex(text); },
  };
}

function randomUUID() {
  return globalThis.crypto.randomUUID();
}

module.exports = { createHash, randomUUID, sha1Hex };
