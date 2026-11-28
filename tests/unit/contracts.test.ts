import { describe, expect, it } from 'vitest';
import { testScale } from '../fixtures/scales';
import { scaleSchema, type Scale } from '../../src/lib/schema';
import { score, validateAnswers } from '../../src/lib/scoring';

const field = (s: Scale, id: string) =>
  s.sections.flatMap((x) => x.questions).find((q) => q.id === id)!;

describe('fixed content contracts', () => {
  for (const id of [
    'q5a',
    'q5b',
    'q5c',
    'q5d',
    'q5e',
    'q5f',
    'q5g',
    'q5h',
    'q5i',
    'q6',
    'q7',
    'q8',
    'q9',
  ]) {
    for (const property of ['type', 'required', 'scored'] as const) {
      it(`rejects PSQI ${id} changed ${property}`, () => {
        const s = testScale('psqi');
        const q = field(s, id);
        if (property === 'type') {
          q.type = 'text';
          delete q.options;
        } else q[property] = false;
        const parsed = scaleSchema.safeParse(s);
        expect(parsed.success).toBe(false);
        if (!parsed.success)
          expect(parsed.error.issues.some((x) => x.path.at(-1) === property)).toBe(true);
      });
    }
  }
  it('checks PSQI numeric boundaries, optional fields and score range', () => {
    const mutations: Array<(s: Scale) => void> = [
      (s) => {
        delete field(s, 'q2').min;
      },
      (s) => {
        field(s, 'q2').max = 1441;
      },
      (s) => {
        field(s, 'q2').step = 0.5;
      },
      (s) => {
        field(s, 'q4').min = -1;
      },
      (s) => {
        field(s, 'q4').max = 25;
      },
      (s) => {
        field(s, 'q4').step = 1;
      },
      (s) => {
        field(s, 'q1').required = false;
      },
      (s) => {
        field(s, 'q3').scored = false;
      },
      (s) => {
        field(s, 'q5j').required = true;
      },
      (s) => {
        field(s, 'q5j_text').type = 'number';
      },
      (s) => {
        field(s, 'q10a').scored = true;
      },
      (s) => {
        field(s, 'q5b').options![0].score = 1;
      },
      (s) => {
        s.range[1] = 20;
        s.bands.at(-1)!.max = 20;
      },
    ];
    for (const mutate of mutations) {
      const s = testScale('psqi');
      mutate(s);
      expect(scaleSchema.safeParse(s).success).toBe(false);
    }
  });
  it('requires the mean calculator total range to match possible totals', () => {
    const s = testScale('mean');
    delete s.totalRange;
    expect(scaleSchema.safeParse(s).success).toBe(false);
    s.totalRange = [3, 8];
    expect(scaleSchema.safeParse(s).success).toBe(false);
  });
  it('rejects mean bands that miss reachable scores', () => {
    const s = testScale('mean');
    s.bands = [
      { ...s.bands[0], id: 'low', min: 1, max: 2 },
      { ...s.bands[0], id: 'high', min: 2.5, max: 3 },
    ];
    expect(scaleSchema.safeParse(s).success).toBe(false);
  });
  it('allows a gap that contains no reachable mean', () => {
    const s = testScale('mean');
    s.bands = [
      { ...s.bands[0], id: 'low', min: 1, max: 2 },
      { ...s.bands[0], id: 'high', min: 2.01, max: 3 },
    ];
    expect(scaleSchema.safeParse(s).success).toBe(true);
  });
  it('reports empty bands as a validation error without throwing', () => {
    for (const id of ['sum', 'psqi'] as const) {
      const s = testScale(id);
      s.bands = [];
      expect(() => scaleSchema.safeParse(s)).not.toThrow();
      const parsed = scaleSchema.safeParse(s);
      expect(parsed.success).toBe(false);
      if (!parsed.success)
        expect(parsed.error.issues.some((x) => x.path[0] === 'bands')).toBe(true);
    }
  });
});

describe('scoring safety and compatibility', () => {
  it('gives every combination a unique interpretation using the unrounded mean', () => {
    const s = testScale('mean');
    const ids = ['a', 'b', 'c'];
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++)
        for (let c = 0; c < 3; c++) {
          const result = score(s, { q1: ids[a], q2: ids[b], q3: ids[c] });
          const total = a + b + c + 3;
          expect(result.total).toBe(total);
          expect(result.mean).toBe(total / 3);
          expect(result.interpretationId).toBe(total <= 6 ? 'low' : 'high');
          expect(
            s.bands.filter((band) => result.mean! >= band.min && result.mean! <= band.max),
          ).toHaveLength(1);
        }
  });
  it('never silently scores a missing required choice as zero', () => {
    const s = testScale('sum');
    field(s, 'q1').required = false;
    const answers = Object.fromEntries(
      s.sections
        .flatMap((x) => x.questions)
        .slice(1)
        .map((q) => [q.id, q.options![0].id]),
    );
    expect(() => score(s, answers)).toThrow();
  });
  it('keeps the existing acceptance of fractional sleep hours', () => {
    const s = testScale('psqi');
    const answers = Object.fromEntries(
      s.sections
        .flatMap((x) => x.questions)
        .filter((q) => q.type === 'choice')
        .map((q) => [q.id, q.options![0].id]),
    );
    Object.assign(answers, { q1: '23:00', q2: '10', q3: '07:00', q4: '7.001' });
    expect(validateAnswers(s, answers)).toEqual({});
  });
});
