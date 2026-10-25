import { barArea } from '../design/bars';
import { concrete } from '../materials/concrete';
import { RECOMMENDED } from '../ndp/recommended';
import { SRI_LANKA } from '../ndp/sriLanka';
import { expectRel } from '../../test/expectRel';
import { footingActions, netPressure, planOf } from './bearing';
import { FOOTING_EXAMPLES } from './examples';
import { faceMoment, footingBars, footingSteelLimits } from './flexure';

const ex = FOOTING_EXAMPLES;
const C = concrete('C30/37').value;

describe('moment at the face of the column', () => {
  test('uniform net pressure: M = σ B a²/2 with a = (L − c)/2', () => {
    const a = footingActions(ex.pad, SRI_LANKA).value;
    const plan = planOf(ex.pad);
    const r = faceMoment({ net: netPressure({ NEd: a.NEd, Mx: 0, My: 0, plan }), plan, dir: 'x' }).value;
    const sigma = a.NEd / (2400 * 2400);
    expect(r.cant).toBe(1000);
    expectRel(r.M, (sigma * 2400 * 1000 ** 2) / 2);
  });

  test('a moment makes the pressure trapezoidal: M = B a²(σ_face + 2σ_edge)/6 on the heavier side', () => {
    const a = footingActions(ex.padMoment, RECOMMENDED).value;
    const plan = planOf(ex.padMoment);
    const net = netPressure({ NEd: a.NEd, Mx: a.Mx, My: 0, plan });
    const r = faceMoment({ net, plan, dir: 'x' }).value;
    const cant = (2800 - 400) / 2;
    expectRel(r.M, (2000 * cant ** 2 * (net(200, 0) + 2 * net(1400, 0))) / 6);
    const ry = faceMoment({ net, plan, dir: 'y' }).value;
    expectRel(ry.M, (2800 * ((2000 - 300) / 2) ** 2 * net(0, 0)) / 2);
  });

  test('a strip bends across its width only, per metre', () => {
    const a = footingActions(ex.strip, RECOMMENDED).value;
    const plan = planOf(ex.strip);
    const r = faceMoment({ net: netPressure({ NEd: a.NEd, Mx: 0, My: 0, plan }), plan, dir: 'x' }).value;
    expectRel(r.M, ((a.NEd / 1200) * ((1200 - 230) / 2) ** 2) / 2);
  });
});

describe('steel limits over the full width', () => {
  test('A_s,min = max(0.26 f_ctm/f_yk b d; 0.0013 b d) with b the footing width', () => {
    const r = footingSteelLimits({ b: 2400, d: 430, h: 500, fctm: C.fctm, fyk: 500 }).value;
    expectRel(r.AsMin, Math.max((0.26 * C.fctm * 2400 * 430) / 500, 0.0013 * 2400 * 430));
  });
});

describe('bars', () => {
  test('the lightest bar and spacing that carry M_Ed, meet A_s,min and s_max, with d from the bar size', () => {
    const r = footingBars({ MEd: 378e6, width: 2400, h: 500, cnom: 40, inner: 0, fyk: 500, c: C, p: SRI_LANKA, aggregate: 20 }).value;
    expect(r.ok).toBe(true);
    expect(r.AsProv).toBeGreaterThanOrEqual(r.AsReq);
    expect(r.AsProv).toBeGreaterThanOrEqual(r.AsMin);
    expect(r.spacing).toBeLessThanOrEqual(r.smax);
    expect(r.dia).toBeGreaterThanOrEqual(10);
    expectRel(r.d, 500 - 40 - r.dia / 2);
    expectRel(r.AsProv, r.n * barArea(r.dia));
  });

  test('an accept test (the anchorage) steers the automatic choice; with none accepted the lightest that bends is kept', () => {
    const base = { MEd: 378e6, width: 2400, h: 500, cnom: 40, inner: 0, fyk: 500, c: C, p: SRI_LANKA, aggregate: 20 };
    const plain = footingBars(base).value;
    expect(plain.dia).toBeGreaterThan(10);
    const small = footingBars({ ...base, accept: (b) => b.dia <= 10 }).value;
    expect(small.dia).toBe(10);
    expect(small.ok).toBe(true);
    const none = footingBars({ ...base, accept: () => false }).value;
    expect(none.dia).toBe(plain.dia);
    expect(none.spacing).toBe(plain.spacing);
  });

  test('a moment the base cannot carry asks for a deeper base, not a deeper beam', () => {
    const r = footingBars({ MEd: 3000e6, width: 1000, h: 250, cnom: 40, inner: 0, fyk: 500, c: C, p: SRI_LANKA, aggregate: 20 });
    expect(r.value.ok).toBe(false);
    const text = r.steps.map((s) => `${s.title} ${s.note ?? ''}`).join(' ');
    expect(text).not.toMatch(/beam/);
    expect(text).toMatch(/deepen the base/);
  });

  test('manual bars are checked as entered; a second layer sits on the first', () => {
    const r = footingBars({ MEd: 378e6, width: 2400, h: 500, cnom: 40, inner: 16, fyk: 500, c: C, p: SRI_LANKA, aggregate: 20, manual: { dia: 12, spacing: 300 } }).value;
    expect(r.dia).toBe(12);
    expect(r.spacing).toBe(300);
    expect(r.ok).toBe(false);
    expectRel(r.d, 500 - 40 - 16 - 6);
  });
});
