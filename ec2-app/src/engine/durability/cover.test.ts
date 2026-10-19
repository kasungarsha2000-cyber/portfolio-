// VE: EC2-T4.3N, EC2-T4.4N, EC2-4.1, EC2-4.2, EC2-T4.2
import { getProfile } from '../ndp';
import { nominalCover, structuralClass } from './cover';

const sl = getProfile('sri-lanka');

describe('structuralClass (Table 4.3N)', () => {
  test('XC1, C30/37 slab → S2', () => {
    expect(structuralClass({ exposure: 'XC1', workingLife: 50, cls: 'C30/37', slabGeometry: true, qualityControl: false }).value.sClass).toBe(2);
  });
  test('XC3, C30/37 slab → S3 (strength below C35/45)', () => {
    expect(structuralClass({ exposure: 'XC3', workingLife: 50, cls: 'C30/37', slabGeometry: true, qualityControl: false }).value.sClass).toBe(3);
  });
  test('100-year life adds two classes', () => {
    expect(structuralClass({ exposure: 'XC1', workingLife: 100, cls: 'C25/30', slabGeometry: false, qualityControl: false }).value.sClass).toBe(6);
  });
  test('never below S1', () => {
    expect(structuralClass({ exposure: 'X0', workingLife: 50, cls: 'C50/60', slabGeometry: true, qualityControl: true }).value.sClass).toBe(1);
  });
  test('XD3 needs C45/55 for the strength reduction', () => {
    expect(structuralClass({ exposure: 'XD3', workingLife: 50, cls: 'C40/50', slabGeometry: false, qualityControl: false }).value.sClass).toBe(4);
    expect(structuralClass({ exposure: 'XD3', workingLife: 50, cls: 'C45/55', slabGeometry: false, qualityControl: false }).value.sClass).toBe(3);
  });
});

describe('nominalCover (4.1, 4.2, Tables 4.2 and 4.4N)', () => {
  test('XC1 S2, 10 mm bars', () => {
    expect(nominalCover({ exposure: 'XC1', sClass: 2, barDia: 10, aggregateOver32: false }, sl).value).toEqual({ cminB: 10, cminDur: 10, cmin: 10, cnom: 20 });
  });
  test('XC3 S3, 12 mm bars', () => {
    expect(nominalCover({ exposure: 'XC3', sClass: 3, barDia: 12, aggregateOver32: false }, sl).value.cnom).toBe(30);
  });
  test('XS1 uses the XD1/XS1 column; aggregate > 32 mm adds 5 mm to c_min,b', () => {
    const v = nominalCover({ exposure: 'XS1', sClass: 4, barDia: 16, aggregateOver32: true }, sl).value;
    expect(v.cminDur).toBe(35);
    expect(v.cminB).toBe(21);
    expect(v.cnom).toBe(45);
  });
  test('bond governs for large bars', () => {
    expect(nominalCover({ exposure: 'XC1', sClass: 2, barDia: 16, aggregateOver32: false }, sl).value.cmin).toBe(16);
  });
  test('student fire cover can govern', () => {
    expect(nominalCover({ exposure: 'XC1', sClass: 2, barDia: 10, aggregateOver32: false, fireCover: 30 }, sl).value.cnom).toBe(30);
  });
});
