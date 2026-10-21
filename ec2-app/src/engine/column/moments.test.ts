import { expectRel } from '../../test/expectRel';
import { axialRatios, curvature, designMoment, designMomentValue, firstOrder, secondOrder } from './moments';

describe('relative axial force and mechanical steel ratio (5.8.3.1, 5.8.8.3)', () => {
  test('n = N_Ed/(A_c f_cd), ω = A_s f_yd/(A_c f_cd)', () => {
    const r = axialRatios({ NEd: 1600e3, Ac: 120000, fcd: 17, As: 1257, fyd: 434.8 });
    expectRel(r.value.n, 1600e3 / (120000 * 17));
    expectRel(r.value.omega, (1257 * 434.8) / (120000 * 17));
  });
});

describe('first order end moments with the imperfection (5.8.8.2, 5.2(7))', () => {
  test('double curvature: N_Ed e_i is added to both ends in the direction of the larger moment', () => {
    const r = firstOrder({ top: 60e6, bottom: -30e6, NEd: 1600e3, ei: 6.875, axis: 'z' });
    expectRel(r.value.M02, 60e6 + 11e6);
    expectRel(r.value.M01, -30e6 + 11e6);
    expectRel(r.value.rm, -19 / 71);
  });

  test('the larger end may be the bottom one, and a negative larger moment is turned positive', () => {
    const r = firstOrder({ top: 20e6, bottom: -50e6, NEd: 1000e3, ei: 10, axis: 'y' });
    expectRel(r.value.M02, 50e6 + 10e6);
    expectRel(r.value.M01, -20e6 + 10e6);
  });

  test('no applied moment: both ends carry the imperfection moment only and r_m = 1', () => {
    const r = firstOrder({ top: 0, bottom: 0, NEd: 1000e3, ei: 10, axis: 'y' });
    expect([r.value.M01, r.value.M02, r.value.rm]).toEqual([10e6, 10e6, 1]);
  });
});

describe('curvature (5.34 – 5.37)', () => {
  const base = { fyd: 434.78, Es: 200000, d: 350, n: 0.6, omega: 0.25, phiEf: 1.2, fck: 30, lambda: 60, axis: 'z' as const };
  test('1/r0 = ε_yd/(0.45 d), K_r, K_φ and 1/r', () => {
    const r = curvature(base).value;
    const invR0 = (434.78 / 200000 / (0.45 * 350)) * 1000; // per metre
    const Kr = (1.25 - 0.6) / (1.25 - 0.4);
    const beta = 0.35 + 30 / 200 - 60 / 150;
    expectRel(r.invR0, invR0);
    expectRel(r.Kr, Kr);
    expectRel(r.beta, beta);
    expectRel(r.Kphi, 1 + beta * 1.2);
    expectRel(r.invR, Kr * (1 + beta * 1.2) * invR0);
  });

  test('K_r is at most 1 and K_φ at least 1', () => {
    expect(curvature({ ...base, n: 0.2 }).value.Kr).toBe(1);
    expect(curvature({ ...base, lambda: 140 }).value.Kphi).toBe(1);
    expect(curvature({ ...base, n: 2 }).value.Kr).toBe(0);
  });
});

describe('second order moment (5.33)', () => {
  test('e2 = (1/r) l0²/c with c = 10, M2 = N_Ed e2', () => {
    const r = secondOrder({ invR: 0.0125, l0: 3000, NEd: 900e3, axis: 'z' }).value;
    expectRel(r.e2, (0.0125 / 1000) * 3000 ** 2 / 10);
    expectRel(r.M2, 900e3 * r.e2);
  });
});

describe('design moment (5.31, 5.32, 6.1(4))', () => {
  test('braced and slender: M_0e = 0.6 M02 + 0.4 M01, at least 0.4 M02', () => {
    const r = designMoment({ braced: true, slender: true, M01: -71e6, M02: 71e6, M2: 20e6, NEd: 1600e3, depth: 400, axis: 'z' }).value;
    expectRel(r.M0e, 0.4 * 71e6);
    expectRel(r.MEd, Math.max(71e6, 0.4 * 71e6 + 20e6, 1600e3 * 20));
    expect(r.governs).toBe('M02');
  });

  test('braced and slender in single curvature: M_0e + M2 governs', () => {
    const r = designMoment({ braced: true, slender: true, M01: 50e6, M02: 50e6, M2: 30e6, NEd: 900e3, depth: 300, axis: 'z' }).value;
    expectRel(r.MEd, 80e6);
    expect(r.governs).toBe('M0e+M2');
  });

  test('unbraced and slender: M02 + M2', () => {
    const r = designMoment({ braced: false, slender: true, M01: 0, M02: 55e6, M2: 40e6, NEd: 600e3, depth: 400, axis: 'z' }).value;
    expectRel(r.MEd, 95e6);
    expect(r.governs).toBe('M02+M2');
  });

  test('a short column with little moment: the minimum eccentricity e0 = max(h/30, 20 mm) governs', () => {
    const r = designMoment({ braced: true, slender: false, M01: 8e6, M02: 8e6, M2: 0, NEd: 2000e3, depth: 900, axis: 'y' }).value;
    expect(r.e0).toBe(30);
    expectRel(r.MEd, 2000e3 * 30);
    expect(r.governs).toBe('e0');
    const s = designMoment({ braced: true, slender: false, M01: 8e6, M02: 8e6, M2: 0, NEd: 2000e3, depth: 300, axis: 'y' }).value;
    expect(s.e0).toBe(20);
  });

  test('the value without the e0 floor is used for the biaxial check', () => {
    expectRel(designMomentValue({ braced: true, slender: false, M01: 8e6, M02: 8e6, M2: 0, NEd: 2000e3, depth: 300, floor: false }), 8e6);
  });
});
