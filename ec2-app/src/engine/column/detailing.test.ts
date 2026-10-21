import { RECOMMENDED } from '../ndp/recommended';
import { SRI_LANKA } from '../ndp/sriLanka';
import { expectRel } from '../../test/expectRel';
import { clearGaps, columnSteelLimits, linkDiameter, linkLevels, linkSpacing, restrainBars, tiesFor } from './detailing';

describe('links (9.5.3)', () => {
  test('diameter: the smallest of 8, 10, 12 mm that is at least max(6, φ_max/4)', () => {
    expect([12, 25, 32, 40].map(linkDiameter)).toEqual([8, 8, 8, 10]);
  });

  test('spacing: the least of 20 φ_min, the smaller side and 400 mm, reduced by 0.6 near beams and slabs', () => {
    const r = linkSpacing({ phiMin: 16, b: 300, h: 400, phiMax: 16 }).value;
    expect(r.sclTmax).toBe(300);
    expect(r.spacing).toBe(300);
    expect(r.spacingEnd).toBe(175);
    expect(r.endZone).toBe(400);
    const s = linkSpacing({ phiMin: 12, b: 400, h: 400, phiMax: 12 }).value;
    expect([s.sclTmax, s.spacing, s.spacingEnd]).toEqual([240, 225, 125]);
  });
});

describe('bars held by links or ties (9.5.3(6))', () => {
  test('corner bars are always held; no bar more than 150 mm from a held one', () => {
    expect(restrainBars([0, 100, 200, 300])).toEqual([true, false, false, true]);
    expect(restrainBars([0, 160, 320])).toEqual([true, true, true]);
    expect(restrainBars([0, 125, 250, 375, 500])).toEqual([true, false, true, false, true]);
  });

  test('a cross-tie serves the two facing bars, so each held middle bar on a face pair is one tie', () => {
    const t = tiesFor({ b: 300, h: 600, cover: 50, nb: 2, nh: 4 });
    expect(t.ties).toBe(2);
    expect(t.restrained.filter((r) => !r).length).toBe(0);
  });
});

describe('steel limits (9.5.2)', () => {
  test('Sri Lanka: A_s,min = max(0.10 N_Ed/f_yd; 0.004 A_c), A_s,max = 0.06 A_c, 0.10 A_c at laps', () => {
    const r = columnSteelLimits({ NEd: 1600e3, fyd: 434.78, Ac: 120000, p: SRI_LANKA }).value;
    expectRel(r.AsMin, Math.max(0.1 * 1600e3 / 434.78, 480));
    expectRel(r.AsMax, 7200);
    expectRel(r.AsMaxLap, 12000);
  });

  test('recommended: 0.002 A_c, 0.04 A_c and 0.08 A_c', () => {
    const r = columnSteelLimits({ NEd: 500e3, fyd: 434.78, Ac: 120000, p: RECOMMENDED }).value;
    expectRel(r.AsMin, 240);
    expectRel(r.AsMax, 4800);
    expectRel(r.AsMaxLap, 9600);
  });
});

describe('clear spacing of the bars (8.2)', () => {
  test('gaps between bars along each face', () => {
    const g = clearGaps({ b: 300, h: 400, side: 33, dia: 20, nb: 3, nh: 3 });
    expectRel(g.gapB, (300 - 66 - 20) / 2 - 20);
    expectRel(g.gapH, (400 - 66 - 20) / 2 - 20);
  });
});

describe('link levels up the column', () => {
  test('closer links over the bottom zone (end zone or lap) and the top end zone, never further apart than s', () => {
    const lv = linkLevels({ l: 3500, spacing: 225, spacingEnd: 125, endZone: 400, bottomZone: 643 });
    expect(lv[0]).toBe(50);
    expect(lv[lv.length - 1]).toBeLessThanOrEqual(3450);
    expect(lv[lv.length - 1]).toBeGreaterThan(3500 - 125);
    const gaps = lv.slice(1).map((z, k) => z - lv[k]);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(225);
    expect(gaps.filter((_g, k) => lv[k] < 600).every((g) => g <= 125)).toBe(true);
    expect(gaps.filter((_g, k) => lv[k + 1] > 3100).every((g) => g <= 125)).toBe(true);
  });
});
