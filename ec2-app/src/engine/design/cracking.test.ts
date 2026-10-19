// VE: EC2-B.1..B.8, EC2-7.20, EC2-7.1, EC2-T7.2N, EC2-T7.3N, EC2-7.6N, EC2-7.3.3(1)
import { expectRel } from '../../test/expectRel';
import { getProfile } from '../ndp';
import { crackControl, crackedSteelStress, table72, table73 } from './cracking';
import { creepCoefficient } from './creep';

const sl = getProfile('sri-lanka');

describe('creepCoefficient (Annex B, t → ∞)', () => {
  test('C30/37 (f_cm = 38 > 35, Expression B.3b)', () => {
    const v = creepCoefficient({ fcm: 38, h0: 250, RH: 50, t0: 28 }).value;
    expectRel(v.phiRH, 1.720764);
    expectRel(v.betaFcm, 2.725320);
    expectRel(v.betaT0, 0.488450);
    expectRel(v.phi, 2.290648);
  });
  test('C25/30 (f_cm = 33 ≤ 35, Expression B.3a)', () => {
    expectRel(creepCoefficient({ fcm: 33, h0: 200, RH: 80, t0: 28 }).value.phi, 1.917004);
  });
});

describe('crackedSteelStress (cracked elastic section, E_c,eff from 7.20)', () => {
  test('M = 20 kNm/m, A_s = 785.4, d = 215, φ = 2.0', () => {
    const v = crackedSteelStress({ M: 20e6, As: 785.4, b: 1000, d: 215, Ecm: 32836.57, phi: 2.0 }).value;
    expectRel(v.alphaE, 18.27231);
    expectRel(v.x, 65.5045);
    expectRel(v.sigmaS, 131.8288);
  });
});

describe('crack control (7.3.2, 7.3.3)', () => {
  test('tables 7.2N and 7.3N are interpolated linearly in σ_s', () => {
    expect(table72(220, 0.3)).toBeCloseTo(20.5, 10);
    expect(table73(220, 0.3)).toBeCloseTo(225, 10);
    expect(table72(150, 0.4)).toBe(40);
    expect(table73(400, 0.3)).toBe(0);
  });
  test('h = 250: minimum steel and Sri Lanka w_max', () => {
    const v = crackControl({ h: 250, d: 215, b: 1000, fctm: 2.896468, fyk: 500, sigmaS: 220, barDia: 12, spacing: 200, AsProv: 565.5, exposure: 'XC1' }, sl).value;
    expect(v.exempt).toBe(false);
    expectRel(v.AsMin, 289.6468);
    expect(v.wmax).toBe(0.3);
    expect(v.maxSpacing).toBeCloseTo(225, 10);
    expect(v.ok).toBe(true);
  });
  test('slabs up to 200 mm deep are exempt (7.3.3(1))', () => {
    const v = crackControl({ h: 175, d: 150, b: 1000, fctm: 2.896468, fyk: 500, sigmaS: 250, barDia: 10, spacing: 225, AsProv: 349.1, exposure: 'XC1' }, sl).value;
    expect(v.exempt).toBe(true);
    expect(v.ok).toBe(true);
  });
  test('too little steel fails', () => {
    const v = crackControl({ h: 250, d: 215, b: 1000, fctm: 2.896468, fyk: 500, sigmaS: 220, barDia: 10, spacing: 300, AsProv: 261.8, exposure: 'XC1' }, sl).value;
    expect(v.ok).toBe(false);
  });
});
