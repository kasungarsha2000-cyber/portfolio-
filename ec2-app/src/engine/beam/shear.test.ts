import { barArea } from '../design/bars';
import { getProfile } from '../ndp';
import { customFrom, customProfile, validateCustom } from '../ndp/custom';
import { SRI_LANKA } from '../ndp/sriLanka';
import { designLinks, legPositions } from './shear';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');
const fywd = 500 / 1.15;
const base = { bw: 300, d: 450, fck: 30, fcd: 17, fyk: 500, gammaS: 1.15, gammaC: 1.5, AsL: 942, cnom: 30, bars: { perLayer: 3, dia: 20 } };

const finite = (steps: { result?: { value: number } }[]) => steps.every((s) => !s.result || Number.isFinite(s.result.value));

describe('beam NDPs for shear and detailing', () => {
  test('Sri Lanka: β1 = 0.3, β2 = 0.3 and its own link-leg rule; recommended 0.15, 0.25, 9.8N', () => {
    expect(sl).toMatchObject({ beta1: 0.3, beta2: 0.3, linkLegRule: 'sri-lanka', cotThetaRange: [1, 2.5] });
    expect(rec).toMatchObject({ beta1: 0.15, beta2: 0.25, linkLegRule: 'ec2', cotThetaRange: [1, 2.5] });
    expect(sl.nu(30)).toBeCloseTo(0.528, 12);
    expect(rec.rhoWMin(30, 500)).toBeCloseTo((0.08 * Math.sqrt(30)) / 500, 12);
    expect(sl.sources.beta1).toMatchObject({ doc: 'NA-SL-EN1992-1-1', verified: true });
    expect(rec.sources.linkLegRule).toMatchObject({ doc: 'EN1992-1-1', clause: '9.2.2(8)' });
  });

  test('an Other National Annex can set β1 and β2', () => {
    const c = { ...customFrom(SRI_LANKA, 'Mine'), beta1: 0.25, beta2: 0.35 };
    expect(customFrom(SRI_LANKA, '')).toMatchObject({ beta1: 0.3, beta2: 0.3 });
    expect(customProfile(c)).toMatchObject({ beta1: 0.25, beta2: 0.35 });
    expect(() => validateCustom({ ...c, beta1: 0.9 })).toThrow('Other National Annex: β₁ must be between 0 and 0.5.');
    expect(() => validateCustom({ ...c, beta2: -0.1 })).toThrow('Other National Annex: β₂ must be between 0 and 0.5.');
  });
});

