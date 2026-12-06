import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/*
  Sätteri hast plugin: gives every <img> in Markdown content that points into public/ its
  intrinsic width and height, read at build time, so the browser reserves the box before the
  image loads and the text below does not jump. Images that already set either attribute,
  external URLs and files that can't be read are left alone. The site CSS keeps
  `height: auto`, so the attributes only fix the aspect ratio.

  Sätteri visitors run synchronously, so sizes come from a small header reader for the formats
  the content uses (PNG, JPEG, WebP, GIF) rather than Astro's async imageMetadata().
*/

/** Width and height from an image file's header, or null for an unknown format. */
export function readImageSize(buf) {
  // PNG: IHDR is the first chunk.
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF: logical screen size.
  if (buf.length >= 10 && buf.toString('ascii', 0, 3) === 'GIF') {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP: lossy (VP8), lossless (VP8L) or extended (VP8X).
  if (buf.length >= 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const kind = buf.toString('ascii', 12, 16);
    if (kind === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
    if (kind === 'VP8X') return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    return null;
  }
  // JPEG: walk the segments to the first start-of-frame marker.
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xff) { i++; continue; }
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

const cache = new Map();

function sizeOf(src) {
  if (!cache.has(src)) {
    let size = null;
    try {
      size = readImageSize(readFileSync(join(process.cwd(), 'public', decodeURI(src.split(/[?#]/)[0]))));
    } catch {}
    cache.set(src, size);
  }
  return cache.get(src);
}

export const publicImageSizePlugin = {
  name: 'public-image-size',
  element: {
    filter: ['img'],
    visit(node, ctx) {
      const p = node.properties ?? {};
      if (typeof p.src !== 'string' || !p.src.startsWith('/') || p.src.startsWith('//')) return;
      if (p.width != null || p.height != null) return;
      const size = sizeOf(p.src);
      if (!size?.width || !size?.height) return;
      ctx.setProperty(node, 'width', size.width);
      ctx.setProperty(node, 'height', size.height);
    },
  },
};
