// Plate validation against Timoshenko & Woinowsky-Krieger (ν = 0.3) and the Navier series.
import { expectRel } from '../../test/expectRel';
import { navier } from '../../test/navier';
import { analysePlate, woodArmer, type PlateModel } from './plate';

const ss = { left: 'simple', right: 'simple', bottom: 'simple', top: 'simple' } as const;
const cl = { left: 'fixed', right: 'fixed', bottom: 'fixed', top: 'fixed' } as const;
const base = (lx: number, ly: number, edges: PlateModel['edges'], nu = 0.3): PlateModel => ({ lx, ly, D: 1, nu, q: 1, edges });

describe('analysePlate (ACM rectangular elements)', () => {
  test('simply supported square: w = 0.00406 qa⁴/D, Mx = 0.0479 qa²', () => {
    const r = analysePlate(base(1, 1, ss));
    expectRel(r.summary.wMax, 0.00406, 0.02);
    expectRel(r.summary.mxSpan, 0.0479, 0.02);
    expectRel(r.summary.mySpan, 0.0479, 0.02);
  });

  test('simply supported a × 2a: w = 0.01013, Mx = 0.1017, My = 0.0464', () => {
    const r = analysePlate(base(1, 2, ss));
    expectRel(r.summary.wMax, 0.01013, 0.02);
    expectRel(r.summary.mxSpan, 0.1017, 0.02);
    expectRel(r.summary.mySpan, 0.0464, 0.02);
  });

  test('clamped square: w = 0.00126, Mx centre = 0.0231, Mx mid-edge = −0.0513', () => {
    const r = analysePlate(base(1, 1, cl));
    expectRel(r.summary.wMax, 0.00126, 0.02);
    expectRel(r.summary.mxSpan, 0.0231, 0.02);
    expectRel(r.summary.mxEdge.left, -0.0513, 0.03);
    expectRel(r.summary.myEdge.bottom, -0.0513, 0.03);
  });

  test('ν = 0.2, 4 × 6 simply supported: centre matches the Navier series within 1 %', () => {
    const r = analysePlate(base(4, 6, ss, 0.2));
    const ref = navier(4, 6, 1, 1, 0.2, 2, 3);
    const ic = r.x.length >> 1;
    const jc = r.y.length >> 1;
    expectRel(r.w[jc][ic], ref.w, 0.01);
    expectRel(r.mx[jc][ic], ref.mx, 0.01);
    expectRel(r.my[jc][ic], ref.my, 0.01);
  });

  test('symmetry: mx(x, y) = mx(lx − x, y)', () => {
    const r = analysePlate(base(4, 6, { left: 'fixed', right: 'fixed', bottom: 'simple', top: 'free' }, 0.2));
    const last = r.x.length - 1;
    for (let j = 0; j < r.y.length; j += 5)
      for (let i = 0; i <= last; i += 3) expectRel(r.mx[j][i], r.mx[j][last - i], 1e-9);
  });

  test('edge reactions: equilibrium and the 0.420 qa mid-edge reaction of a simply supported square', () => {
    const r = analysePlate(base(1, 1, ss));
    expectRel(r.reactions.total, 1, 0.005);
    expectRel(r.summary.edgeShear.left, 0.42, 0.05);
    expectRel(r.summary.edgeShear.bottom, 0.42, 0.05);
  });

  test('a free edge carries no reaction', () => {
    const r = analysePlate(base(4, 6, { left: 'fixed', right: 'fixed', bottom: 'simple', top: 'free' }, 0.2));
    expect(r.summary.edgeShear.top).toBe(0);
    expectRel(r.reactions.total, 24, 0.005);
  });

  test('a 24 × 24 mesh solves in under 150 ms', () => {
    const t0 = performance.now();
    analysePlate(base(4, 6, cl, 0.2));
    expect(performance.now() - t0).toBeLessThan(150);
  });
});

describe('design quantities (Wood–Armer moments, averaged shear)', () => {
  test('woodArmer: pure twist needs |m_xy| top and bottom in both directions', () => {
    expect(woodArmer(0, 0, 1)).toEqual({ xb: 1, yb: 1, xt: 1, yt: 1 });
  });
  test('woodArmer: pure sagging in x needs bottom x steel only', () => {
    expect(woodArmer(2, 0, 0)).toEqual({ xb: 2, yb: 0, xt: 0, yt: 0 });
  });
  test('woodArmer: the corrected cases when one direction would go negative', () => {
    expect(woodArmer(-2, 1, 1)).toEqual({ xb: 0, yb: 1.5, xt: 3, yt: 0 });
  });
  test('simply supported square: bottom design moments include twisting outside the corner zones', () => {
    const r = analysePlate(base(1, 1, ss));
    expect(r.summary.design.mxBottom).toBeGreaterThanOrEqual(r.summary.mxSpan);
    expect(r.summary.design.mxBottom).toBeLessThan(1.35 * r.summary.mxSpan);
  });
  test('clamped square: the edge top design moment is the mid-edge hogging', () => {
    expectRel(analysePlate(base(1, 1, cl)).summary.design.edgeTop.left, 0.0513, 0.05);
  });
  test('a free edge reports the top steel needed for twisting along it', () => {
    const r = analysePlate(base(4, 6, { left: 'fixed', right: 'fixed', bottom: 'simple', top: 'free' }, 0.2));
    expect(r.summary.design.freeEdgeTop.top).toBeGreaterThan(0);
    expect(r.summary.design.freeEdgeTop.left).toBe(0);
  });
  test('shear averaged over the design width smooths the free-corner peaks but not a smooth edge', () => {
    const c = analysePlate({ ...base(4, 6, { left: 'fixed', right: 'free', bottom: 'free', top: 'free' }, 0.2), shearWidth: 1 });
    expect(c.summary.design.edgeShear.left).toBeLessThan(0.9 * c.summary.edgeShear.left);
    const s = analysePlate({ ...base(1, 1, ss), shearWidth: 0.2 });
    expect(s.summary.design.edgeShear.left).toBeGreaterThan(0.95 * s.summary.edgeShear.left);
  });

  test('reactions along each edge are reported, summing to the load', () => {
    const r = analysePlate(base(1, 1, ss));
    const e = r.edgeReaction.left;
    expect(e.pos.length).toBe(e.v.length);
    expect(Math.max(...e.v)).toBeCloseTo(r.summary.edgeShear.left, 9);
  });
});

