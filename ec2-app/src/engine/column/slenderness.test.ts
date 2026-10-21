import { expectRel } from '../../test/expectRel';
import { effectiveLength, imperfection, phiEffective, rmOf, slendernessLimit, slendernessRatio } from './slenderness';

describe('effective length (5.15, 5.16, Figure 5.7)', () => {
  test('braced, k1 = k2 = 0.6: l0 = 0.5 l (1 + 0.6/1.05)', () => {
    const r = effectiveLength({ l: 3500, r: { mode: 'k', braced: true, k1: 0.6, k2: 0.6 }, axis: 'z' });
    expectRel(r.value.l0, 3500 * 0.5 * (1 + 0.6 / 1.05));
    expect(r.value.braced).toBe(true);
    expect(r.steps.slice(-1)[0].refs[0]).toMatchObject({ clause: '5.8.3.2(3)', expression: '5.15' });
  });

  test('unbraced, k1 = k2 = 1: the larger of √6 and 2.25 times l', () => {
    const r = effectiveLength({ l: 4000, r: { mode: 'k', braced: false, k1: 1, k2: 1 }, axis: 'y' });
    expectRel(r.value.l0, 4000 * Math.sqrt(6));
    const s = r.steps.slice(-1)[0];
    expect(s.parts!.map((p: { result?: { symbol: string } }) => p.result!.symbol)).toEqual(['l_{0,1}', 'l_{0,2}']);
    expect(s.latexSubstituted).toMatch(/^l_\{0,y\} = \\max\(\d+;\\ \d+\)$/);
  });

  test('k below 0.1 is raised to 0.1 (5.8.3.2(3) note)', () => {
    const r = effectiveLength({ l: 3000, r: { mode: 'k', braced: true, k1: 0.05, k2: 0.5 }, axis: 'z' });
    expectRel(r.value.l0, 3000 * 0.5 * Math.sqrt((1 + 0.1 / 0.55) * (1 + 0.5 / 0.95)));
    expect(r.steps.slice(-1)[0].parts![0].result).toMatchObject({ symbol: 'k_1', value: 0.1 });
  });

  test('Figure 5.7 cases', () => {
    const l0 = (c: 'a' | 'b' | 'c' | 'd' | 'e') => effectiveLength({ l: 3000, r: { mode: 'figure', case: c }, axis: 'z' }).value;
    expect(l0('a')).toEqual({ l0: 3000, braced: true });
    expect(l0('b')).toEqual({ l0: 6000, braced: false });
    expectRel(l0('c').l0, 2100);
    expect(l0('d')).toEqual({ l0: 1500, braced: true });
    expect(l0('e')).toEqual({ l0: 3000, braced: false });
  });
});

describe('slenderness ratio (5.14)', () => {
  test('i = h/√12 and λ = l0/i', () => {
    const r = slendernessRatio({ l0: 2750, depth: 400, axis: 'z' });
    expectRel(r.value.i, 400 / Math.sqrt(12));
    expectRel(r.value.lambda, 2750 / (400 / Math.sqrt(12)));
    expect(r.steps.map((s) => s.result!.symbol)).toEqual(['i_z', '\\lambda_z']);
  });
});

describe('geometric imperfection (5.1, 5.2)', () => {
  test('a 3.5 m column: α_h = 2/√3.5 > 1, so α_h = 1 and e_i = l0/400', () => {
    const r = imperfection({ l: 3500, l0: 2750, theta0: 1 / 200, axis: 'z' });
    expect(r.value.alphaH).toBe(1);
    expectRel(r.value.thetaI, 1 / 200);
    expectRel(r.value.ei, 2750 / 400);
    const ah = r.steps.find((s) => s.id === 'alpha-h')!;
    expect(ah.latexSubstituted).toBe('\\alpha_h = 2/\\sqrt{3.5} = 1.069 > 1');
  });

  test('a 6 m column: α_h = 2/√6 = 0.8165', () => {
    const r = imperfection({ l: 6000, l0: 6000, theta0: 1 / 200, axis: 'y' });
    expectRel(r.value.alphaH, 2 / Math.sqrt(6));
    expectRel(r.value.ei, (2 / Math.sqrt(6) / 200) * 3000);
  });

  test('a 12 m column: α_h is held at 2/3', () => {
    expectRel(imperfection({ l: 12000, l0: 12000, theta0: 1 / 200, axis: 'z' }).value.alphaH, 2 / 3);
  });
});

describe('effective creep ratio (5.19, 5.8.4(4))', () => {
  test('φ_ef = φ(∞,t0)·M0Eqp/M0Ed', () => {
    const r = phiEffective({ phi: 2.1, qpRatio: 0.7, lambda: 60, M0Ed: 30e6, NEd: 1600e3, depth: 400 });
    expectRel(r.value, 1.47);
  });

  test('creep may be ignored when φ ≤ 2, λ ≤ 75 and M0Ed/NEd ≥ h', () => {
    const r = phiEffective({ phi: 1.9, qpRatio: 0.7, lambda: 60, M0Ed: 300e6, NEd: 600e3, depth: 400 });
    expect(r.value).toBe(0);
    expect(r.steps.slice(-1)[0].status).toBe('info');
  });
});

describe('slenderness limit (5.13N)', () => {
  test('A, B and C from φ_ef, ω and r_m', () => {
    const r = slendernessLimit({ phiEf: 1, omega: 0.2, n: 0.5, rm: -1, braced: true, axis: 'z' });
    expectRel(r.value.A, 1 / 1.2);
    expectRel(r.value.B, Math.sqrt(1.4));
    expectRel(r.value.C, 2.7);
    expectRel(r.value.lambdaLim, (20 * (1 / 1.2) * Math.sqrt(1.4) * 2.7) / Math.sqrt(0.5));
  });

  test('an unbraced direction uses C = 0.7', () => {
    expectRel(slendernessLimit({ phiEf: 1, omega: 0.2, n: 0.5, rm: -1, braced: false, axis: 'y' }).value.C, 0.7);
  });

  test('r_m = M01/M02, signed; 1 when the moments are zero', () => {
    expect(rmOf(-30, 60)).toBe(-0.5);
    expect(rmOf(30, 60)).toBe(0.5);
    expect(rmOf(0, 0)).toBe(1);
  });
});

describe('review fixes', () => {
  test('braced, moments mainly from the imperfection: r_m = 1, so C = 0.7 (5.8.3.1(1))', () => {
    const r = slendernessLimit({ phiEf: 1, omega: 0.2, n: 0.5, rm: 0.54, braced: true, axis: 'z', mainlyImperfection: true });
    expectRel(r.value.C, 0.7);
    expect(r.steps[0].parts![2].latexSymbolic).toBe('C = 0.7');
    expect(r.steps[0].note).toContain('mainly from the imperfection');
  });

  test('the l0/400 note only when θ0 = 1/200', () => {
    expect(imperfection({ l: 3500, l0: 2750, theta0: 1 / 200, axis: 'z' }).steps[2].note).toContain('l₀/400');
    expect(imperfection({ l: 3500, l0: 2750, theta0: 1 / 300, axis: 'z' }).steps[2].note).toBeUndefined();
  });
});
