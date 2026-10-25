import { InputError } from '../errors';
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../slab/examples';
import { designOneWaySlab } from '../slab/oneWay';
import { designTwoWaySlab } from '../slab/twoWay';
import { customFrom, customProfile, validateCustom } from './custom';
import { listProfiles, ndpBadge, resolveProfile } from './index';
import { RECOMMENDED } from './recommended';
import { SRI_LANKA } from './sriLanka';

const one = EXAMPLES.singleSpan;

describe('a National Annex entered by the student', () => {
  test('starting from the recommended values reproduces them', () => {
    const p = customProfile(customFrom(RECOMMENDED, 'Copy'));
    expect([p.gammaGsup, p.gammaGinf, p.gammaQ, p.xi, p.gammaC, p.gammaS, p.alphaCC, p.alphaCT, p.fykMax]).toEqual([1.35, 1.0, 1.5, 0.85, 1.5, 1.15, 1.0, 1.0, 600]);
    expect(p.psi).toEqual(RECOMMENDED.psi);
    expect(p.CRdc(1.5)).toBeCloseTo(0.12, 12);
    expect(p.vmin(2, 30)).toBeCloseTo(RECOMMENDED.vmin(2, 30), 12);
    expect(p.wmax('XC1')).toBe(0.4);
    expect(p.wmax('XC3')).toBe(0.3);
    expect(p.redistribution.k1).toBe(0.44);
    expect(p.redistribution.k2(0.0035)).toBeCloseTo(1.25, 12);
    expect(p.redistribution.k5).toBe(0.7);
    expect(p.spanDepth['end-span'].K).toBe(1.3);
    expect(p.asProvRatioCap).toBeNull();
    expect(p.smax).toEqual(RECOMMENDED.smax);
    expect(p.clearSpacing).toEqual(RECOMMENDED.clearSpacing);
    expect(p.loadArrangement).toBe('ec2-recommended');
  });

  test('starting from the Sri Lanka NA keeps its decisions', () => {
    const p = customProfile(customFrom(SRI_LANKA, 'Copy'));
    expect([p.alphaCC, p.fykMax, p.asProvRatioCap, p.loadArrangement]).toEqual([0.85, 500, 1.5, 'sri-lanka']);
    expect(p.redistribution.k2(0.0035)).toBeCloseTo(1.0, 12);
    expect(p.wmax('XC1')).toBe(0.3);
    expect(p.smax.mainGeneral).toEqual([3, 300]);
  });

  test('it is labelled with its name, its values are marked unverified, and the badges cite the clause only', () => {
    const p = resolveProfile({ na: 'custom', customNa: customFrom(RECOMMENDED, 'NA to BS EN 1992-1-1') });
    expect(p.id).toBe('custom');
    expect(p.label).toBe('Other National Annex: NA to BS EN 1992-1-1');
    expect(Object.values(p.sources).every((s) => !s.verified)).toBe(true);
    const badge = ndpBadge(p, 'alphaCC', '\\alpha_{cc}', '1.0');
    expect(badge.source).toBe('EN 1992-1-1 §3.1.6(1)P, Eq. (3.15)');
    expect(resolveProfile({ na: 'custom', customNa: customFrom(RECOMMENDED, '  ') }).label).toBe('Other National Annex');
    expect(badge.verified).toBe(false);
    expect(listProfiles().find((x) => x.id === 'custom')).toEqual({ id: 'custom', label: 'Other National Annex (enter the values)', available: true });
  });

  test('values outside a sensible range are refused with the symbol named', () => {
    expect(() => validateCustom({ ...customFrom(RECOMMENDED, 'X'), gammaC: 0.9 })).toThrow(/γ_C.*between 1 and 2/);
    expect(() => validateCustom({ ...customFrom(RECOMMENDED, 'X'), alphaCC: NaN })).toThrow(InputError);
    expect(() => validateCustom({ ...customFrom(RECOMMENDED, 'X'), psi: { ...RECOMMENDED.psi, A: { psi0: 1.2, psi1: 0.5, psi2: 0.3 } } })).toThrow(/ψ₀.*category A/);
    expect(() => validateCustom(customFrom(SRI_LANKA, 'X'))).not.toThrow();
  });

  test('a design with the recommended values entered by hand matches the recommended profile', () => {
    const typed = designOneWaySlab({ ...one, na: 'custom', customNa: customFrom(RECOMMENDED, 'Typed') });
    const rec = designOneWaySlab({ ...one, na: 'recommended' });
    expect(typed.status).toBe('pass');
    expect(typed.sections[0].AsReq).toBeCloseTo(rec.sections[0].AsReq, 9);
    expect(typed.profileLabel).toBe('Other National Annex: Typed');
    expect(typed.docs).not.toContain('NA-SL-EN1992-1-1');
  });

  test('changing a value changes the design', () => {
    const base = customFrom(RECOMMENDED, 'Typed');
    const a = designOneWaySlab({ ...one, na: 'custom', customNa: base });
    const b = designOneWaySlab({ ...one, na: 'custom', customNa: { ...base, alphaCC: 0.85 } });
    expect(b.sections[0].AsReq).toBeGreaterThan(a.sections[0].AsReq);
  });

  test('the calc sheet opens with the values entered, and two-way panels work too', () => {
    const r = designTwoWaySlab({ ...TWO_WAY_EXAMPLE, na: 'custom', customNa: customFrom(SRI_LANKA, 'Mine') });
    expect(r.groups[0].id).toBe('na-values');
    expect(JSON.stringify(r.groups[0])).toContain('\\\\alpha_{cc} = 0.85');
    expect(r.status).toBe('pass');
  });

  test('choosing "other" without values says what to do', () => {
    const r = designOneWaySlab({ ...one, na: 'custom' });
    expect(r.status).toBe('fail');
    expect(r.message).toMatch(/Enter the National Annex values/);
  });
});

