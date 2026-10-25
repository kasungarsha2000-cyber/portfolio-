import { RECOMMENDED } from '../ndp/recommended';
import { SRI_LANKA } from '../ndp/sriLanka';
import { expectRel } from '../../test/expectRel';
import { footingActions, netPressure, planOf } from './bearing';
import { FOOTING_EXAMPLES } from './examples';
import { beamShear, kTable61, punching, punchingAt } from './shear';

const ex = FOOTING_EXAMPLES;
const padA = footingActions(ex.pad, SRI_LANKA).value;
const padPlan = planOf(ex.pad);
const padNet = netPressure({ NEd: padA.NEd, Mx: 0, My: 0, plan: padPlan });

describe('beam shear at d from the face (6.2.2)', () => {
  test('V_Ed = σ_net × width × (a − d), against V_Rd,c over the full width', () => {
    const r = beamShear({ net: padNet, plan: padPlan, dir: 'x', d: 430, AsL: 3000, fck: 30, p: SRI_LANKA }).value;
    expectRel(r.VEd, (padA.NEd / (2400 * 2400)) * 2400 * (1000 - 430));
    expect(r.VRdc).toBeGreaterThan(0);
  });

  test('no shear when the whole cantilever is within d of the face', () => {
    const r = beamShear({ net: padNet, plan: padPlan, dir: 'x', d: 1100, AsL: 3000, fck: 30, p: SRI_LANKA });
    expect(r.value.VEd).toBe(0);
    expect(r.value.ok).toBe(true);
  });
});

describe('punching of a column base (6.4.4(2), 6.48 – 6.53)', () => {
  const base = { net: padNet, NEd: padA.NEd, Mx: 0, My: 0, plan: padPlan, d: 430, rho: 0.003, fck: 30, p: SRI_LANKA };

  test('at a = 2d: u, ΔV_Ed, v_Ed and v_Rd by hand', () => {
    const r = punchingAt({ ...base, a: 860 });
    expectRel(r.u, 1600 + 2 * Math.PI * 860);
    const A = 400 * 400 + 2 * 860 * 800 + Math.PI * 860 ** 2;
    expectRel(r.dV, (padA.NEd / (2400 * 2400)) * A);
    expectRel(r.vEd, (padA.NEd - r.dV) / (r.u * 430));
    const k = 1 + Math.sqrt(200 / 430);
    const vRdc = Math.max(0.12 * k * (100 * 0.003 * 30) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(30));
    expectRel(r.vRd, vRdc);
  });

  test('closer in, the resistance rises with 2d/a', () => {
    const at2d = punchingAt({ ...base, a: 860 });
    const atd = punchingAt({ ...base, a: 430 });
    expectRel(atd.vRd, at2d.vRd * 2);
  });

  test('the column face: v_Ed = β V_Ed/(u0 d) against v_Rd,max = 0.5 ν f_cd (Sri Lanka) or 0.4 ν f_cd', () => {
    const r = punching(base).value;
    expectRel(r.u0, 1600);
    expectRel(r.vEd0, padA.NEd / (1600 * 430));
    expectRel(r.vRdMax, 0.5 * 0.6 * (1 - 30 / 250) * ((0.85 * 30) / 1.5));
    const rec = punching({ ...base, p: RECOMMENDED }).value;
    expectRel(rec.vRdMax, 0.4 * 0.6 * (1 - 30 / 250) * (30 / 1.5));
  });

  test('the governing perimeter is the one with the least margin, within 2d and the base', () => {
    const r = punching(base).value;
    expect(r.crit.a).toBeGreaterThan(0);
    expect(r.crit.a).toBeLessThanOrEqual(860 + 1e-9);
    for (const a of [100, 300, 600, 860]) {
      const s = punchingAt({ ...base, a });
      expect(s.vEd / s.vRd).toBeLessThanOrEqual(r.crit.vEd / r.crit.vRd + 1e-9);
    }
  });

  test('a thin base fails punching, with finite numbers', () => {
    const r = punching({ ...base, d: 180 });
    expect(r.value.ok).toBe(false);
    for (const s of r.steps) expect(JSON.stringify(s)).not.toMatch(/NaN|Infinity/);
  });

  test('k of Table 6.1, interpolated in c1/c2', () => {
    expect([0.3, 0.5, 0.75, 1, 1.5, 2, 3, 4].map(kTable61)).toEqual([0.45, 0.45, 0.525, 0.6, 0.65, 0.7, 0.8, 0.8]);
  });

  test('a moment raises v_Ed by 1 + k M u/(V_Ed,red W) (6.51)', () => {
    const plain = punchingAt({ ...base, a: 430 });
    const withM = punchingAt({ ...base, a: 430, Mx: 100e6 });
    const W = 400 ** 2 / 2 + 400 * 400 + 2 * 400 * 430 + 4 * 430 ** 2 + Math.PI * 430 * 400;
    expectRel(withM.vEd, plain.vEd * (1 + (0.6 * 100e6 * plain.u) / ((padA.NEd - plain.dV) * W)));
  });
});
