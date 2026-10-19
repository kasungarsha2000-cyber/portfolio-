// VE: EC2-7.16a, EC2-7.16b, EC2-7.17, NDP-EC2-7.4.2(2)
import { expectRel } from '../../test/expectRel';
import { getProfile } from '../ndp';
import { spanDepthCheck } from './deflection';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');
const base = {
  system: 'simply-supported' as const, leff: 3975, d: 150, fck: 30,
  rhoReq: 479.6 / 150000, AsReq: 479.6, AsProv: 479.6, fyk: 500, brittlePartitions: false,
};

describe('spanDepthCheck (7.4.2)', () => {
  test('7.16a for a lightly reinforced slab', () => {
    const r = spanDepthCheck(base, sl).value;
    expect(r.expression).toBe('7.16a');
    expectRel(r.basic, 35.62782);
    expect(r.K).toBe(1.0);
    expectRel(r.actual, 26.5);
    expect(r.ok).toBe(true);
  });
  test('7.16b for an end span with rho = 0.008', () => {
    const r = spanDepthCheck({ ...base, system: 'end-span', rhoReq: 0.008 }, sl).value;
    expect(r.expression).toBe('7.16b');
    expectRel(r.basic, 21.6125);
  });
  test('the 310/σs factor is capped at 1.5 by the Sri Lanka NA only', () => {
    expect(spanDepthCheck({ ...base, AsProv: 2 * 479.6 }, sl).value.f310).toBe(1.5);
    expectRel(spanDepthCheck({ ...base, AsProv: 2 * 479.6 }, rec).value.f310, 2.0);
  });
  test('7/l_eff applies above 7 m only with brittle partitions', () => {
    expectRel(spanDepthCheck({ ...base, leff: 7500, brittlePartitions: true }, sl).value.fSpan, 0.933333);
    expect(spanDepthCheck({ ...base, leff: 7500, brittlePartitions: false }, sl).value.fSpan).toBe(1);
  });
  test('allowable = basic × factors; failing when the slab is too slender', () => {
    const r = spanDepthCheck({ ...base, leff: 6000, d: 75, rhoReq: 0.012, AsReq: 900, AsProv: 900 }, sl).value;
    expectRel(r.allowable, r.basic * r.f310 * r.fSpan);
    expect(r.ok).toBe(false);
  });

  test('Sri Lanka NA.3 note 5 limits A_s,prov/A_s,req to 1.5, then 500/f_yk applies', () => {
    expectRel(spanDepthCheck({ ...base, fyk: 400, AsProv: 2 * 479.6 }, sl).value.f310, (500 / 400) * 1.5);
    expectRel(spanDepthCheck({ ...base, fyk: 400, AsProv: 2 * 479.6 }, rec).value.f310, (500 / 400) * 2);
  });
  test('the CEN profile says it sets no upper limit when the factor is large', () => {
    const note = spanDepthCheck({ ...base, AsProv: 2 * 479.6 }, rec).steps.find((s) => s.id === 'f310')!.note ?? '';
    expect(note).toContain('no upper limit');
  });
  test('a very large basic l/d at a very low ρ comes with an explanation', () => {
    const big = spanDepthCheck({ ...base, rhoReq: 0.0008, AsReq: 120, AsProv: 120 }, sl);
    expect(big.steps.find((s) => s.id === 'ld-basic')!.note ?? '').toContain('7.4.3');
    expect(spanDepthCheck(base, sl).steps.find((s) => s.id === 'ld-basic')!.note).toBeUndefined();
  });
});
