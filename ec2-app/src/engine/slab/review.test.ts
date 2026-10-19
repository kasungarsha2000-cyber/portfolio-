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

describe('I5: inputs outside the standard are refused with a plain message', () => {
  const one = (patch: Partial<OneWaySlabInput>) => designOneWaySlab({ ...EXAMPLES.singleSpan, ...patch });
  test.each([
    [{ fyk: 250 }, 'f_yk = 250 MPa is below 400 MPa'],
    [{ creep: { RH: 120, t0: 28 } }, 'Relative humidity RH must be between 20 and 100 %.'],
    [{ creep: { RH: 50, t0: 0 } }, 'Age at first loading t₀ must be at least 1 day.'],
    [{ aggregate: 0 }, 'Maximum aggregate size d_g must be between 5 and 40 mm.'],
    [{ concrete: 'C90/105' as never }, 'Concrete class C90/105 is not available'],
    [{ exposure: 'XA1' as never }, 'Exposure class XA1 is not available'],
    [{ fireCover: -5 }, 'The cover for fire must be 0 mm or more.'],
  ] as [Partial<OneWaySlabInput>, string][])('%j', (patch, message) => {
    const r = one(patch);
    expect(r.status).toBe('fail');
    expect(r.checks).toEqual([]);
    expect(r.message).toContain(message);
  });

  test('two-way panels validate their loads too', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, loads: { ...TWO_WAY_EXAMPLE.loads, qk: -1 } });
    expect(r.status).toBe('fail');
    expect(r.message).toBe('Loads must be 0 or more.');
  });
});

describe('I2/I4: crack control drives the bar choice and reports real quantities', () => {
  const crackRow = (r: SlabResult) => r.checks.find((c) => c.id === 'cracking')!;
  const crackResults = (r: SlabResult) => r.groups.find((g) => g.id === 'cracking')!.steps.flatMap((s) => (s.result ? [s.result.value] : []));

  test('h = 300, three 7 m spans: the automatic bars pass crack control', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] });
    expect(crackRow(r).status).toBe('pass');
    expect(r.status).toBe('pass');
  });

  test('a failing crack check shows the quantities from the calculation', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000], bars: { mode: 'manual', dia: 12, spacing: 125, topDia: 16, topSpacing: 225 } });
    const row = crackRow(r);
    expect(row.status).toBe('fail');
    expect(['A_{s,min}', '\\phi', 's']).toContain(row.demand.symbol);
    if (row.demand.symbol === 'A_{s,min}') expect(crackResults(r)).toContain(row.demand.value);
    else expect(crackResults(r)).toContain(row.capacity.value);
  });

  test('two-way: top bars along continuous edges are crack-checked', () => {
    const r = designTwoWaySlab({
      ...TWO_WAY_EXAMPLE, h: 250, edges: { left: 'continuous', right: 'continuous', bottom: 'continuous', top: 'continuous' },
      bars: { mode: 'manual', dia: 10, spacing: 125, topDia: 20, topSpacing: 300 },
    });
    // the hogging edge moments are the largest in the panel, so an edge governs the crack check
    expect(JSON.stringify(r.groups.find((g) => g.id === 'cracking'))).toMatch(/Edge (left|right|bottom|top) \(top bars\) governs/);
  });

  test('two-way automatic bars pass crack control at h = 250 with continuous edges', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 250, edges: { left: 'continuous', right: 'continuous', bottom: 'continuous', top: 'continuous' } });
    expect(crackRow(r).status).toBe('pass');
  });
});

describe('C2: two-way panels with free edges are checked for deflection the way they actually span', () => {
  test('long edges free: the panel spans l_y one way and a 7 m span at h = 180 cannot pass', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 180, lxClear: 5000, lyClear: 7000, edges: { left: 'free', right: 'free', bottom: 'simple', top: 'simple' } });
    expect(r.status).toBe('fail');
  });

  test('one continuous edge, three free: checked as a cantilever and fails', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'free', bottom: 'free', top: 'free' } });
    expect(r.status).toBe('fail');
  });

  test('two adjacent supported edges: deflection is marked for calculation, never a pass', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'free', bottom: 'continuous', top: 'free' } });
    expect(r.status).toBe('fail');
    const steps = r.groups.find((g) => g.id === 'deflection')!.steps;
    expect(steps.some((s) => s.status === 'fail' && (s.note ?? '').includes('7.4.3'))).toBe(true);
  });

  test('one free edge with both x edges supported: one-way check over l_x with the x steel', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'simple', right: 'simple', bottom: 'simple', top: 'free' } });
    const d = r.checks.find((c) => c.id === 'deflection')!;
    const x = r.sections.find((s) => s.name === 'Short span (x)')!;
    expect(d.demand.value).toBeCloseTo(r.layout.twoWay!.lx / x.d, 6);
  });
});
