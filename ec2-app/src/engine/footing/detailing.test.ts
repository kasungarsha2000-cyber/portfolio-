import { barArea } from '../design/bars';
import { RECOMMENDED } from '../ndp/recommended';
import { SRI_LANKA } from '../ndp/sriLanka';
import { expectRel } from '../../test/expectRel';
import { footingActions, netPressure, planOf } from './bearing';
import { anchorage913, distributionSteel, footingCover, footingPhiMin } from './detailing';
import { FOOTING_EXAMPLES } from './examples';

const ex = FOOTING_EXAMPLES;

describe('cover against the ground (4.4.1.3(4))', () => {
  test('on blinding: the larger of the durability c_nom and k1 = 40 mm', () => {
    expect(footingCover({ cv: 35, cast: 'blinding', p: SRI_LANKA }).value).toBe(40);
    expect(footingCover({ cv: 55, cast: 'blinding', p: SRI_LANKA }).value).toBe(55);
  });

  test('cast against soil: k2 = 75 mm governs', () => {
    const r = footingCover({ cv: 35, cast: 'soil', p: RECOMMENDED });
    expect(r.value).toBe(75);
    expect(r.steps[0].latexSubstituted).toContain('75');
    expect(r.steps[0].ndp).toBeDefined();
  });
});

describe('anchorage of the bottom bars (9.8.2.2, Figure 9.13)', () => {
  const a = footingActions(ex.pad, SRI_LANKA).value;
  const plan = planOf(ex.pad);
  const net = netPressure({ NEd: a.NEd, Mx: 0, My: 0, plan });
  const sigma = a.NEd / (2400 * 2400);
  const base = { net, plan, dir: 'x' as const, d: 444, h: 500, cover: 40, As: 15 * barArea(12), dia: 12, fctd: 1.333, fyd: 434.8 };

  test('x = h/2, R within x, z_e to 0.15c inside the face, z_i = 0.9d, F_s = R z_e/z_i (9.13)', () => {
    const r = anchorage913(base).value;
    expect(r.x).toBe(250);
    expectRel(r.R, sigma * 2400 * 250);
    expectRel(r.ze, 1000 + 0.15 * 400 - 125);
    expectRel(r.zi, 0.9 * 444);
    expectRel(r.Fs, (r.R * r.ze) / r.zi);
    expectRel(r.sigmaSd, r.Fs / base.As);
  });

  test('the straight length beyond x, l_b = x − c_nom, against l_bd for σ_sd (good bond)', () => {
    const r = anchorage913(base).value;
    expect(r.lb).toBe(210);
    const fbd = 2.25 * base.fctd;
    expectRel(r.lbd, Math.max((12 / 4) * (r.sigmaSd / fbd), 10 * 12, 100));
    expect(r.ok).toBe(r.lb >= r.lbd);
  });

  test('larger bars need more length and can fail; the step asks to bend them up', () => {
    const r = anchorage913({ ...base, As: 12 * barArea(16), dia: 16 });
    expect(r.value.ok).toBe(false);
    const last = r.steps.slice(-1)[0];
    expect(last.status).toBe('fail');
    expect(last.note).toMatch(/bend/i);
    for (const s of r.steps) expect(s.id).toMatch(/-x$/);
  });

  test('a trapezoidal pressure puts R nearer the heavier edge', () => {
    const pm = footingActions(ex.padMoment, RECOMMENDED).value;
    const p2 = planOf(ex.padMoment);
    const n2 = netPressure({ NEd: pm.NEd, Mx: pm.Mx, My: 0, plan: p2 });
    const r = anchorage913({ ...base, net: n2, plan: p2, h: 550, d: 494 }).value;
    const se = n2(1400, 0);
    const si = n2(1400 - 275, 0);
    expectRel(r.R, 2000 * 275 * (se + si) / 2);
    expectRel(r.ze, 1200 + 0.15 * 400 - (275 * (se + 2 * si)) / (3 * (se + si)));
  });

  test('a short, deep cantilever has no force to anchor at x', () => {
    // cantilever 200 mm: x/2 = 500 lies beyond the line 0.15c = 300 mm inside the face
    const r = anchorage913({ ...base, plan: { ...plan, cx: 2000 }, h: 2000, d: 1940 }).value;
    expect(r.Fs).toBe(0);
    expect(r.ok).toBe(true);
  });
});

describe('bar size and distribution steel', () => {
  test('φ ≥ φ_min: 10 mm for Sri Lanka, 8 mm recommended (9.8.2.1(1))', () => {
    expect(footingPhiMin({ dias: [12, 10], p: SRI_LANKA }).value).toBe(true);
    expect(footingPhiMin({ dias: [8], p: SRI_LANKA }).value).toBe(false);
    expect(footingPhiMin({ dias: [8], p: RECOMMENDED }).value).toBe(true);
  });

  test('a strip carries distribution bars along the wall of at least 20 % of the main steel (9.3.1.1(2))', () => {
    const r = distributionSteel({ AsMain: 1000, h: 400, B: 1200, cnom: 40, inner: 12, p: SRI_LANKA, aggregate: 20 }).value;
    expect(r.AsProv).toBeGreaterThanOrEqual(200);
    expect(r.dia).toBeGreaterThanOrEqual(10);
    expect(r.spacing).toBeLessThanOrEqual(r.smax);
    expectRel(r.AsProv, (barArea(r.dia) * 1000) / r.spacing);
    expect(r.n).toBe(Math.floor((1200 - 80 - r.dia) / r.spacing) + 1);
    expectRel(r.d, 400 - 40 - 12 - r.dia / 2);
    expect(r.ok).toBe(true);
  });

  test('manual distribution bars are checked as entered', () => {
    const r = distributionSteel({ AsMain: 3000, h: 400, B: 1200, cnom: 40, inner: 12, p: SRI_LANKA, aggregate: 20, manual: { dia: 10, spacing: 400 } }).value;
    expect(r.spacing).toBe(400);
    expect(r.ok).toBe(false);
  });
});
