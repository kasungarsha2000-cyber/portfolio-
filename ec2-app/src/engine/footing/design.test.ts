import { customFrom } from '../ndp/custom';
import { SRI_LANKA } from '../ndp/sriLanka';
import { expectRel } from '../../test/expectRel';
import { footingActions } from './bearing';
import { designFooting, footingBarMark } from './design';
import { FOOTING_EXAMPLES } from './examples';
import type { FootingInput, FootingResult } from './types';

const ex = FOOTING_EXAMPLES;
const ids = (r: FootingResult) => r.groups.map((g) => g.id);
const check = (r: FootingResult, id: string) => r.checks.find((c) => c.id === id);
const noNaN = (r: FootingResult) => {
  for (const g of r.groups) for (const s of g.steps)
    for (const w of [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])])
      for (const t of [w.latexSymbolic, w.latexSubstituted, w.result && String(w.result.value)])
        if (t) expect(t, `${g.id}/${s.id}`).not.toMatch(/NaN|Infinity/);
  for (const c of r.checks) expect(Number.isFinite(c.utilisation), c.id).toBe(true);
};

describe('the examples', () => {
  test.each(Object.entries(ex))('%s passes every check', (_name, input) => {
    const r = designFooting(input);
    expect(r.kind).toBe('footing');
    expect(r.message).toBeUndefined();
    expect(r.checks.filter((c) => c.status !== 'pass').map((c) => c.id)).toEqual([]);
    expect(r.status).toBe('pass');
    noNaN(r);
  });

  test('a pad: groups in order, both directions, punching; checks named', () => {
    const r = designFooting(ex.pad);
    expect(ids(r)).toEqual(['materials', 'cover', 'actions', 'bearing', 'bending-x', 'bending-y', 'shear', 'punching', 'detailing']);
    expect(r.checks.map((c) => c.id)).toEqual(['bearing', 'bending-x', 'bending-y', 'shear-x', 'shear-y', 'punching-face', 'punching', 'anchorage-x', 'anchorage-y', 'as-min']);
    expect(r.punching!.a).toBeGreaterThan(0);
    expect(r.punching!.u).toBeGreaterThan(1600);
  });

  test('a strip: one bending direction, distribution bars, no punching', () => {
    const r = designFooting(ex.strip);
    expect(ids(r)).toEqual(['materials', 'cover', 'actions', 'bearing', 'bending', 'shear', 'detailing']);
    expect(r.checks.map((c) => c.id)).toEqual(['bearing', 'bending', 'shear', 'anchorage', 'as-min']);
    expect(r.punching).toBeNull();
    const det = r.groups.find((g) => g.id === 'detailing')!;
    expect(det.steps.map((s) => s.id)).toContain('bars-dist');
    expect(r.layout.y.AsProv).toBeGreaterThanOrEqual(0.2 * r.layout.x.AsProv - 1e-6);
  });

  test('actions, pressure and layout carry the numbers the drawings need', () => {
    const r = designFooting(ex.padMoment);
    const a = footingActions(ex.padMoment, SRI_LANKA).value;
    expectRel(r.actions.NEd, a.NEd / 1e3);
    expectRel(r.actions.Mx, a.Mx / 1e6);
    expectRel(r.actions.Ntot, a.Ntot / 1e3);
    expectRel(r.pressure.ex, a.Mx / a.Ntot);
    expect(r.pressure.sigmaMax).toBeGreaterThan(r.pressure.sigmaMin);
    const L = r.layout;
    expect([L.kind, L.L, L.B, L.h, L.cx, L.cy]).toEqual(['pad', 2800, 2000, 550, 400, 300]);
    expect(L.cnom).toBeGreaterThanOrEqual(40);
    expectRel(L.x.d, 550 - L.cnom - L.x.dia / 2);
    expectRel(L.y.d, 550 - L.cnom - L.x.dia - L.y.dia / 2);
    expect(L.x.n).toBeGreaterThan(1);
    expect(footingBarMark(L)).toMatch(/^\d+H\d+ @ \d+ along L, \d+H\d+ @ \d+ along B$/);
  });

  test('automatic bars are anchored straight within x = h/2', () => {
    const r = designFooting(ex.pad);
    expect(check(r, 'anchorage-x')!.status).toBe('pass');
    expect(check(r, 'anchorage-y')!.status).toBe('pass');
  });
});

describe('failures come back as results, never throws', () => {
  test('a thin pad fails punching at the governing perimeter', () => {
    const r = designFooting({ ...ex.pad, h: 300 });
    expect(r.status).toBe('fail');
    expect(check(r, 'punching')!.status).toBe('fail');
    expect(r.punching!.a).toBeGreaterThan(0);
    noNaN(r);
  });

  test('bearing fails when σ_max > σ_Rd', () => {
    const r = designFooting({ ...ex.pad, sigmaRd: 150 });
    expect(check(r, 'bearing')!.status).toBe('fail');
    expect(r.status).toBe('fail');
    expect(r.message).toBeTruthy();
  });

  test('a load outside the middle third is refused', () => {
    const r = designFooting({ ...ex.padMoment, loads: { ...ex.padMoment.loads, moments: { gx: 900, qx: 300, gy: 0, qy: 0 } } });
    expect(r.status).toBe('fail');
    expect(r.message).toBe('Part of the base would lift off the ground (the load is outside the middle third): make the base larger.');
    expect(r.groups).toEqual([]);
  });

  test('invalid input is refused with its message', () => {
    const r = designFooting({ ...ex.pad, column: { cx: 2400, cy: 400 } });
    expect(r.status).toBe('fail');
    expect(r.message).toBe('The column must be smaller than the base in both directions.');
    const junk = designFooting({ member: 'footing' } as unknown as FootingInput);
    expect(junk.status).toBe('fail');
  });

  test('cast against soil: c_nom = 75 mm sets the effective depths', () => {
    const r = designFooting({ ...ex.pad, cast: 'soil' });
    expect(r.layout.cnom).toBe(75);
    expectRel(r.layout.x.d, 500 - 75 - r.layout.x.dia / 2);
  });

  test('manual bars too large to anchor straight fail the anchorage check', () => {
    const r = designFooting({ ...ex.pad, bars: { mode: 'manual', diaX: 25, sX: 200, diaY: 25, sY: 200 } });
    expect(r.layout.x.dia).toBe(25);
    expect(r.layout.x.spacing).toBe(200);
    expect(check(r, 'anchorage-x')!.status).toBe('fail');
    expect(r.status).toBe('fail');
    noNaN(r);
  });

  test('a moment the base cannot carry fails bending with finite numbers', () => {
    const r = designFooting({ ...ex.strip, h: 200, sigmaRd: 2000, B: 3000, loads: { ...ex.strip.loads, Gk: 900, Qk: 400 } });
    expect(r.status).toBe('fail');
    expect(check(r, 'bending')!.status).toBe('fail');
    noNaN(r);
  });

  test('another National Annex lists its values first, footing values included', () => {
    const r = designFooting({ ...ex.pad, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') });
    expect(r.groups[0].id).toBe('na-values');
    expect(r.groups[0].steps.map((s) => s.id)).toContain('na-footings');
    expect(r.status).toBe('pass');
  });
});
