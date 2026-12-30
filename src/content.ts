// Everything the pages show from the content folder, checked. Bad content stops the build.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { getCollection, type CollectionEntry } from 'astro:content';
import { parse } from 'yaml';
import { CONTENT_DIR, INTRODUCTION_SENTENCE } from './site.mjs';

export const PHOTO = join(CONTENT_DIR, 'prose', 'introduction', 'joe.jpg');

export interface Post {
  /** The file's name, which is also its Piece's folder in the private stash. */
  name: string;
  url: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  summary: string;
  entry: CollectionEntry<'posts'>;
}

const stop = (file: string, problem: string): never => {
  throw new Error(`Bad content in ${file}: ${problem}`);
};

/** YAML as written: dates stay text, so that a date like 2026-02-30 can't roll over unnoticed. */
function readYaml(file: string, text: string): unknown {
  try {
    return parse(text, { schema: 'core' });
  } catch (error) {
    return stop(file, `it isn't valid YAML. ${(error as Error).message}`);
  }
}

function read(file: string): string {
  if (!existsSync(resolve(file))) stop(file, 'the file is missing');
  return readFileSync(resolve(file), 'utf8');
}

const today = () => new Date().toISOString().slice(0, 10);

const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

function checkPost(entry: CollectionEntry<'posts'>): Post {
  const file = join(CONTENT_DIR, 'prose', 'posts', `${entry.id}.md`);
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(read(file))?.[1] ?? '';
  const fields = (readYaml(file, frontMatter) ?? {}) as Record<string, unknown>;
  const text = (field: string): string => {
    const value = fields[field];
    if (value === undefined || value === null || value === '') stop(file, `"${field}" is missing`);
    if (typeof value !== 'string' || !value.trim()) stop(file, `"${field}" is invalid: it has to be text`);
    return value as string;
  };
  const title = text('title');
  const date = text('date');
  if (!isDate(date)) stop(file, `"date" is invalid: ${date} isn't a date written as YYYY-MM-DD`);
  if (date > today()) stop(file, `"date" ${date} is in the future`);
  const summary = text('summary');
  return { name: entry.id, url: `/posts/${encodeURIComponent(entry.id)}/`, title, date, summary, entry };
}

function checkFeatured(posts: Post[]): Post[] {
  const file = join(CONTENT_DIR, 'featured.yml');
  const list = readYaml(file, read(file)) ?? [];
  if (!Array.isArray(list)) return stop(file, 'it has to be a list of Post names');
  if (list.length === 0) stop(file, 'the list is empty');
  if (list.length > 4) stop(file, `the list has ${list.length} Posts, and four is the most`);
  return list.map((name, i) => {
    if (list.indexOf(name) !== i) stop(file, `"${name}" is on the list twice`);
    return posts.find((post) => post.name === name) ?? stop(file, `there's no Post named "${name}"`);
  });
}

async function load() {
  const [introduction] = await getCollection('introduction');
  const introductionFile = join(CONTENT_DIR, 'prose', 'introduction.md');
  const text = read(introductionFile);
  if (!text.trim()) stop(introductionFile, 'the introduction is empty');
  // Line breaks don't matter, as they don't show on the page.
  if (!text.replace(/\s+/g, ' ').includes(INTRODUCTION_SENTENCE)) {
    stop(introductionFile, `it no longer contains the sentence that describes the site: "${INTRODUCTION_SENTENCE}"`);
  }
  if (!existsSync(resolve(PHOTO))) stop(PHOTO, 'the file is missing');

  const posts = (await getCollection('posts'))
    .map(checkPost)
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const featured = checkFeatured(posts);
  return {
    introduction,
    /** Every Post, newest first. */
    posts,
    /** The Featured Posts, Lead Post first. */
    featured,
    /** The rest, newest first. */
    writing: posts.filter((post) => !featured.includes(post)),
  };
}

let loaded: ReturnType<typeof load> | undefined;
/** In a build the content is read once. The preview reads it again each time, so that edits show. */
export const content = () => (import.meta.env.DEV ? load() : (loaded ??= load()));
