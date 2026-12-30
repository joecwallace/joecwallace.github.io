import { readFileSync } from 'node:fs';
import { CONTENT_DIR } from '../site.mjs';

export const GET = () => new Response(readFileSync(`${CONTENT_DIR}/prose/introduction/joe.jpg`));