describe('designLinks', () => {
  test('150 kN on a 300 × 450 web needs links; cot θ = 2.5; H8 2 legs at 275', () => {
    const r = designLinks({ ...base, VEd: 150e3, VEdFace: 170e3 }, sl);
    const v = r.value;
    expect(v.needs).toBe(true);
    expect(v.cotTheta).toBe(2.5);
    expect(v.AswsReq).toBeCloseTo(150e3 / (0.9 * 450 * fywd * 2.5), 9);
    expect(v.AswsMin).toBeCloseTo(((0.08 * Math.sqrt(30)) / 500) * 300, 9);
    expect(v.slMax).toBeCloseTo(337.5, 9);
    expect(v.stMax).toBe(400);
    expect(v.link).toEqual({ dia: 8, legs: 2, spacing: 275 });
    expect(v.VRds).toBeCloseTo(((2 * barArea(8)) / 275) * 405 * fywd * 2.5, 6);
    expect(v.ok).toBe(true);
    const links = r.steps.find((s) => s.id === 'links')!;
    expect(links.result!.symbol).toBe('\\text{H8 @ 275, 2 legs}');
    expect(finite(r.steps)).toBe(true);
  });

  test('V_Rd,max with cot θ = 2.5 too small: θ from V_Ed = V_Rd,max, 1 ≤ cot θ < 2.5', () => {
    const r = designLinks({ ...base, bw: 200, d: 400, AsL: 1500, VEd: 260e3, VEdFace: 290e3 }, sl);
    const z = 360;
    const s2t = (2 * 290e3) / (200 * z * 0.528 * 17);
    const cot = 1 / Math.tan(Math.asin(s2t) / 2);
    expect(r.value.cotTheta).toBeCloseTo(cot, 9);
    expect(r.value.cotTheta).toBeGreaterThan(1);
    expect(r.value.cotTheta).toBeLessThan(2.5);
    expect(r.steps.find((s) => s.id === 'theta')!.compare!.latexSubstituted).toMatch(/^1 \\le [\d.]+ \\le 2\.5$/);
    expect(r.value.ok).toBe(true);
  });

  test('a web too thin for the shear: a failing step naming V_Ed and V_Rd,max (cot θ = 1), no NaN', () => {
    const r = designLinks({ ...base, bw: 200, d: 350, VEd: 850e3, VEdFace: 900e3 }, sl);
    expect(r.value.ok).toBe(false);
    expect(r.value.reason).toMatch(/cot θ/);
    const s = r.steps.find((x) => x.id === 'VRdmax-1')!;
    expect(s.status).toBe('fail');
    expect(s.result!.value).toBeCloseTo((200 * 315 * 0.528 * 17) / 2 / 1000, 6);
    expect(s.compare!.latexSymbolic).toBe('V_{Ed} > V_{Rd,max}');
    expect(s.compare!.latexSubstituted).toContain('900.00 >');
    expect(finite(r.steps)).toBe(true);
    expect(Number.isFinite(r.value.cotTheta)).toBe(true);
  });

  test('below V_Rd,c: minimum links only', () => {
    const r = designLinks({ ...base, VEd: 50e3, VEdFace: 60e3 }, sl);
    expect(r.value.needs).toBe(false);
    expect(r.value.AswsReq).toBe(0);
    // H8, 2 legs: 100.5/0.2629 = 382 → s_l,max 337.5 → 325
    expect(r.value.link).toEqual({ dia: 8, legs: 2, spacing: 325 });
    expect(r.steps.map((s) => s.id)).not.toContain('VRds');
    expect(r.value.ok).toBe(true);
  });

  test('web crushing at the face (6.5)', () => {
    const r = designLinks({ ...base, VEd: 150e3, VEdFace: 170e3 }, sl);
    const s = r.steps.find((x) => x.id === 'web-crushing')!;
    expect(s.parts![0].result!.value).toBeCloseTo((0.5 * 300 * 450 * 0.528 * 17) / 1000, 6);
    expect(s.compare!.latexSubstituted).toBe('170.00 \\le 605.88\\ \\text{kN}');
    expect(s.status).toBe('pass');
  });

  test('legs: 9.8N allows 2 legs on a 450 web; the Sri Lanka rule needs 4 when a bar is over 150 mm from a leg', () => {
    const wide = { ...base, bw: 450, d: 600, bars: { perLayer: 3, dia: 20 }, VEd: 200e3, VEdFace: 220e3 };
    expect(designLinks(wide, rec).value.link.legs).toBe(2);
    const r = designLinks(wide, sl);
    expect(r.value.link.legs).toBe(4);
    expect(r.steps.find((s) => s.id === 'st-max')!.note).toMatch(/150 mm/);
  });

  test('the Sri Lanka 150 mm rule is checked against the tension bars of both faces', () => {
    // two top bars at the corners pass with 2 legs; three bottom bars put one 177 mm from a leg
    const r = designLinks({ ...base, bw: 450, d: 600, bars: [{ perLayer: 2, dia: 20 }, { perLayer: 3, dia: 20 }], VEd: 200e3, VEdFace: 220e3 }, sl);
    expect(r.value.link.legs).toBe(4);
  });

  test('a largest spacing (15φ of compression bars) is part of the link design, so the working shows it', () => {
    const r = designLinks({ ...base, VEd: 50e3, VEdFace: 60e3, maxSpacing: { s: 180, why: '15φ of the H12 compression bars' } }, sl);
    expect(r.value.link.spacing).toBe(175);
    expect(r.steps.find((s) => s.id === 'links')!.result!.symbol).toBe('\\text{H8 @ 175, 2 legs}');
    expect(r.steps.find((s) => s.id === 'links')!.note).toContain('15φ of the H12 compression bars');
  });

  test('leg positions are evenly spaced between the outer legs', () => {
    // outer leg centres at c_nom + φ_w/2 = 34 from each face of a 450 web
    expect(legPositions(450, 30, 8, 2)).toEqual([34, 416]);
    const p4 = legPositions(450, 30, 8, 4);
    expect(p4[1] - p4[0]).toBeCloseTo((416 - 34) / 3, 9);
  });

  test('manual links are checked, not chosen', () => {
    const r = designLinks({ ...base, VEd: 150e3, VEdFace: 170e3, manual: { dia: 8, legs: 2, spacing: 350 } }, sl);
    expect(r.value.link).toEqual({ dia: 8, legs: 2, spacing: 350 });
    expect(r.value.ok).toBe(false);
    expect(r.steps.find((s) => s.id === 'links')!.status).toBe('fail');
  });
});
