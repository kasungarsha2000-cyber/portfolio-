// Regression tests for the one-way slab orchestrator. Expected values were hand-checked independently
// (three-moment equation and direct formulas) during planning.
import { expectRel } from '../../test/expectRel';
import { EXAMPLES } from './examples';
import { designOneWaySlab } from './oneWay';
import type { SlabResult } from './types';

const stepIn = (r: SlabResult, group: string, id: string) => r.groups.find((g) => g.id === group)?.steps.find((s) => s.id === id);
const resultOf = (r: SlabResult, group: string, id: string) => stepIn(r, group, id)?.result?.value;

function assertClean(r: SlabResult) {
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') expect(Number.isFinite(v), `${path} = ${v}`).toBe(true);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(r, 'result');
  expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
  for (const g of r.groups)
    for (const s of g.steps) if (s.status !== 'info') expect(s.refs.length, `${g.id}/${s.id} has no reference`).toBeGreaterThan(0);
}

describe('single span, Sri Lanka', () => {
  const r = designOneWaySlab(EXAMPLES.singleSpan);
  test('passes', () => {
    expect(r.status).toBe('pass');
    expect(r.kind).toBe('one-way');
  });
  test('loads and analysis', () => {
    expectRel(resultOf(r, 'actions', 'Gk')!, 5.875);
    expectRel(resultOf(r, 'actions', 'uls-Q-lead')!, 10.93125);
    expect(resultOf(r, 'analysis', 'leff-1')).toBe(3975);
    expectRel(r.sections[0].MEd / 1e6, 21.5901, 1e-5);
  });
  test('bars, cover and steel', () => {
    const s = r.sections[0];
    expect([s.dia, s.spacing]).toEqual([10, 225]);
    expectRel(s.AsProv, 349.066, 1e-5);
    expect(s.d).toBe(150);
    expect(r.layout.cnom).toBe(20);
    expectRel(s.AsReq, 340.958, 1e-5);
    expectRel(resultOf(r, 'limits', 'AsMin')!, 225.925, 1e-5);
  });
  test('shear, deflection, cracking', () => {
    expectRel(resultOf(r, 'shear', 'VEd')!, 20.7694, 1e-5);
    expectRel(resultOf(r, 'shear', 'VRdc')!, 81.333, 1e-5);
    expectRel(resultOf(r, 'deflection', 'ld-basic')!, 60.131, 1e-4);
    expect(stepIn(r, 'deflection', 'ld-check')!.latexSubstituted).toContain('61.56');
    expect(stepIn(r, 'deflection', 'ld-check')!.latexSubstituted).toContain('26.50');
    expect(stepIn(r, 'cracking', 'crack-exempt')!.status).toBe('pass');
  });
  test('shear check utilisation is 25.5 %', () => {
    expect(r.checks.find((c) => c.id === 'shear')!.utilisation).toBeCloseTo(0.2554, 3);
  });
  test('clean report', () => assertClean(r));
});

describe('single span, recommended values', () => {
  const r = designOneWaySlab({ ...EXAMPLES.singleSpan, na: 'recommended' });
  test('A_s,req and l/d', () => {
    expectRel(r.sections[0].AsReq, 339.395, 1e-5);
    expect([r.sections[0].dia, r.sections[0].spacing]).toEqual([10, 225]);
    expect(stepIn(r, 'deflection', 'ld-check')!.latexSubstituted).toContain('= 62.30'); // 62.295 rounded
  });
});

describe('three-span continuous slab', () => {
  test('Sri Lanka option (b)', () => {
    const r = designOneWaySlab({ ...EXAMPLES.continuous, slOption: 'b' });
    const env = r.envelope!;
    expectRel(env.supportHogging[1].M / 1e6, -17.2721, 1e-5);
    expect(env.supportHogging[1].caseId).toBe('Q-lead/all');
    expectRel(env.spanSagging[0].M / 1e6, 14.7819, 1e-5);
    expect(env.spanSagging[0].caseId).toBe('Q-lead/alt-odd');
    assertClean(r);
  });
  test('Sri Lanka default picks option (c) for a 10 m wide slab', () => {
    const r = designOneWaySlab(EXAMPLES.continuous);
    const env = r.envelope!;
    expectRel(env.supportHogging[1].M / 1e6, -13.8176, 1e-5);
    expectRel(env.spanSagging[0].M / 1e6, 15.234, 1e-5);
    expect(stepIn(r, 'bending-support-B', 'xd-limit')!.latexSubstituted).toContain('0.400');
    expect(r.layout.top.length).toBe(2);
    expect(r.status).toBe('pass');
    assertClean(r);
  });
});

describe('cantilever', () => {
  test('top steel for the hogging moment at the root', () => {
    const r = designOneWaySlab(EXAMPLES.cantilever);
    expectRel(resultOf(r, 'actions', 'uls-Q-lead')!, 11.1);
    expect(resultOf(r, 'analysis', 'leff-1')).toBe(1600);
    const top = r.sections.find((s) => s.face === 'top')!;
    expectRel(top.MEd / 1e6, 14.208, 1e-5);
    expectRel(resultOf(r, 'shear', 'VEd')!, 16.65, 1e-5);
    assertClean(r);
  });
  test('canopy: wind uplift reverses the moment', () => {
    const r = designOneWaySlab(EXAMPLES.canopy);
    expectRel(resultOf(r, 'actions', 'uls-W-uplift')!, -0.75);
    const bottom = r.sections.find((s) => s.face === 'bottom')!;
    const top = r.sections.find((s) => s.face === 'top')!;
    expectRel(bottom.MEd / 1e6, 0.6096, 1e-3);
    expect(bottom.AsProv).toBeGreaterThanOrEqual(resultOf(r, 'limits', 'AsMin')!);
    expectRel(top.MEd / 1e6, 4.6026, 1e-4);
    const warn = r.groups.flatMap((g) => g.steps).find((s) => s.title === 'Load reversal under wind uplift');
    expect(warn?.status).toBe('warn');
    assertClean(r);
  });
});

describe('failures are reported, not thrown', () => {
  test('a slab that is too thin', () => {
    const t0 = performance.now();
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, h: 100, clearSpans: [6000] });
    expect(performance.now() - t0).toBeLessThan(200);
    expect(r.status).toBe('fail');
    expect(r.message!.startsWith('No bar arrangement up to H20 satisfies all checks — increase the slab thickness.')).toBe(true);
    assertClean(r);
  });
  test('f_yk above the Sri Lanka cap', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, fyk: 550 });
    expect(r.status).toBe('fail');
    expect(r.message).toContain('exceeds the National Annex limit of 500 MPa');
  });
  test('a negative span names the field', () => {
    const r = designOneWaySlab({ ...EXAMPLES.singleSpan, clearSpans: [-1] });
    expect(r.status).toBe('fail');
    expect(r.message).toMatch(/Span 1/);
  });
});
