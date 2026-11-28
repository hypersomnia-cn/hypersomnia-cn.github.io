import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { stringify } from 'yaml';
import { readScales, readScaleSummaries } from '../../src/lib/content';
import { testScale, testScalePath } from '../fixtures/scales';

let root: string;
let previous: string | undefined;
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'ih-summary-'));
  fs.mkdirSync(path.join(root, 'scales'));
  const ids = ['sum', 'mean'] as const;
  fs.writeFileSync(
    path.join(root, 'scales/index.yaml'),
    stringify({ schemaVersion: 1, scales: ids }),
  );
  for (const id of ids) fs.copyFileSync(testScalePath(id), path.join(root, `scales/${id}.yaml`));
  previous = process.env.IH_CONTENT_DIR;
  process.env.IH_CONTENT_DIR = root;
});
afterEach(() => {
  if (previous === undefined) delete process.env.IH_CONTENT_DIR;
  else process.env.IH_CONTENT_DIR = previous;
  fs.rmSync(root, { recursive: true, force: true });
});

it('projects only card data after validating the full content', () => {
  const full = readScales();
  const summary = readScaleSummaries();
  expect(summary).toHaveLength(full.length);
  summary.forEach((s, i) => {
    expect(s).toEqual({
      id: full[i].id,
      abbreviation: full[i].abbreviation,
      title: full[i].title,
      description: full[i].description,
      duration: full[i].duration,
      itemCount: full[i].itemCount,
      source: full[i].sources[0],
    });
  });
});

it('rejects invalid definitions before returning card data', () => {
  const scale = testScale('sum');
  scale.bands = [];
  fs.writeFileSync(path.join(root, `scales/${scale.id}.yaml`), stringify(scale));
  expect(() => readScaleSummaries()).toThrow('bands');
});