describe('the National Annex values group does not displace the other groups', () => {
  test('cover steps stay in the cover group (one-way and two-way)', () => {
    for (const r of [
      designOneWaySlab({ ...EXAMPLES.continuous, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
      designTwoWaySlab({ ...TWO_WAY_EXAMPLE, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
    ]) {
      const ids = (g: string) => r.groups.find((x) => x.id === g)!.steps.map((s) => s.id);
      expect(ids('cover')).toContain('bottom-cnom');
      expect(ids('materials').some((id) => id.includes('cnom'))).toBe(false);
    }
  });
});

describe('column values in a student-entered National Annex', () => {
  test('they start from the chosen profile and reach the engine', () => {
    const c = customFrom(SRI_LANKA, 'Copy');
    expect([c.theta0, c.phiMinColumn, c.asMinColumnFactor, c.asMaxColumn, c.asMaxColumnLap]).toEqual([1 / 200, 12, 0.004, 0.06, 0.1]);
    const p = customProfile({ ...c, asMaxColumn: 0.05 });
    expect(p.asMaxColumn).toBe(0.05);
    expect(p.phiMinColumn).toBe(12);
  });

  test('values out of range are refused, naming the parameter', () => {
    expect(() => validateCustom({ ...customFrom(RECOMMENDED, 'x'), asMaxColumn: 0.2 })).toThrow('Other National Annex: A_s,max (columns) must be between 0.02 and 0.1.');
    expect(() => validateCustom({ ...customFrom(RECOMMENDED, 'x'), phiMinColumn: 4 })).toThrow('Other National Annex: φ_min (columns) must be between 6 and 16.');
  });
});

describe('footing values in a student-entered National Annex', () => {
  test('they start from the chosen profile and are range-checked', () => {
    const c = customFrom(SRI_LANKA, 'Copy');
    expect([c.vRdMaxPunch, c.phiMinFooting, c.coverGround]).toEqual([0.5, 10, { k1: 40, k2: 75 }]);
    expect(customProfile({ ...c, vRdMaxPunch: 0.45 }).vRdMaxPunch).toBe(0.45);
    expect(() => validateCustom({ ...c, vRdMaxPunch: 0.9 })).toThrow('Other National Annex: the v_Rd,max factor (punching) must be between 0.3 and 0.6.');
  });
});
