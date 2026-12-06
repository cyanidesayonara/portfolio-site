import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { imageMetadata } from 'astro/assets/utils';

/**
  Intrinsic width and height of an image under public/ (for example a post's cover), read at
  build time so the <img> reserves its box before it loads. Returns {} if it can't be read.
*/
export async function publicImageSize(src: string | undefined): Promise<{ width?: number; height?: number }> {
  if (!src || !src.startsWith('/')) return {};
  try {
    const { width, height } = await imageMetadata(await readFile(join(process.cwd(), 'public', src)), src);
    return { width, height };
  } catch {
    return {};
  }
}
