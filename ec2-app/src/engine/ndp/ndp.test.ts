import { getProfile, ndpBadge, listProfiles, ProfileUnavailableError } from './index';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');

describe('NA profiles', () => {
  test('alpha_cc differs (3.1.6(1)P)', () => {
    expect(sl.alphaCC).toBe(0.85);
    expect(rec.alphaCC).toBe(1.0);
  });

  test('f_yk cap and crack width limits', () => {
    expect(sl.fykMax).toBe(500);
    expect(rec.fykMax).toBe(600);
    expect(sl.wmax('XC1')).toBe(0.3);
    expect(rec.wmax('XC1')).toBe(0.4);
    expect(rec.wmax('XC3')).toBe(0.3);
  });

  test('redistribution k2 (5.5(4))', () => {
    expect(rec.redistribution.k2(0.0035)).toBeCloseTo(1.25, 10);
    expect(sl.redistribution.k2(0.0035)).toBeCloseTo(1.0, 10);
    expect(rec.redistribution.k1).toBe(0.44);
    expect(sl.redistribution.k1).toBe(0.4);
  });

  test('slab spacing and deflection cap', () => {
    expect(sl.smax.secondaryGeneral).toEqual([3.5, 300]);
    expect(rec.smax.secondaryGeneral).toEqual([3.5, 450]);
    expect(sl.smax.secondaryPeak).toEqual([3, 350]);
    expect(sl.asProvRatioCap).toBe(1.5);
    expect(rec.asProvRatioCap).toBeNull();
  });

  test('EN 1990 values are the recommended ones for every profile', () => {
    for (const p of [sl, rec]) {
      expect([p.gammaGsup, p.gammaGinf, p.gammaQ, p.xi]).toEqual([1.35, 1.0, 1.5, 0.85]);
      expect(p.psi.wind).toEqual({ psi0: 0.6, psi1: 0.2, psi2: 0 });
      expect(p.psi.A).toEqual({ psi0: 0.7, psi1: 0.5, psi2: 0.3 });
    }
    expect(sl.en1990Label).toBe('EN 1990 recommended values (no Sri Lanka NA to EN 1990)');
  });

  test('shear constants (6.2.2(1))', () => {
    expect(sl.CRdc(1.5)).toBeCloseTo(0.12, 12);
    expect(sl.vmin(2.0, 30)).toBeCloseTo(0.035 * 2 ** 1.5 * Math.sqrt(30), 12);
    expect(sl.k1Shear).toBe(0.15);
  });

  test('span/depth table', () => {
    expect(sl.spanDepth['end-span']).toEqual({ K: 1.3, high: 18, light: 26 });
    expect(rec.spanDepth.cantilever).toEqual({ K: 0.4, high: 6, light: 8 });
  });

  test('India uses the recommended values with its own label', () => {
    const india = getProfile('india');
    expect(india.label).toBe('India — Recommended values (no National Annex)');
    expect(india.alphaCC).toBe(1.0);
    expect(india.id).toBe('india');
  });

  test('UK is listed but not available', () => {
    expect(() => getProfile('uk')).toThrow(ProfileUnavailableError);
    expect(listProfiles().find((p) => p.id === 'uk')).toEqual({
      id: 'uk',
      label: 'United Kingdom — awaiting National Annex',
      available: false,
    });
  });

  test('every NDP field has a source reference', () => {
    for (const p of [sl, rec])
      for (const k of ['alphaCC', 'gammaC', 'fykMax', 'wmax', 'spanDepth', 'smax', 'redistribution', 'CRdc', 'asProvRatioCap', 'loadArrangement'])
        expect(p.sources[k], `${p.id}.${k}`).toBeDefined();
    expect(sl.sources.alphaCC.doc).toBe('NA-SL-EN1992-1-1');
    expect(rec.sources.alphaCC.doc).toBe('EN1992-1-1');
  });

  test('every NDP source carries a verified flag (spec §6), and the badge passes it on', () => {
    for (const prof of [getProfile('sri-lanka'), getProfile('recommended'), getProfile('india')])
      for (const [key, src] of Object.entries(prof.sources)) expect(src.verified, `${prof.id}.${key}`).toBe(true);
    expect(ndpBadge(getProfile('sri-lanka'), 'alphaCC', '\\alpha_{cc}', '0.85').verified).toBe(true);
  });
});
