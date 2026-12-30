// The picture that shows when a link to the site is shared: the name and photo, in black, white and
// yellow. It's drawn at build time, with the name set in the site's own font.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { create } from 'fontkitten';
import sharp from 'sharp';
import { decompress } from 'wawoff2';
import { content } from '../content';
import { PREVIEW, NAME, PHOTO } from '../site.mjs';

const FONT = 'node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const LINES = NAME.split(/ (?=Wallace|III)/);
/** The photo is a square that fills the right side, and the name has what's left. */
const PHOTO_LEFT = PREVIEW.width - PREVIEW.height;
const MARGIN = 48;

/** The name, one word group a line, as large as its widest line allows. */
async function nameAsPaths() {
  const font = create(Buffer.from(await decompress(await readFile(resolve(FONT))))) as any;
  const heavy = font.getVariation({ wght: 850, wdth: 112 });
  const lines = LINES.map((line) => {
    let width = 0;
    // The variation can't look characters up, so the plain font does that.
    const paths = font.glyphsForString(line).map(({ id }: { id: number }) => {
      const glyph = heavy.getGlyph(id);
      const path = `<path transform="translate(${width} 0)" d="${glyph.path.toSVG()}"/>`;
      width += glyph.advanceWidth;
      return path;
    });
    return { width, paths: paths.join('') };
  });
  const scale = (PHOTO_LEFT - 2 * MARGIN) / Math.max(...lines.map((line) => line.width));
  const leading = 1000 * scale;
  return lines
    .map(({ paths }, i) => `<g transform="translate(${MARGIN} ${170 + i * leading}) scale(${scale} ${-scale})">${paths}</g>`)
    .join('');
}

export async function GET() {
  await content();
  const { width, height } = PREVIEW;
  const background = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="#fff"/>
    <rect y="${height - 180}" width="${width}" height="180" fill="#ffd60a"/>
    <rect y="${height - 192}" width="${width}" height="12" fill="#111"/>
    <g fill="#111">${await nameAsPaths()}</g>
  </svg>`;
  const photo = await sharp(resolve(PHOTO)).rotate().resize(height, height).toBuffer();
  const picture = await sharp(Buffer.from(background))
    .composite([{ input: photo, left: PHOTO_LEFT, top: 0 }])
    .png()
    .toBuffer();
  return new Response(new Uint8Array(picture), { headers: { 'content-type': 'image/png' } });
}
