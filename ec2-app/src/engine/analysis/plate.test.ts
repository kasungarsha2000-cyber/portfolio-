// Plate validation against Timoshenko & Woinowsky-Krieger (ν = 0.3) and the Navier series.
import { expectRel } from '../../test/expectRel';
import { navier } from '../../test/navier';
import { analysePlate, type PlateModel } from './plate';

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
