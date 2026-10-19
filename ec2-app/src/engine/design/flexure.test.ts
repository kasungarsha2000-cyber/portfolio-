// VE: EC2-6.1, EC2-3.1.7-lambda-eta, NDP-EC2-5.5(4), EC2-9.1N, NDP-EC2-9.3.1.1(3), NDP-EC2-8.2(2)
import { expectRel } from '../../test/expectRel';
import { concrete } from '../materials/concrete';
import { getProfile } from '../ndp';
import { barArea, DIAMETERS, minClearSpacing, spacingFor } from './bars';
import { designFlexure } from './flexure';
import { slabMaxSpacing, slabSteelLimits } from './reinforcement';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');
const c = concrete('C30/37').value;
const base = { MEd: 30e6, b: 1000, d: 150, fcd: 17.0, fyd: 434.7826, c, delta: 1 };

describe('designFlexure (rectangular stress block)', () => {
  test('Sri Lanka, M = 30 kNm/m, d = 150', () => {
    const r = designFlexure(base, sl).value;
    expectRel(r.a, 12.26624);
    expectRel(r.x, 15.3328);
    expectRel(r.z, 143.86688);
    expectRel(r.AsReq, 479.61);
    expect(r.xdLimit).toBeCloseTo(0.6, 10);
    expect(r.ok).toBe(true);
  });
  test('recommended f_cd = 20', () => {
    expectRel(designFlexure({ ...base, fcd: 20.0 }, rec).value.AsReq, 476.4496);
  });
  test('ductility limits from 5.5(4)', () => {
    expect(designFlexure({ ...base, fcd: 20.0 }, rec).value.xdLimit).toBeCloseTo(0.448, 10);
    expect(designFlexure({ ...base, delta: 0.8 }, sl).value.xdLimit).toBeCloseTo(0.4, 10);
  });
  test('a moment the section cannot carry → not ok, with guidance', () => {
    const r = designFlexure({ ...base, MEd: 200e6 }, sl).value;
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('Compression reinforcement would be needed — increase the slab thickness.');
  });
  test('zero moment needs no steel', () => {
    expect(designFlexure({ ...base, MEd: 0 }, sl).value.AsReq).toBe(0);
  });
});

describe('slab reinforcement limits', () => {
  test('A_s,min (9.1N) and A_s,max', () => {
    const v = slabSteelLimits({ b: 1000, d: 150, h: 175, fctm: 2.896468, fyk: 500 }).value;
    expectRel(v.AsMin, 225.9245);
    expect(v.AsMax).toBe(7000);
  });
  test('maximum spacing for a uniform layout (both zones of 9.3.1.1(3))', () => {
    expect(slabMaxSpacing(175, 'main', sl).value).toBe(250);
    expect(slabMaxSpacing(175, 'secondary', sl).value).toBe(300);
    expect(slabMaxSpacing(175, 'secondary', rec).value).toBe(400);
    expect(slabMaxSpacing(110, 'main', sl).value).toBe(220);
  });
});

describe('bars', () => {
  test('areas and diameters', () => {
    expectRel(barArea(10), 78.5398);
    expect(DIAMETERS).toEqual([8, 10, 12, 16, 20, 25, 32]);
  });
  test('spacingFor: largest 25 mm multiple that gives enough steel', () => {
    expect(spacingFor(479.61, 10, 250, 25)).toBe(150);
    expect(spacingFor(479.61, 16, 250, 25)).toBe(250);
    expect(spacingFor(100, 10, 400, 25)).toBe(300);
    expect(spacingFor(5000, 8, 250, 25)).toBeNull();
  });
  test('minimum clear spacing (8.2(2))', () => {
    expect(minClearSpacing(10, 20, sl)).toBe(25);
    expect(minClearSpacing(32, 20, sl)).toBe(32);
    expect(minClearSpacing(8, 10, sl)).toBe(20);
  });
});
