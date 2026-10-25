import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { stringify } from 'yaml';
import { fixtureScale, fixtureArticles } from '../tests/fixtures/content';
import { getContentIndex } from '../src/lib/markdown';

fs.mkdirSync('.local', { recursive: true });
fs.writeFileSync(
  '.local/e2e-published.json',
  JSON.stringify(
    getContentIndex()
      .documents.filter((document) => document.metadata.status === 'published')
      .map(({ target, metadata }) => ({
        route: target.route,
        title: metadata.title,
        description: metadata.description,
      })),
  ),
);
const root = path.resolve('.local/e2e-content');
if (!root.startsWith(`${path.resolve('.local')}${path.sep}`))
  throw new Error('Invalid fixture content path');
fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(path.join(root, 'scales'), { recursive: true });
fs.mkdirSync(path.join(root, 'wiki'), { recursive: true });
fs.mkdirSync(path.join(root, 'blog'), { recursive: true });
fs.writeFileSync(
  path.join(root, 'scales/index.yaml'),
  stringify({ schemaVersion: 1, scales: ['fixture'] }),
);
fs.writeFileSync(path.join(root, 'scales/fixture.yaml'), stringify(fixtureScale));
for (const { body, ...metadata } of fixtureArticles) {
  fs.writeFileSync(
    path.join(root, 'wiki', `${metadata.id}.md`),
    `---\n${stringify({ status: 'published', description: 'Test description', updated: '2026-10-25', ...metadata })}---\n${body}`,
  );
}
const env = { ...process.env, IH_CONTENT_DIR: root, IH_E2E_FIXTURE: '1', PORT: '4174' };
let child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'build', '--webpack'], {
  env,
  stdio: 'inherit',
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => {
  if (code !== 0) process.exit(code ?? 1);
  for (const locale of ['', 'zh', 'en']) {
    const placeholder = path.resolve('.local/e2e-out', locale, 'blog/__empty__');
    fs.rmSync(placeholder, { recursive: true, force: true });
  }
  child = spawn(process.execPath, ['scripts/serve.mjs'], { env, stdio: 'inherit' });
  child.on('exit', (status) => process.exit(status ?? 0));
});
