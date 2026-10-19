// Regression tests for the final whole-branch review findings.
import { EXAMPLES, TWO_WAY_EXAMPLE } from './examples';
import { designOneWaySlab } from './oneWay';
import { designTwoWaySlab } from './twoWay';
import type { OneWaySlabInput, SlabResult } from './types';

const groupIds = (r: SlabResult) => r.groups.map((g) => g.id);

describe('I3: round-off never creates top bars at a pinned end', () => {
  test('three 7 m spans, h = 300: no hogging design at the end supports', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] });
    expect(groupIds(r)).not.toContain('bending-support-A');
    expect(groupIds(r)).not.toContain('bending-support-D');
    expect(r.layout.top.map((t) => t.atSupport)).toEqual([1, 2]);
  });

  test('6.10a/b with a downward wind: support D has no round-off hogging', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, expression: '6.10ab', loads: { ...EXAMPLES.continuous.loads, wk: 1.0 } });
    expect(r.envelope!.supportHogging[3].M).toBe(0);
    expect(groupIds(r)).not.toContain('bending-support-D');
    expect(r.layout.top.map((t) => t.atSupport)).toEqual([1, 2]);
  });
});

describe('C3: a cantilever at the end of a continuous strip has its deflection checked', () => {
  const base: OneWaySlabInput = {
    ...EXAMPLES.continuous, h: 175, clearSpans: [4500, 2500], supportWidths: [200, 200, 0], ends: { left: 'pin', right: 'free' },
    bars: { mode: 'manual', dia: 10, spacing: 150, topDia: 16, topSpacing: 150 },
  };
  const deflectionGroup = (r: SlabResult) => {
    const g = r.groups.find((x) => x.id === 'deflection')!;
    return JSON.stringify(g);
  };

  test('right-hand cantilever: span 2 is checked and fails', () => {
    const r = designOneWaySlab(base);
    expect(deflectionGroup(r)).toContain('Span 2');
    expect(r.checks.find((c) => c.id === 'deflection')!.status).toBe('fail');
    expect(r.status).toBe('fail');
  });

  test('left-hand cantilever: span 1 is checked and fails', () => {
    const r = designOneWaySlab({ ...base, clearSpans: [2500, 4500], supportWidths: [0, 200, 200], ends: { left: 'free', right: 'pin' } });
    expect(deflectionGroup(r)).toContain('Span 1');
    expect(r.checks.find((c) => c.id === 'deflection')!.status).toBe('fail');
  });
});

describe('I1: a failing calc step fails the design', () => {
  test('continuous slab, manual top bars H16 @ 400 (beyond s_max)', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, bars: { mode: 'manual', dia: 10, spacing: 200, topDia: 16, topSpacing: 400 } });
    expect(r.groups.some((g) => g.steps.some((s) => s.status === 'fail'))).toBe(true);
    expect(r.status).toBe('fail');
    expect(r.message).toMatch(/Bending — support B/);
  });

  test('two-way panel with continuous edges, same manual bars', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'simple', top: 'simple' }, bars: { mode: 'manual', dia: 10, spacing: 200, topDia: 16, topSpacing: 400 } });
    expect(r.status).toBe('fail');
  });

  test('the examples still pass', () => {
    for (const r of [designOneWaySlab(EXAMPLES.singleSpan), designOneWaySlab(EXAMPLES.continuous), designOneWaySlab(EXAMPLES.cantilever), designTwoWaySlab(TWO_WAY_EXAMPLE)])
      expect(r.status).toBe('pass');
  });
});

describe('step ids are unique within every group', () => {
  const cases: SlabResult[] = [
    designOneWaySlab({ ...EXAMPLES.singleSpan, endFixityNotModelled: true }),
    designOneWaySlab({ ...EXAMPLES.continuous, endFixityNotModelled: true }),
    designOneWaySlab(EXAMPLES.canopy),
    designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'simple' } }),
  ];
  test.each(cases.map((r, i) => [i, r] as const))('case %i', (_i, r) => {
    for (const g of r.groups) {
      const ids = g.steps.map((s) => s.id);
      expect(new Set(ids).size, `${g.id}: ${ids.join(', ')}`).toBe(ids.length);
    }
  });

  test('partial fixity at both ends names each support', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, endFixityNotModelled: true });
    const titles = r.groups.find((g) => g.id === 'detailing')!.steps.filter((s) => s.id.startsWith('partial-fixity')).map((s) => s.title);
    expect(titles.length).toBe(2);
    expect(titles[0]).toMatch(/support A/);
    expect(titles[1]).toMatch(/support B/);
  });
});
