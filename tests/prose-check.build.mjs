// The uncleared prose check, seen through a real `git commit`, in a temporary repo with a fake private
// stash. Everything here is made up.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const INSTALL = fileURLToPath(new URL('../scripts/install-prose-check.sh', import.meta.url));

// Only the temporary repo's own settings count, even when the tests run from inside a Git hook.
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'Made Up',
  GIT_AUTHOR_EMAIL: 'made-up@example.com',
  GIT_COMMITTER_NAME: 'Made Up',
  GIT_COMMITTER_EMAIL: 'made-up@example.com',
};

const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: 'pipe' });

const write = (root, file, data) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), data);
};

const TEXT = 'A made-up Cleared sentence, which only the fake stash holds.\n';
const POST = 'content/prose/posts/made-up-alpha.md';

const MEDIA = 'content/prose/posts/made-up-alpha/diagram.png';
const PICTURE = 'made-up picture bytes';
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
/** A clearance record, as the site-writing skill keeps it. */
const clearance = ({ media = [], readers = 'None.' } = {}) => `# Clearance

## Media

| File | \`shasum -a 256\` | Joe's answer |
|---|---|---|
${media.map(([name, data]) => `| \`media/${name}\` | \`${sha256(data)}\` | fine |\n`).join('')}
## Readers

${readers}

## Cleared

- Made-up date: the text.
`;

let repo;
const record = (options) => write(repo, '.private/pieces/made-up-alpha/clearance.md', clearance(options));

test.beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'prose-check-'));
  git(repo, 'init', '-q', '-b', 'main');
  write(repo, '.gitignore', '/.private/\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '-q', '-m', 'Start');
  execFileSync('bash', [INSTALL], { cwd: repo, env, stdio: 'pipe' });
  write(repo, '.private/pieces/made-up-alpha/cleared.md', TEXT);
  record({ media: [['diagram.png', PICTURE]] });
});

test.afterEach(() => rmSync(repo, { recursive: true, force: true }));

/** Stages everything and really commits. */
function commit(cwd = repo) {
  git(cwd, 'add', '-A');
  const run = spawnSync('git', ['commit', '-m', 'Made up'], { cwd, env, encoding: 'utf8' });
  return { ok: run.status === 0, output: `${run.stdout}${run.stderr}` };
}

/** The commit is stopped, the message names the file and the reason, and no private text shows. */
function expectBlocked(result, file, reason) {
  expect(result.ok, result.output).toBe(false);
  expect(result.output).toContain(`${file}: ${reason}`);
  expect(result.output).not.toContain('made-up Cleared sentence');
}

test('Cleared text goes through', () => {
  write(repo, POST, TEXT);
  const result = commit();
  expect(result.ok, result.output).toBe(true);
});

test('changed text is blocked', () => {
  write(repo, POST, TEXT.replace('which', 'that'));
  expectBlocked(commit(), POST, "doesn't match the Cleared copy");
});

test('Cleared media goes through', () => {
  write(repo, MEDIA, PICTURE);
  const result = commit();
  expect(result.ok, result.output).toBe(true);
});

test('changed media is blocked', () => {
  write(repo, MEDIA, 'other made-up bytes');
  expectBlocked(commit(), MEDIA, "doesn't match its recorded checksum");
});

test('media of a Piece with no Cleared copy is blocked', () => {
  rmSync(join(repo, '.private/pieces/made-up-alpha/cleared.md'));
  write(repo, MEDIA, PICTURE);
  expectBlocked(commit(), MEDIA, 'its Piece has no Cleared copy');
});

for (const [what, file, data] of [
  ['text', POST, TEXT],
  ['media', MEDIA, PICTURE],
]) {
  test(`${what} is blocked while a reader is waiting`, () => {
    record({ media: [['diagram.png', PICTURE]], readers: '- Made-up Reader: waiting' });
    write(repo, file, data);
    const result = commit();
    expectBlocked(result, file, 'someone is still waiting to read it');
    expect(result.output).not.toContain('Made-up Reader');
  });
}

test('a missing stash blocks prose', () => {
  rmSync(join(repo, '.private'), { recursive: true });
  write(repo, POST, TEXT);
  expectBlocked(commit(), POST, "the private stash, .private/ in the main checkout, wasn't found");
});

test('a commit that touches no prose needs no stash', () => {
  rmSync(join(repo, '.private'), { recursive: true });
  write(repo, 'content/featured.yml', '- made-up-alpha\n');
  write(repo, 'src/made-up.js', '// made up\n');
  const result = commit();
  expect(result.ok, result.output).toBe(true);
});

test('the staged file is checked, not the one on disk', () => {
  write(repo, POST, 'A made-up sentence that was never Cleared.\n');
  git(repo, 'add', POST);
  write(repo, POST, TEXT);
  const blocked = spawnSync('git', ['commit', '-m', 'Made up'], { cwd: repo, env, encoding: 'utf8' });
  expect(blocked.stderr).toContain(`${POST}: doesn't match the Cleared copy`);
  expect(blocked.status).not.toBe(0);

  git(repo, 'add', POST);
  write(repo, POST, 'A made-up sentence, edited after staging.\n');
  const passed = spawnSync('git', ['commit', '-m', 'Made up'], { cwd: repo, env, encoding: 'utf8' });
  expect(passed.status, passed.stderr).toBe(0);
});

