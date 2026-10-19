// VE: EN1991-T6.2, EN1991-6.3.1.2(8), EN1991-T6.10, EN1991-TA.1, EN1990-6.10, EN1990-6.10a, EN1990-6.10b, EN1990-6.14b..6.16b
import { getProfile } from '../ndp';
import { imposedLoad, PARTITION_ALLOWANCES, selfWeight } from './imposed';
import { slsLoads, ulsCases, type UlsCase } from './combinations';
import type { Calc } from '../report/types';

const rec = getProfile('recommended');
const g = 5.875; // 25 × 0.175 + 1.5
const q = 2.0;
const byId = (cs: Calc<UlsCase[]>) => Object.fromEntries(cs.value.map((c) => [c.id, c.wd]));

describe('ulsCases', () => {
  test('no wind (null) gives only the imposed-leading 6.10 case', () => {
    expect(byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: null, expression: '6.10' }, rec))).toEqual({ 'Q-lead': expect.closeTo(10.93125, 9) });
  });
  test('wind = 0 is treated as no wind', () => {
    expect(byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: 0, expression: '6.10' }, rec))).toEqual({ 'Q-lead': expect.closeTo(10.93125, 9) });
  });
  test('6.10a and 6.10b', () => {
    const ab = byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: null, expression: '6.10ab' }, rec));
    expect(Object.keys(ab).sort()).toEqual(['6.10a', '6.10b-Q']);
    expect(ab['6.10a']).toBeCloseTo(10.03125, 9);
    expect(ab['6.10b-Q']).toBeCloseTo(9.7415625, 9);
  });
  test('downward wind adds a wind-leading case', () => {
    const w = byId(ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: 0.5, expression: '6.10' }, rec));
    expect(w['Q-lead']).toBeCloseTo(11.38125, 9);
    expect(w['W-lead']).toBeCloseTo(10.78125, 9);
  });
  test('uplift uses gamma_G,inf with imposed load favourable', () => {
    const cases = ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: -1.2, expression: '6.10' }, rec).value;
    const up = cases.find((c) => c.id === 'W-uplift')!;
    expect(up.wd).toBeCloseTo(4.075, 9);
    expect(up.gammaG).toBe(1.0);
    expect(up.gd).toBeCloseTo(5.875, 12);
    expect(up.qd).toBeCloseTo(-1.8, 12);
  });
  test('gd and qd add up to wd', () => {
    for (const c of ulsCases({ gk: g, qk: q, psiGroup: 'A', wk: 0.5, expression: '6.10ab' }, rec).value)
      expect(c.gd + c.qd).toBeCloseTo(c.wd, 12);
  });
  test('no NaN anywhere and no wind combination when wind is absent', () => {
    for (const wk of [null, 0]) {
      const r = ulsCases({ gk: g, qk: q, psiGroup: 'A', wk, expression: '6.10' }, rec);
      expect(JSON.stringify(r)).not.toMatch(/NaN|Infinity/);
      expect(JSON.stringify(r.value)).not.toMatch(/[Ww]ind|W-/);
      expect(r.steps.filter((s) => s.id.startsWith('uls-') && s.id !== 'uls-intro').map((s) => s.id)).toEqual(['uls-Q-lead']);
    }
  });
});

describe('slsLoads', () => {
  test('characteristic, frequent and quasi-permanent without wind', () => {
    const s = slsLoads({ gk: g, qk: q, psiGroup: 'A', wk: null }, rec).value;
    expect(s.characteristic).toBeCloseTo(7.875, 12);
    expect(s.frequent).toBeCloseTo(6.875, 12);
    expect(s.quasiPermanent).toBeCloseTo(6.475, 12);
  });
});

describe('imposed loads and self-weight', () => {
  test('Table 6.2 recommended values', () => {
    expect(imposedLoad('B').value).toEqual({ qk: 3.0, Qk: 4.5, psiGroup: 'B' });
    expect(imposedLoad('C3').value).toEqual({ qk: 5.0, Qk: 4.0, psiGroup: 'C' });
    expect(imposedLoad('H').value).toEqual({ qk: 0.4, Qk: 1.0, psiGroup: 'H' });
  });
  test('partition allowances (6.3.1.2(8))', () => {
    expect(PARTITION_ALLOWANCES).toEqual([0, 0.5, 0.8, 1.2]);
  });
  test('self-weight at 25 kN/m3', () => {
    expect(selfWeight(175).value).toBeCloseTo(4.375, 12);
  });
});
