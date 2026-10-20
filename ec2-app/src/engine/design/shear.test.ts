// VE: EC2-6.2a, EC2-6.2b, EC2-6.3N, EC2-9.3.2(1)
import { expectRel } from '../../test/expectRel';
import { getProfile } from '../ndp';
import { shearNoLinks } from './shear';

const sl = getProfile('sri-lanka');
const base = { VEd: 20769.375, bw: 1000, d: 150, AsL: 502.65, fck: 30, gammaC: 1.5 };

describe('shearNoLinks (6.2.2)', () => {
  test('k is capped at 2.0 and v_min governs for a lightly reinforced slab', () => {
    const r = shearNoLinks(base, sl);
    expect(r.value.k).toBe(2.0);
    expectRel(r.value.rhoL, 0.003351);
    expectRel(r.value.VRdc, 81332.65, 1e-6);
    expect(r.value.ok).toBe(true);
    expect(r.steps.find((s) => s.id === 'k')!.latexSubstituted).toMatch(/= 2\.155 > 2\.0$/);
    expect(r.steps.find((s) => s.id === 'VRdc')!.note).toMatch(/v_min governs/);
  });
  test('Expression 6.2.a governs for more steel', () => {
    expectRel(shearNoLinks({ ...base, AsL: 1340.4 }, sl).value.VRdc, 107743.39, 1e-6);
  });
  test('rho_l is limited to 0.02', () => {
    expect(shearNoLinks({ ...base, AsL: 5000 }, sl).value.rhoL).toBe(0.02);
  });
  test('failure explains the 200 mm rule of 9.3.2(1)', () => {
    const r = shearNoLinks({ ...base, VEd: 90000 }, sl);
    expect(r.value.ok).toBe(false);
    const last = r.steps[r.steps.length - 1];
    expect(last.status).toBe('fail');
    expect(last.note).toMatch(/at least 200 mm/);
  });
});
