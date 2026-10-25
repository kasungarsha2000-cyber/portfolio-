import { InputError } from '../errors';
import { RECOMMENDED } from '../ndp/recommended';
import { expectRel } from '../../test/expectRel';
import { bearing, footingActions, netPressure, planOf } from './bearing';
import { FOOTING_EXAMPLES } from './examples';

const ex = FOOTING_EXAMPLES;

describe('plan of the footing', () => {
  test('a pad is L × B under c_x × c_y; a strip is 1 m of its width B under the wall', () => {
    expect(planOf(ex.pad)).toEqual({ Lx: 2400, By: 2400, cx: 400, cy: 400, strip: false });
    expect(planOf(ex.strip)).toEqual({ Lx: 1200, By: 1000, cx: 230, cy: 1000, strip: true });
  });
});

describe('footing actions (EN 1990 6.10; base and soil weights)', () => {
  test('pad: N_Ed from the column, the base 25 kN/m³ and the soil over it, total at ULS', () => {
    const r = footingActions(ex.pad, RECOMMENDED).value;
    expectRel(r.Wbase, 25 * 2.4 * 2.4 * 0.5 * 1e3);
    expectRel(r.Wsoil, 18 * (2.4 * 2.4 - 0.4 * 0.4) * 0.5 * 1e3);
    expectRel(r.NEd, (1.35 * 900 + 1.5 * 400) * 1e3);
    expectRel(r.Ntot, r.NEd + 1.35 * (r.Wbase + r.Wsoil));
    expect(r.combination).toBe('6.10');
  });

  test('moments combine like the loads', () => {
    const r = footingActions(ex.padMoment, RECOMMENDED).value;
    expectRel(r.Mx, (1.35 * 60 + 1.5 * 30) * 1e6);
    expect(r.My).toBe(0);
  });

  test('strip: per metre run', () => {
    const r = footingActions(ex.strip, RECOMMENDED).value;
    expectRel(r.Wbase, 25 * 1.2 * 0.4 * 1e3);
    expectRel(r.Wsoil, 18 * (1.2 - 0.23) * 0.5 * 1e3);
  });
});

describe('ground pressure', () => {
  test('concentric: σ = N_tot/(L B), in kPa', () => {
    const a = footingActions(ex.pad, RECOMMENDED).value;
    const r = bearing({ Ntot: a.Ntot, Mx: 0, My: 0, plan: planOf(ex.pad), sigmaRd: 400 }).value;
    expectRel(r.sigmaMax, (a.Ntot / (2400 * 2400)) * 1000);
    expectRel(r.sigmaMin, r.sigmaMax);
    expect(r.ok).toBe(true);
  });

  test('one-way eccentricity: σ = N/A (1 ± 6e/L)', () => {
    const a = footingActions(ex.padMoment, RECOMMENDED).value;
    const r = bearing({ Ntot: a.Ntot, Mx: a.Mx, My: 0, plan: planOf(ex.padMoment), sigmaRd: 350 }).value;
    const e = a.Mx / a.Ntot;
    expectRel(r.ex, e);
    expectRel(r.sigmaMax, (a.Ntot / (2800 * 2000)) * (1 + (6 * e) / 2800) * 1000);
    expectRel(r.sigmaMin, (a.Ntot / (2800 * 2000)) * (1 - (6 * e) / 2800) * 1000);
  });

  test('outside the middle third: refused, the base would lift off', () => {
    expect(() => bearing({ Ntot: 1000e3, Mx: 600e6, My: 0, plan: planOf(ex.pad), sigmaRd: 400 })).toThrow(InputError);
    expect(() => bearing({ Ntot: 1000e3, Mx: 600e6, My: 0, plan: planOf(ex.pad), sigmaRd: 400 })).toThrow('Part of the base would lift off the ground (the load is outside the middle third): make the base larger.');
  });

  test('bearing fails when σ_max > σ_Rd', () => {
    const a = footingActions(ex.pad, RECOMMENDED).value;
    const r = bearing({ Ntot: a.Ntot, Mx: 0, My: 0, plan: planOf(ex.pad), sigmaRd: 200 });
    expect(r.value.ok).toBe(false);
    expect(r.steps.slice(-1)[0].status).toBe('fail');
  });
});

describe('net pressure from the column load only', () => {
  test('uniform without a moment; linear with one (N/A + 12 M x/(B L³))', () => {
    const a = footingActions(ex.padMoment, RECOMMENDED).value;
    const q = netPressure({ NEd: a.NEd, Mx: a.Mx, My: 0, plan: planOf(ex.padMoment) });
    expectRel(q(0, 0), a.NEd / (2800 * 2000));
    expectRel(q(1400, 0), a.NEd / (2800 * 2000) + (12 * a.Mx * 1400) / (2000 * 2800 ** 3));
  });
});
