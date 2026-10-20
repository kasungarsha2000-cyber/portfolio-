import { crackedSteelStress } from '../design/cracking';
import { spanDepthCheck } from '../design/deflection';
import { getProfile } from '../ndp';
import { beamCrack, beamSpanDepth } from './sls';

const sl = getProfile('sri-lanka');

describe('beam span/depth (7.4.2)', () => {
  const T = { system: 'end-span' as const, leff: 7300, d: 490, fck: 30, AsReq: 1500, AsProv: 1608, fyk: 500, brittle: false, bw: 300, hf: 150 };

  test('a wide flange (b_eff/b_w > 3) takes 0.8 of the limit, with ρ over b_eff h_f + b_w (d − h_f)', () => {
    const r = beamSpanDepth({ ...T, beff: 2030 }, sl);
    const area = 2030 * 150 + 300 * (490 - 150);
    const plain = spanDepthCheck({ system: 'end-span', leff: 7300, d: 490, fck: 30, rhoReq: 1500 / area, AsReq: 1500, AsProv: 1608, fyk: 500, brittlePartitions: false }, sl).value;
    expect(r.value.allowable).toBeCloseTo(0.8 * plain.allowable, 9);
    const rho = r.steps.find((s) => s.id === 'rho')!;
    expect(rho.result!.value).toBeCloseTo(1500 / area, 12);
    expect(rho.latexSymbolic).toBe('\\rho = \\dfrac{A_{s,req}}{b_{eff} h_f + b_w (d - h_f)}');
    const f = r.steps.find((s) => s.id === 'f-flange')!;
    expect(f.result!.value).toBe(0.8);
  });

  test('b_eff/b_w ≤ 3: no reduction', () => {
    const r = beamSpanDepth({ ...T, beff: 800 }, sl);
    expect(r.steps.find((s) => s.id === 'f-flange')!.result!.value).toBe(1);
  });

  test('a rectangular beam uses b_w d and shows no flange factor', () => {
    const r = beamSpanDepth({ ...T, system: 'simply-supported', beff: 300, hf: 0 }, sl);
    const plain = spanDepthCheck({ system: 'simply-supported', leff: 7300, d: 490, fck: 30, rhoReq: 1500 / (300 * 490), AsReq: 1500, AsProv: 1608, fyk: 500, brittlePartitions: false }, sl).value;
    expect(r.value.allowable).toBeCloseTo(plain.allowable, 9);
    expect(r.steps.map((s) => s.id)).not.toContain('f-flange');
    expect(r.steps.find((s) => s.id === 'rho')!.latexSubstituted).toContain('300 \\times 490');
  });

  test('beam wording: no "slab" in the notes', () => {
    const r = beamSpanDepth({ ...T, beff: 2030, leff: 7300, d: 200, brittle: true }, sl);
    for (const s of r.steps) expect(`${s.title} ${s.note ?? ''}`).not.toMatch(/slab/i);
  });
});

describe('beam cracking (7.3.2, 7.3.3)', () => {
  const rect = { face: 'bottom' as const, bw: 300, h: 500, hf: 0, beff: 300, d: 450, As: 1257, dia: 20, spacing: 102, fctm: 2.9, fyk: 500, Mqp: 100e6, Ecm: 33000, phi: 2, exposure: 'XC1' as const };

  test('rectangular: σ_s from the cracked section by hand', () => {
    const r = beamCrack(rect, sl).value;
    const aE = 200000 / (33000 / 3);
    const rho = 1257 / (300 * 450);
    const x = 450 * aE * rho * (Math.sqrt(1 + 2 / (aE * rho)) - 1);
    expect(r.x).toBeCloseTo(x, 9);
    expect(r.sigmaS).toBeCloseTo(100e6 / (1257 * (450 - x / 3)), 6);
  });

  test('rectangular: k_c = 0.4, A_ct = b h/2, k for h = 500 interpolated', () => {
    const r = beamCrack(rect, sl).value;
    const k = 1 - (0.35 * (500 - 300)) / 500;
    expect(r.kc).toBe(0.4);
    expect(r.AsMin).toBeCloseTo((0.4 * k * 2.9 * 300 * 250) / 500, 9);
  });

  test('a T-beam with the neutral axis in the flange is the rectangle b_eff', () => {
    const t = { ...rect, h: 550, hf: 150, beff: 2030, d: 490, Mqp: 150e6 };
    const r = beamCrack(t, sl).value;
    const ref = crackedSteelStress({ M: 150e6, As: 1257, b: 2030, d: 490, Ecm: 33000, phi: 2 }).value;
    expect(r.x).toBeLessThan(150);
    expect(r.x).toBeCloseTo(ref.x, 9);
    expect(r.sigmaS).toBeCloseTo(ref.sigmaS, 6);
  });

  test('a T-beam with the neutral axis in the web: x from the flange and web first moments', () => {
    const t = { ...rect, bw: 250, h: 700, hf: 100, beff: 600, d: 600, As: 4000, dia: 25, Mqp: 600e6 };
    const r = beamCrack(t, sl).value;
    const aE = 200000 / 11000;
    const x = r.x;
    // first moment about the neutral axis: compression zone = tension steel
    const lhs = 600 * 100 * (x - 50) + (250 * (x - 100) ** 2) / 2;
    expect(x).toBeGreaterThan(100);
    expect(lhs).toBeCloseTo(aE * 4000 * (600 - x), 3);
    const I = (600 * x ** 3) / 3 - ((600 - 250) * (x - 100) ** 3) / 3 + aE * 4000 * (600 - x) ** 2;
    expect(r.sigmaS).toBeCloseTo((aE * 600e6 * (600 - x)) / I, 6);
  });

  test('a flange in tension over a support: k_c from (7.3), not below 0.5', () => {
    const hog = { ...rect, face: 'top' as const, h: 550, hf: 150, beff: 1140, d: 490, Mqp: -120e6 };
    const r = beamCrack(hog, sl).value;
    // gross centroid from the top: flange 1140 × 150 at 75, web 300 × 400 at 350
    const y = (171000 * 75 + 120000 * 350) / 291000;
    expect(r.kc).toBeCloseTo(Math.max(0.5, (0.9 * (y - 75)) / y), 9);
    expect(r.kc).toBeGreaterThanOrEqual(0.5);
    // the compression zone is the web: the cracked section is the rectangle b_w
    const ref = crackedSteelStress({ M: 120e6, As: 1257, b: 300, d: 490, Ecm: 33000, phi: 2 }).value;
    expect(r.sigmaS).toBeCloseTo(ref.sigmaS, 6);
  });

  test('the check passes by bar size or spacing and reports both limits', () => {
    const r = beamCrack(rect, sl);
    expect(r.value.ok).toBe(true);
    expect(r.steps.map((s) => s.id)).toEqual(expect.arrayContaining(['wmax', 'AsMin-crack', 'x-cracked', 'sigmaS', 'maxdia', 'maxspacing', 'crack-check']));
    expect(r.steps.every((s) => !s.result || Number.isFinite(s.result.value))).toBe(true);
  });
});
