import { designFlexure } from '../design/flexure';
import { concrete } from '../materials/concrete';
import { getProfile } from '../ndp';
import { designBeamFlexure } from './flexure';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');
const c = concrete('C30/37').value;
const fcd = 17;
const fyd = 500 / 1.15;
const ES = 200000;
const base = { fcd, fyd, c, delta: 1, d2: 50 };

const finite = (steps: { result?: { value: number } }[]) => steps.every((s) => !s.result || Number.isFinite(s.result.value));

describe('beam bending: rectangular block', () => {
  test('a rectangular beam gives the slab answer for b = 300', () => {
    const r = designBeamFlexure({ ...base, MEd: 200e6, b: 300, bw: 300, hf: 0, d: 450 }, sl).value;
    const s = designFlexure({ MEd: 200e6, b: 300, d: 450, fcd, fyd, c, delta: 1, basis: 'member' }, sl).value;
    expect(r.AsReq).toBeCloseTo(s.AsReq, 9);
    expect(r.x).toBeCloseTo(s.x, 9);
    expect(r).toMatchObject({ doubly: false, blockInWeb: false, As2Req: 0, ok: true });
  });

  test('units are per member', () => {
    const steps = designBeamFlexure({ ...base, MEd: 200e6, b: 300, bw: 300, hf: 0, d: 450 }, sl).steps;
    expect(steps.find((s) => s.id === 'MEd')!.result!.unit).toBe('kNm');
    expect(steps.find((s) => s.id === 'AsReq')!.result!.unit).toBe('mm²');
  });

  test('a T-beam whose block stays in the flange is a rectangle of width b_eff', () => {
    const t = designBeamFlexure({ ...base, MEd: 300e6, b: 1820, bw: 300, hf: 150, d: 500 }, sl);
    const r = designBeamFlexure({ ...base, MEd: 300e6, b: 1820, bw: 1820, hf: 0, d: 500 }, sl).value;
    expect(t.value.blockInWeb).toBe(false);
    expect(t.value.AsReq).toBeCloseTo(r.AsReq, 9);
    // M_f = 1.0 × 17 × 1820 × 150 × (500 − 75)
    const Mf = t.steps.find((s) => s.id === 'Mf')!;
    expect(Mf.result!.value).toBeCloseTo((17 * 1820 * 150 * 425) / 1e6, 6);
    expect(Mf.compare!.latexSubstituted).toContain('\\le');
  });
});

describe('beam bending: block in the web of a T-beam', () => {
  test('A_s from the flange outstand and the web block', () => {
    const r = designBeamFlexure({ ...base, MEd: 700e6, b: 600, bw: 250, hf: 100, d: 600 }, sl);
    const Mfo = 17 * 350 * 100 * (600 - 50);
    const a = 600 - Math.sqrt(600 ** 2 - (2 * (700e6 - Mfo)) / (17 * 250));
    const Fc = 17 * (350 * 100 + 250 * a);
    expect(r.value.blockInWeb).toBe(true);
    expect(r.value.a).toBeCloseTo(a, 9);
    expect(r.value.x).toBeCloseTo(a / 0.8, 9);
    expect(r.value.AsReq).toBeCloseTo(Fc / fyd, 6);
    expect(r.value.z).toBeCloseTo(700e6 / Fc, 6);
    expect(r.value.ok).toBe(true);
    const Mf = r.steps.find((s) => s.id === 'Mf')!;
    expect(Mf.compare!.latexSubstituted).toContain('>');
    expect(r.steps.find((s) => s.id === 'a')!.parts!.map((p) => p.result?.symbol).filter(Boolean)).toEqual(['M_{fo}']);
  });
});

describe('beam bending: doubly reinforced', () => {
  test('rectangular 300 × 450 (d 400, d2 50), 450 kNm, Sri Lanka: compression steel at f_yd', () => {
    const r = designBeamFlexure({ ...base, MEd: 450e6, b: 300, bw: 300, hf: 0, d: 400 }, sl);
    const v = r.value;
    const xlim = 0.6 * 400;
    const alim = 0.8 * xlim;
    const Mlim = 17 * 300 * alim * (400 - alim / 2);
    expect(v.doubly).toBe(true);
    expect(v.x).toBeCloseTo(xlim, 9);
    expect(v.fsc).toBeCloseTo(fyd, 9);
    expect(v.As2Req).toBeCloseTo((450e6 - Mlim) / (fyd * 350), 6);
    expect(v.AsReq).toBeCloseTo((17 * 300 * alim) / fyd + v.As2Req, 6);
    expect(v.ok).toBe(true);
    expect(r.steps.find((s) => s.id === 'xd-limit')!.status).toBe('info');
    expect(r.steps.map((s) => s.id)).toEqual(expect.arrayContaining(['x-lim', 'M-lim', 'fsc', 'As2', 'AsReq', 'steel-strain']));
    expect(finite(r.steps)).toBe(true);
  });

  test('deep compression bars: f_sc from the strain, below f_yd', () => {
    const r = designBeamFlexure({ ...base, MEd: 400e6, b: 300, bw: 300, hf: 0, d: 400, d2: 100 }, rec).value;
    const xlim = ((1 - 0.44) / 1.25) * 400;
    const epsSc = (0.0035 * (xlim - 100)) / xlim;
    expect(r.doubly).toBe(true);
    expect(r.fsc).toBeCloseTo(ES * epsSc, 6);
    expect(r.fsc).toBeLessThan(fyd);
  });

  test('a T-beam with the block in the web can be doubly reinforced', () => {
    const r = designBeamFlexure({ ...base, MEd: 1400e6, b: 600, bw: 250, hf: 100, d: 600 }, sl).value;
    const alim = 0.8 * 0.6 * 600;
    const Fc = 17 * (350 * 100 + 250 * alim);
    expect(r.doubly).toBe(true);
    expect(r.blockInWeb).toBe(true);
    expect(r.AsReq).toBeCloseTo(Fc / fyd + (r.As2Req * r.fsc) / fyd, 6);
  });

  test('compression bars below the neutral axis cannot help: a failing step, no NaN', () => {
    const r = designBeamFlexure({ ...base, MEd: 120e6, b: 150, bw: 150, hf: 0, d: 200, d2: 130 }, rec);
    expect(r.value.ok).toBe(false);
    expect(r.value.reason).toMatch(/increase the beam depth/);
    expect(r.steps.some((s) => s.status === 'fail')).toBe(true);
    expect(finite(r.steps)).toBe(true);
  });

  test('no moment: minimum steel only', () => {
    const r = designBeamFlexure({ ...base, MEd: 0, b: 300, bw: 300, hf: 0, d: 450 }, sl).value;
    expect(r).toMatchObject({ AsReq: 0, As2Req: 0, doubly: false, ok: true });
  });
});
