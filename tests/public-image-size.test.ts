import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readImageSize } from '../src/plugins/publicImageSizePlugin.mjs';

const size = (p: string) => readImageSize(readFileSync(p));

describe('readImageSize', () => {
  it('reads PNG, JPEG and WebP headers from files under public/', () => {
    assert.deepEqual(size('public/img/projects/coriolis-aurora.png'), { width: 640, height: 640 });
    assert.deepEqual(size('public/img/projects/leash-street.jpg'), { width: 960, height: 540 });
    assert.deepEqual(size('public/img/avatar-80.webp'), { width: 80, height: 80 });
    assert.deepEqual(size('public/img/avatar.webp'), { width: 258, height: 259 });
  });

  it('reads a GIF logical screen size', () => {
    const gif = Buffer.from('474946383961' + '0300' + '0200' + '000000', 'hex');
    assert.deepEqual(readImageSize(gif), { width: 3, height: 2 });
  });

  it('returns null for unknown data', () => {
    assert.equal(readImageSize(Buffer.from('not an image at all, just text')), null);
  });
});