test('another worktree is checked against the same stash, and after the installing files are gone', () => {
  // Install from a throwaway copy of the scripts, then remove it, as removing a worktree would.
  const copy = mkdtempSync(join(tmpdir(), 'prose-check-scripts-'));
  cpSync(dirname(INSTALL), copy, { recursive: true });
  execFileSync('bash', [join(copy, basename(INSTALL))], { cwd: repo, env, stdio: 'pipe' });
  rmSync(copy, { recursive: true });

  const other = `${repo}-other`;
  git(repo, 'worktree', 'add', '-q', '-b', 'other', other);
  try {
    write(other, POST, 'A made-up sentence that was never Cleared.\n');
    expectBlocked(commit(other), POST, "doesn't match the Cleared copy");
    write(other, POST, TEXT);
    const result = commit(other);
    expect(result.ok, result.output).toBe(true);
  } finally {
    rmSync(other, { recursive: true, force: true });
  }
});

test('prose that belongs to no Piece is blocked', () => {
  write(repo, 'content/prose/stray.md', TEXT);
  expectBlocked(commit(), 'content/prose/stray.md', 'no Piece matches this file');
});

test('the introduction and its photo are matched to the introduction Piece', () => {
  write(repo, '.private/pieces/introduction/cleared.md', TEXT);
  write(repo, '.private/pieces/introduction/clearance.md', clearance({ media: [['joe.jpg', PICTURE]] }));
  write(repo, 'content/prose/introduction.md', TEXT);
  write(repo, 'content/prose/introduction/joe.jpg', PICTURE);
  const result = commit();
  expect(result.ok, result.output).toBe(true);
});

test('removing prose needs no stash', () => {
  write(repo, POST, TEXT);
  expect(commit().ok).toBe(true);
  rmSync(join(repo, '.private'), { recursive: true });
  rmSync(join(repo, POST));
  const result = commit();
  expect(result.ok, result.output).toBe(true);
});

test('a merge commit is checked too', () => {
  git(repo, 'switch', '-q', '-c', 'other');
  write(repo, POST, 'A made-up sentence that was never Cleared.\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '--no-verify', '-m', 'Skipped on purpose');
  git(repo, 'switch', '-q', 'main');
  const run = spawnSync('git', ['merge', '--no-ff', '-m', 'Merge', 'other'], { cwd: repo, env, encoding: 'utf8' });
  expectBlocked({ ok: run.status === 0, output: `${run.stdout}${run.stderr}` }, POST, "doesn't match the Cleared copy");
});

const install = () => spawnSync('bash', [INSTALL], { cwd: repo, env, encoding: 'utf8' });
const hook = (name) => join(repo, '.git/hooks', name);

test('installing again is fine, but it never replaces a hook that is not its own', () => {
  expect(install().status).toBe(0);

  rmSync(hook('pre-commit'));
  writeFileSync(hook('pre-merge-commit'), '#!/bin/sh\n# made-up hook\n');
  const run = install();
  expect(run.status).not.toBe(0);
  expect(run.stderr).toContain('pre-merge-commit');
  expect(readFileSync(hook('pre-merge-commit'), 'utf8')).toBe('#!/bin/sh\n# made-up hook\n');
  // Nothing is half installed.
  expect(existsSync(hook('pre-commit'))).toBe(false);
});

test('installing stops when Git is set to look for hooks somewhere else', () => {
  git(repo, 'config', 'core.hooksPath', 'elsewhere');
  const run = install();
  expect(run.status).not.toBe(0);
  expect(run.stderr).toContain('core.hooksPath');
});
