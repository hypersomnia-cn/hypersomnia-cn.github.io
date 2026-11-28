import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import type { Scale } from '../../src/lib/schema';

type TestScale = 'sum' | 'mean' | 'psqi';

export function testScalePath(id: TestScale): string {
  return fileURLToPath(new URL(`./scales/${id}.yaml`, import.meta.url));
}

export function testScale(id: TestScale): Scale {
  return parse(fs.readFileSync(testScalePath(id), 'utf8')) as Scale;
}

export function testScales(): Scale[] {
  return (['sum', 'mean', 'psqi'] as const).map(testScale);
}
