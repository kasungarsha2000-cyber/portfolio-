import { barArea } from '../design/bars';
import { expectRel } from '../../test/expectRel';
import { asRequired, barPositions, biaxialExponent, interactionCurve, layersFor, nRdMax, resistanceAt, sectionForces, steelRadius, type Sec } from './interaction';

// 300 × 400 (b × h), 4H20 in the corners, d2 = 50 mm, C30/37 with α_cc = 1, f_yk = 500
const A20 = barArea(20);
const bars = barPositions({ b: 300, h: 400, cover: 50, nb: 2, nh: 2 });
const secZ: Sec = { D: 400, width: 300, layers: layersFor(bars, 'z', 300, 400, A20), fcd: 20, fyd: 500 / 1.15, Es: 200000 };

describe('bar positions and layers', () => {
  test('n = 2nb + 2nh − 4, corners first, measured from the centre', () => {
    const p = barPositions({ b: 300, h: 500, cover: 50, nb: 3, nh: 4 });
    expect(p.length).toBe(2 * 3 + 2 * 4 - 4);
    expect(p.slice(0, 4)).toEqual([{ y: 200, z: 100 }, { y: -200, z: 100 }, { y: -200, z: -100 }, { y: 200, z: -100 }]);
    expect(p).toContainEqual({ y: 200, z: 0 });
    expect(p.filter((b) => b.z === 100).map((b) => Math.round(b.y)).sort((a, c) => a - c)).toEqual([-200, -67, 67, 200]);
  });

  test('bending about z sees the bars at their depth across h; bars at one depth merge', () => {
    const p = barPositions({ b: 300, h: 500, cover: 50, nb: 3, nh: 4 });
    const z = layersFor(p, 'z', 300, 500, 100);
    expect(z.map((l) => Math.round(l.depth))).toEqual([50, 183, 317, 450]);
    expect(z.map((l) => l.As)).toEqual([300, 200, 200, 300]);
    const y = layersFor(p, 'y', 300, 500, 100);
    expect(y.map((l) => [l.depth, l.As])).toEqual([[50, 400], [150, 200], [250, 400]]);
  });

  test('radius of gyration of the steel (5.35)', () => {
    expectRel(steelRadius(secZ.layers, 400), 150);
  });
});

describe('section forces (6.1, Figure 6.1)', () => {
  test('N rises with the neutral axis depth, from full tension to full compression', () => {
    const xs = [1, 20, 50, 100, 200, 300, 400, 450, 500, 600, 1000];
    const N = xs.map((x) => sectionForces(secZ, x).N);
    expect(N[0]).toBeLessThan(-4 * A20 * 400);
    for (let k = 1; k < N.length; k++) expect(N[k]).toBeGreaterThan(N[k - 1]);
  });

  test('uniform strain ε_c2 at very deep x: η f_cd A_c + A_s·E_s·0.002', () => {
    expectRel(sectionForces(secZ, 1e9).N, 20 * 300 * 400 + 4 * A20 * 400, 1e-4);
    expect(Math.abs(sectionForces(secZ, 1e9).M)).toBeLessThan(1e3);
  });

  test('N_Rd,max is the largest axial force the section carries (at least the uniform-strain value)', () => {
    const n = nRdMax(secZ);
    expect(n).toBeGreaterThanOrEqual(20 * 300 * 400 + 4 * A20 * 400 - 1);
    expect(n).toBeLessThan((20 * 300 * 400 + 4 * A20 * 400) * 1.01);
  });
});

describe('moment resistance at N_Ed', () => {
  test('pure bending matches the doubly reinforced hand calculation', () => {
    // 4800x + As·700(x − 50)/x = As·f_yd (bottom bars yield, top bars elastic)
    const As = 2 * A20;
    const fyd = 500 / 1.15;
    const a = 4800, b = As * 700 - As * fyd, c = -As * 700 * 50;
    const x = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
    const M = 4800 * x * (200 - 0.4 * x) + As * (700 * (x - 50)) / x * 150 + As * fyd * 150;
    const r = resistanceAt(0, secZ)!;
    expectRel(r.x, x, 5e-3);
    expectRel(r.MRd, M, 5e-3);
  });

  test('beyond the squash load there is no resistance', () => {
    expect(resistanceAt(nRdMax(secZ) * 1.01, secZ)).toBeNull();
  });

  test('the curve runs from pure tension to N_Rd,max in kN and kNm', () => {
    const c = interactionCurve(secZ);
    expect(c[0].N).toBeLessThan(0);
    expectRel(c[c.length - 1].N, nRdMax(secZ) / 1e3, 1e-3);
    expect(Math.max(...c.map((p) => p.M))).toBeGreaterThan(89);
  });
});

describe('steel required', () => {
  const unit = layersFor(bars, 'z', 300, 400, 1 / 4);
  test('the scaled arrangement just carries M_Ed at N_Ed, and more moment needs more steel', () => {
    const As1 = asRequired({ NEd: 1000e3, MEd: 120e6, sec: secZ, unit })!;
    const As2 = asRequired({ NEd: 1000e3, MEd: 160e6, sec: secZ, unit })!;
    expect(As2).toBeGreaterThan(As1);
    const r = resistanceAt(1000e3, { ...secZ, layers: unit.map((l) => ({ ...l, As: l.As * As1 })) })!;
    expectRel(r.MRd, 120e6, 2e-3);
  });

  test('none when the concrete alone is enough; null when not reachable', () => {
    expect(asRequired({ NEd: 1000e3, MEd: 10e6, sec: secZ, unit })).toBe(0);
    expect(asRequired({ NEd: 1000e3, MEd: 2000e6, sec: secZ, unit })).toBeNull();
  });
});

describe('biaxial exponent a (5.39)', () => {
  test('interpolated in N_Ed/N_Rd', () => {
    expect([0.05, 0.1, 0.4, 0.7, 0.85, 1, 1.2].map(biaxialExponent)).toEqual([1, 1, 1.25, 1.5, 1.75, 2, 2]);
  });
});

describe('cross-check with a published answer', () => {
  test('Worked Examples to EC2, Example 5.1 (The Concrete Centre): 300 × 300, N_Ed 1620 kN, M_Ed 47.8 kNm, d2 = 49 mm → A_s ≈ 1215 mm² from the design chart', () => {
    const sec: Sec = { D: 300, width: 300, layers: [], fcd: (0.85 * 30) / 1.5, fyd: 500 / 1.15, Es: 200000 };
    const As = asRequired({ NEd: 1620e3, MEd: 47.8e6, sec, unit: [{ depth: 49, As: 0.5 }, { depth: 251, As: 0.5 }] })!;
    // the chart uses the parabola-rectangle diagram and is read by interpolation; the tool uses the rectangular block
    expect(Math.abs(As - 1215) / 1215).toBeLessThan(0.07);
  });
});
