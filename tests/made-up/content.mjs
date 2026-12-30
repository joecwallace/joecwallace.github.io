// Made-up content for tests and local previews. None of it is Joe's prose.
// Dates count back from today, so fresh writing stays fresh.
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const asset = (name) => fileURLToPath(new URL(name, import.meta.url));

export const daysAgo = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

const NAMES = ['alpha', 'bravo', 'charlie', 'delta'];

/** A Post's video, as its front matter has it. The files are in the Post's media folder. */
export const VIDEO = { file: 'video.mp4', still: 'still.jpg', captions: 'captions.vtt', runningTime: '0:03' };

export const CAPTIONS = `WEBVTT

00:00.000 --> 00:03.000
A made-up caption.
`;

/** Posts that can be featured. The first one is the Lead Post. It and the second have a video. */
export const featuredPosts = (count) =>
  NAMES.slice(0, count).map((name, i) => ({
    name: `made-up-${name}`,
    title: `Made-up featured post ${name}`,
    date: daysAgo(400 + i),
    summary: `A made-up summary of the ${name} post, long enough to run to a second line on a phone.`,
    ...(i < 2 && { video: VIDEO }),
  }));

/** Posts that aren't featured, newest first. */
export const writingPosts = (ages = [5, 12, 20, 33, 41, 55, 70]) =>
  ages.map((age, i) => ({
    name: `made-up-note-${i + 1}`,
    title: `Made-up note number ${i + 1}`,
    date: daysAgo(age),
    summary: `A made-up summary of note ${i + 1}.`,
  }));

export const BODY = `A made-up paragraph. It has "straight quotes" - and a spaced hyphen - which stay as typed.

This made-up paragraph is long on purpose, so that it runs to several lines at any width and the tests can count how many characters fit on each one. It goes on about nothing in particular, with ordinary short words, until there is plenty of it to measure and to read.

## A made-up section

![A made-up diagram of two boxes](made-up-alpha/diagram.png)

### A made-up smaller heading

A [made-up link](https://example.com/) and some \`inline code\` sit in this one.

> A made-up quotation.

- A made-up list item
  - A made-up nested item
- Another made-up list item

| Made-up column | Another made-up column |
| --- | --- |
| A made-up cell | 42 |

\`\`\`js
// A made-up comment
const answer = (question) => \`\${question}: \${6 * 7}\`;
\`\`\`
`;

// The second sentence is the real one, which is Cleared and public: the build insists on it.
export const INTRODUCTION = `Made-up introduction, first sentence. I lead engineering teams, teach them to thrive, and bring
them to the forefront of practical AI - both in how they work and in the products they build. A third one invites you to look around.
`;

const frontMatter = (fields) =>
  `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n')}\n---\n`;

function writeVideo(media) {
  mkdirSync(media, { recursive: true });
  copyFileSync(asset('video.mp4'), join(media, VIDEO.file));
  copyFileSync(asset('still.jpg'), join(media, VIDEO.still));
  writeFileSync(join(media, VIDEO.captions), CAPTIONS);
}

/**
 * Writes a content folder: featured.yml and prose/.
 * `featured` and `writing` are lists of posts, as made above.
 */
export function writeContent(dir, { featured = featuredPosts(4), writing = writingPosts() } = {}) {
  rmSync(dir, { recursive: true, force: true });
  const prose = join(dir, 'prose');
  mkdirSync(join(prose, 'posts', 'made-up-alpha'), { recursive: true });
  mkdirSync(join(prose, 'introduction'));
  writeFileSync(join(prose, 'introduction.md'), INTRODUCTION);
  copyFileSync(asset('photo.jpg'), join(prose, 'introduction', 'joe.jpg'));
  copyFileSync(asset('diagram.png'), join(prose, 'posts', 'made-up-alpha', 'diagram.png'));
  writeFileSync(join(dir, 'featured.yml'), featured.map((post) => `- ${post.name}\n`).join(''));
  for (const { name, body, ...fields } of [...featured, ...writing]) {
    const text = body ?? (name === 'made-up-alpha' ? BODY : 'A made-up paragraph.\n');
    writeFileSync(join(prose, 'posts', `${name}.md`), `${frontMatter(fields)}\n${text}`);
    if (fields.video) writeVideo(join(prose, 'posts', name));
  }
}
