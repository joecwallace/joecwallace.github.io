// The build command itself: bad content stops it, naming the file and the problem.
import { readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { build } from './build.mjs';
import { daysAgo, featuredPosts, writeContent } from './made-up/content.mjs';

// One at a time, and one failure doesn't skip the rest.
test.describe.configure({ mode: 'default' });
test.setTimeout(60_000);

const work = fileURLToPath(new URL('../.test-sites/bad', import.meta.url));
const content = join(work, 'content');

const POST = 'prose/posts/made-up-alpha.md';
const edit = (file, change) => writeFileSync(join(content, file), change(readFileSync(join(content, file), 'utf8')));
const field = (name, value) => () =>
  edit(POST, (text) => text.replace(new RegExp(`^${name}: .*\n`, 'm'), value === null ? '' : `${name}: ${value}\n`));
/** Changes one of the video's fields, which the made-up content writes as a line of JSON. */
const videoField = (name, value) => () =>
  edit(POST, (text) =>
    text.replace(/^video: (.*)$/m, (_, json) => {
      const video = JSON.parse(json);
      if (value === null) delete video[name];
      else video[name] = value;
      return `video: ${JSON.stringify(video)}`;
    }),
  );
const featured = (yaml) => () => writeFileSync(join(content, 'featured.yml'), yaml);
const remove = (file) => () => rmSync(join(content, file));
const write = (file, text) => () => writeFileSync(join(content, file), text);

const cases = [
  ['a missing title', field('title', null), POST, '"title" is missing'],
  ['an empty title', field('title', '""'), POST, '"title" is missing'],
  ['a title that isn\'t text', field('title', '[a, b]'), POST, '"title" is invalid'],
  ['a missing date', field('date', null), POST, '"date" is missing'],
  ['a date in the wrong form', field('date', 'May 3'), POST, '"date" is invalid'],
  ['a date that doesn\'t exist', field('date', '2026-02-30'), POST, '"date" is invalid'],
  ['a date in the future', field('date', daysAgo(-3)), POST, 'is in the future'],
  ['a missing Summary', field('summary', null), POST, '"summary" is missing'],
  ['a video that isn\'t a set of fields', field('video', 'talk'), POST, '"video" is invalid'],
  ['a video with no file', videoField('file', null), POST, '"video.file" is missing'],
  ['a video with no still', videoField('still', null), POST, '"video.still" is missing'],
  ['a video with no captions', videoField('captions', null), POST, '"video.captions" is missing'],
  ['a video with no runningTime', videoField('runningTime', null), POST, '"video.runningTime" is missing'],
  ['a missing video.mp4', remove('prose/posts/made-up-alpha/video.mp4'), 'prose/posts/made-up-alpha/video.mp4', 'the file is missing'],
  ['a missing still.jpg', remove('prose/posts/made-up-alpha/still.jpg'), 'prose/posts/made-up-alpha/still.jpg', 'the file is missing'],
  ['a missing captions.vtt', remove('prose/posts/made-up-alpha/captions.vtt'), 'prose/posts/made-up-alpha/captions.vtt', 'the file is missing'],
  ['a running time that isn\'t a time', videoField('runningTime', '3 seconds'), POST, '"video.runningTime" is invalid'],
  ['a running time with 75 seconds', videoField('runningTime', '1:75'), POST, '"video.runningTime" is invalid'],
  ['a video file in another folder', videoField('file', '../video.mp4'), POST, '"video.file" is invalid'],
  ['a video that isn\'t an MP4', videoField('file', 'video.mov'), POST, '"video.file" is invalid'],
  ['captions that aren\'t named .vtt', videoField('captions', 'captions.srt'), POST, '"video.captions" is invalid'],
  ['captions that aren\'t WebVTT', write('prose/posts/made-up-alpha/captions.vtt', 'A caption.\n'), 'prose/posts/made-up-alpha/captions.vtt', 'isn\'t WebVTT'],
  ['a still frame that isn\'t a picture', write('prose/posts/made-up-alpha/still.jpg', 'no'), 'prose/posts/made-up-alpha/still.jpg', 'isn\'t a picture'],
  ['a video of 50 MiB', () => truncateSync(join(content, 'prose/posts/made-up-alpha/video.mp4'), 50 * 1024 * 1024), 'prose/posts/made-up-alpha/video.mp4', 'under 50 MiB'],
  ['an empty featured list', featured('[]\n'), 'featured.yml', 'the list is empty'],
  ['a featured list with nothing in it', featured(''), 'featured.yml', 'the list is empty'],
  [
    'five Featured Posts',
    featured([...featuredPosts(4), { name: 'made-up-note-1' }].map((p) => `- ${p.name}\n`).join('')),
    'featured.yml',
    'four is the most',
  ],
  ['a repeated Featured Post', featured('- made-up-alpha\n- made-up-alpha\n'), 'featured.yml', 'twice'],
  ['a Featured Post that doesn\'t exist', featured('- made-up-zulu\n'), 'featured.yml', 'no Post named "made-up-zulu"'],
  ['a featured file that isn\'t a list', featured('lead: made-up-alpha\n'), 'featured.yml', 'list of Post names'],
  ['a missing featured list', remove('featured.yml'), 'featured.yml', 'the file is missing'],
  ['a missing introduction', remove('prose/introduction.md'), 'prose/introduction.md', 'the file is missing'],
  [
    'an introduction without the sentence that describes the site',
    () => edit('prose/introduction.md', (text) => text.replace('teach them to thrive', 'help them to thrive')),
    'prose/introduction.md',
    'no longer contains the sentence',
  ],
  ['a missing photo', remove('prose/introduction/joe.jpg'), 'prose/introduction/joe.jpg', 'the file is missing'],
];

for (const [what, spoil, file, problem] of cases) {
  test(`${what} stops the build`, () => {
    writeContent(content);
    spoil();
    const { ok, output } = build(content, join(work, 'out'));
    expect(ok).toBe(false);
    expect(output).toContain(`Bad content in ${join(content, file)}: `);
    expect(output).toContain(problem);
  });
}
