// VE: EC2-T3.1, EC2-3.15, EC2-3.16, EC2-3.1.7-lambda-eta, EC2-3.2.7
import { expectRel } from '../../test/expectRel';
import { getProfile } from '../ndp';
import { concrete, concreteDesign } from './concrete';
import { steel } from './steel';

const sl = getProfile('sri-lanka');
const rec = getProfile('recommended');

describe('concrete (Table 3.1 analytical relations)', () => {
  const c = concrete('C30/37').value;
  test('C30/37 properties', () => {
    expect(c.fck).toBe(30);
    expect(c.fckCube).toBe(37);
    expect(c.fcm).toBe(38);
    expectRel(c.fctm, 2.896468);
    expectRel(c.fctk005, 2.027528);
    expectRel(c.Ecm, 32836.57);
    expect([c.ecu2, c.lambda, c.eta, c.nu]).toEqual([0.0035, 0.8, 1.0, 0.2]);
  });
  test('steps cite Table 3.1 and note the rounded table value', () => {
    const steps = concrete('C30/37').steps;
    const fctm = steps.find((s) => s.id === 'fctm')!;
    expect(fctm.refs[0]).toMatchObject({ doc: 'EN1992-1-1', table: '3.1' });
    expect(fctm.note).toMatch(/Table 3\.1 lists 2\.9/);
  });
});

describe('concreteDesign (3.15, 3.16)', () => {
  const c = concrete('C30/37').value;
  test('f_cd follows the profile alpha_cc', () => {
    expectRel(concreteDesign(c, sl).value.fcd, 17.0);
    expectRel(concreteDesign(c, rec).value.fcd, 20.0);
  });
  test('f_ctd', () => {
    expectRel(concreteDesign(c, sl).value.fctd, 1.351685);
  });
  test('alpha_cc step carries an NDP badge for Sri Lanka', () => {
    const s = concreteDesign(c, sl).steps.find((x) => x.id === 'fcd')!;
    expect(s.ndp?.value).toBe('0.85');
    expect(s.ndp?.source).toMatch(/^NA to SLS EN 1992-1-1/);
  });
});

describe('steel (3.2.7)', () => {
  test('f_yd = f_yk / gamma_s', () => {
    expectRel(steel(500, sl).value.fyd, 434.7826);
    expect(steel(500, sl).value.Es).toBe(200000);
  });
  test('f_yk above the NA cap is an input error', () => {
    expect(() => steel(550, sl)).toThrow(/f_yk = 550 MPa exceeds the National Annex limit of 500 MPa \(3\.2\.2\(3\)P\)/);
  });
  test('the recommended cap is 600 MPa', () => {
    expect(steel(550, rec).value.fyk).toBe(550);
  });
});
