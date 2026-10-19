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

describe('C1: wind uplift designs the top face in spans and panels', () => {
  const upliftLoads = { superimposedG: 0, category: 'H' as const, qk: 0.4, partitions: 0 as const, wk: -6 };

  test('single span under net uplift gets full-length top bars for the hogging span moment', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, h: 150, loads: upliftLoads });
    const chk = r.checks.find((c) => c.id === 'flexure-top-reversal')!;
    expect(chk).toBeTruthy();
    expect(chk.demand.value).toBeGreaterThan(0);
    expect(r.layout.topFull).toBeTruthy();
    expect(r.sections.some((s) => s.face === 'top' && s.reversal)).toBe(true);
    // the span hogging moment from the uplift case is what the top layer is designed for
    const Mmin = Math.min(...r.envelope!.Mmin);
    expect(r.sections.find((s) => s.reversal)!.MEd).toBeCloseTo(-Mmin, 0);
  });

  test('continuous strip under net uplift: the top layer covers the span hogging', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, h: 150, loads: upliftLoads });
    const chk = r.checks.find((c) => c.id === 'flexure-top-reversal')!;
    expect(chk.demand.value).toBeGreaterThan(0);
    expect(r.layout.topFull).toBeTruthy();
  });

  test('two-way panel under net uplift gets a top mesh in both directions', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 150, loads: upliftLoads });
    expect(r.checks.map((c) => c.id)).toEqual(expect.arrayContaining(['flexure-top-x-reversal', 'flexure-top-y-reversal']));
    expect(r.layout.twoWay!.topMesh).toBeTruthy();
    expect(r.warnings.join(' ')).not.toContain('check top reinforcement');
  });

  test('gravity-only designs get no reversal steel', () => {
    for (const r of [designOneWaySlab(EXAMPLES.continuous), designOneWaySlab(EXAMPLES.canopy), designTwoWaySlab(TWO_WAY_EXAMPLE)]) {
      expect(r.checks.some((c) => c.id.includes('reversal'))).toBe(false);
      expect(r.layout.topFull).toBeUndefined();
    }
  });
});

describe('deferred minors', () => {
  test('two-way plate stiffness is reported in MNm²/m', () => {
    const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
    const st = r.groups.find((g) => g.id === 'analysis')!.steps.find((s) => s.id === 'stiffness')!;
    expect(st.result!.unit).toBe('MNm²/m');
  });

  test('when no bars work, the message names the closest arrangement and why it failed', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, h: 100, clearSpans: [6000] });
    expect(r.status).toBe('fail');
    expect(r.message).toMatch(/Closest arrangement tried: H\d+ @ \d+ — (deflection|bending|crack control)/);
  });
});

describe('wind-leading combinations are pattern-loaded', () => {
  test('continuous slab with downward wind: the wind-leading case is patterned like the imposed-leading one', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, slOption: 'b', loads: { ...EXAMPLES.continuous.loads, wk: 1.0 } });
    const ids = r.envelope!.cases.map((c) => c.caseId);
    expect(ids).toEqual(expect.arrayContaining(['W-lead/all', 'W-lead/alt-odd', 'W-lead/alt-even']));
  });
});

describe('two-way: twisting, shear width, corner and free-edge bars', () => {
  test('shear uses the line reaction averaged over 1 m', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'simple', top: 'free' } });
    const shear = r.checks.find((c) => c.id === 'shear')!;
    const averaged = Object.values(r.plate!.summary.design.edgeShear);
    expect(averaged.some((v) => Math.abs(v - shear.demand.value) < 1e-6)).toBe(true);
  });

  test('corner bars appear in the layout and the 3D model', () => {
    const r = designTwoWaySlab(TWO_WAY_EXAMPLE);
    const cz = r.layout.twoWay!.corners!;
    expect(cz.held).toHaveLength(4);
    expect(cz.length).toBeCloseTo(0.2 * Math.min(r.layout.twoWay!.lx, r.layout.twoWay!.ly), 6);
    expect(cz.dia).toBeGreaterThan(0);
  });

  test('a free edge gets U-bars designed for the twisting along it', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'simple', top: 'free' } });
    expect(r.checks.map((c) => c.id)).toContain('flexure-free-edge-top');
  });
});

