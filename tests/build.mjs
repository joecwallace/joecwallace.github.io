// Runs the real build command on a content folder.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export function build(contentDir, outDir, env = {}) {
  const run = spawnSync('npm', ['run', 'build', '--', '--outDir', outDir], {
    cwd: root,
    // No analytics unless a test asks for it, whatever is set on this machine.
    env: { ...process.env, CONTENT_DIR: contentDir, FORCE_COLOR: '0', POSTHOG_KEY: '', POSTHOG_HOST: '', ...env },
    encoding: 'utf8',
  });
  return { ok: run.status === 0, output: `${run.stdout}${run.stderr}` };
}
