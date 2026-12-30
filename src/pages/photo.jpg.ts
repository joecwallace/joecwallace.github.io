// The photo, byte for byte as it's in the content folder.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { content, PHOTO } from '../content';

export async function GET() {
  await content();
  return new Response(await readFile(resolve(PHOTO)), { headers: { 'content-type': 'image/jpeg' } });
}
