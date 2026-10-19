// VE: EC2-5.1.3, NA-SL-5.1.3, EC2-5.5(4)
import { expectRel } from '../../test/expectRel';
import { getProfile } from '../ndp';
import { arrangements, envelope } from './arrangements';

const rec = getProfile('recommended');
const sl = getProfile('sri-lanka');
const spans = [4000, 4000, 4000];
const ends = { left: 'pin', right: 'pin' } as const;
const lc = [{ id: 'Q-lead', gd: 10, qd: 6, patterned: true }];

describe('arrangements', () => {
  test('recommended: alternate and adjacent patterns', () => {
    expect(arrangements(3, rec, { qk: 2, gk: 5.875 }).value.list.map((a) => a.id)).toEqual(['alt-odd', 'alt-even', 'adj-1-2', 'adj-2-3']);
  });
  test('single span: one case', () => {
    expect(arrangements(1, sl, { qk: 2, gk: 5.875 }).value.list.map((a) => a.id)).toEqual(['all']);
  });
  test('Sri Lanka (c) refused for a small bay falls back to (b)', () => {
    const r = arrangements(3, sl, { qk: 2, gk: 5.875, bayArea: 25, spans }).value;
    expect(r.usedOption).toBe('b');
    expect(r.optionCRefused).toContain('bay area 25.0 m² ≤ 30 m²');
    expect(r.list.map((a) => a.id)).toEqual(['all', 'alt-odd', 'alt-even']);
  });
  test('Sri Lanka (c) refused when Q_k/G_k > 1.25', () => {
    expect(arrangements(3, sl, { qk: 5, gk: 3, bayArea: 40, spans }).value.optionCRefused).toContain('Q_k/G_k = 1.67 > 1.25');
  });
  test('redistribution ratio applies to every case', () => {
    const r = arrangements(3, rec, { qk: 2, gk: 5.875, delta: 0.85, spans }).value;
    expect(r.deltaSupports).toBe(0.85);
    for (const a of r.list) expect(a.supportReduction).toBeCloseTo(0.15, 12);
  });
  test('delta below k5 is rejected', () => {
    expect(() => arrangements(3, rec, { qk: 2, gk: 5.875, delta: 0.6, spans })).toThrow(/δ must be between 0.70 and 1.00/);
  });
  test('redistribution is refused when adjacent spans differ by more than 2:1 (5.5(4)b)', () => {
    expect(() => arrangements(2, rec, { qk: 2, gk: 5.875, delta: 0.85, spans: [2000, 5000] })).toThrow(/span ratio/);
  });
});

describe('envelope', () => {
  test('recommended: three equal spans, g_d = 10, q_d = 6', () => {
    const env = envelope(spans, ends, lc, arrangements(3, rec, { qk: 2, gk: 5.875 }).value.list);
    expectRel(env.spanSagging[0].M, 22.445e6, 1e-6);
    expect(env.spanSagging[0].x).toBeCloseTo(1675, 6);
    expect(env.spanSagging[0].caseId).toBe('Q-lead/alt-odd');
    expectRel(env.spanSagging[1].M, 11.2e6, 1e-6);
    expect(env.spanSagging[1].caseId).toBe('Q-lead/alt-even');
    expectRel(env.supportHogging[1].M, -27.2e6, 1e-6);
    expect(env.supportHogging[1].caseId).toBe('Q-lead/adj-1-2');
  });
  test('Sri Lanka (b)', () => {
    const env = envelope(spans, ends, lc, arrangements(3, sl, { qk: 2, gk: 5.875, slOption: 'b', spans }).value.list);
    expectRel(env.supportHogging[1].M, -25.6e6, 1e-6);
    expect(env.supportHogging[1].caseId).toBe('Q-lead/all');
    expectRel(env.spanSagging[0].M, 22.445e6, 1e-6);
  });
  test('Sri Lanka (c): 20 % support reduction with the consequential span increase', () => {
    const r = arrangements(3, sl, { qk: 2, gk: 5.875, bayArea: 40, spans }).value;
    expect(r.usedOption).toBe('c');
    expect(r.deltaSupports).toBe(0.8);
    const env = envelope(spans, ends, lc, r.list);
    expectRel(env.supportHogging[1].M, -20.48e6, 1e-6);
    expectRel(env.spanSagging[0].M, 22.5792e6, 1e-6);
    expect(env.spanSagging[0].x).toBeCloseTo(1680, 6);
  });
  test('the cantilever support moment is not reduced', () => {
    const r = arrangements(2, sl, { qk: 2, gk: 5.875, bayArea: 40, spans: [4000, 1000] }).value;
    const env = envelope([4000, 1000], { left: 'pin', right: 'free' }, [{ id: 'Q-lead', gd: 10, qd: 0, patterned: true }], r.list);
    expectRel(env.supportHogging[1].M, -5e6, 1e-6);
  });
  test('unpatterned cases load every span', () => {
    const env = envelope(spans, ends, [{ id: 'W-uplift', gd: 5, qd: -8, patterned: false }], arrangements(3, rec, { qk: 2, gk: 5 }).value.list);
    expect(env.cases.map((c) => c.caseId)).toEqual(['W-uplift']);
    // net upward load: the support moment is positive (+0.1·3·4000² = 4.8e6), so there is no hogging there
    expect(env.supportHogging[1].M).toBe(0);
    expectRel(Math.max(...env.Mmax), 4.8e6, 1e-6);
  });
});
