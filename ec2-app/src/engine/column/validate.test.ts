import { InputError } from '../errors';
import { COLUMN_EXAMPLES } from './examples';
import type { ColumnInput } from './types';
import { validateColumn } from './validate';

const braced = COLUMN_EXAMPLES.braced;

function refused(i: ColumnInput): string {
  try {
    validateColumn(i);
  } catch (e) {
    expect(e).toBeInstanceOf(InputError);
    return (e as Error).message;
  }
  throw new Error('expected the input to be refused');
}

describe('column examples', () => {
  test('all four examples are valid', () => {
    for (const ex of Object.values(COLUMN_EXAMPLES)) expect(() => validateColumn(ex)).not.toThrow();
  });

  test('the examples are the ones the plan names', () => {
    expect(braced).toMatchObject({ member: 'column', b: 300, h: 400, l: 3500, NEd: 1600, qpRatio: 0.7, concrete: 'C30/37', fyk: 500, exposure: 'XC1' });
    expect(braced.restraint.z).toEqual({ mode: 'k', braced: true, k1: 0.6, k2: 0.6 });
    expect(braced.moments).toEqual({ z: { top: 60, bottom: -30 }, y: { top: 0, bottom: 0 } });
    expect(COLUMN_EXAMPLES.slender).toMatchObject({ b: 300, h: 300, l: 6000, NEd: 900, moments: { z: { top: 40, bottom: 40 } } });
    expect(COLUMN_EXAMPLES.unbraced.restraint).toEqual({ z: { mode: 'figure', case: 'b' }, y: { mode: 'figure', case: 'b' } });
    expect(COLUMN_EXAMPLES.biaxial.moments).toEqual({ z: { top: 60, bottom: 30 }, y: { top: 45, bottom: 20 } });
  });
});

describe('column inputs the tool refuses', () => {
  test('a section longer than 4 times its width is a wall (9.5.1(1))', () => {
    const msg = 'h is more than 4b: this is a wall (EN 1992-1-1 9.6), not a column.';
    expect(refused({ ...braced, b: 200, h: 900 })).toBe(msg);
    expect(refused({ ...braced, b: 900, h: 200 })).toBe('b is more than 4h: this is a wall (EN 1992-1-1 9.6), not a column.');
  });

  test('sizes and height out of range', () => {
    expect(refused({ ...braced, b: 100 })).toBe('Width b must be between 150 and 2000 mm.');
    expect(refused({ ...braced, h: 2500 })).toBe('Depth h must be between 150 and 2000 mm.');
    expect(refused({ ...braced, l: 300 })).toBe('The clear height l must be between 500 and 20000 mm.');
  });

  test('the axial force must be a compression', () => {
    expect(refused({ ...braced, NEd: 0 })).toBe('N_Ed must be a compression force greater than 0 kN.');
    expect(refused({ ...braced, NEd: -50 })).toBe('N_Ed must be a compression force greater than 0 kN.');
  });

  test('moments must be numbers', () => {
    expect(refused({ ...braced, moments: { ...braced.moments, y: { top: NaN, bottom: 0 } } })).toBe('End moments must be numbers (kNm).');
  });

  test('restraints', () => {
    expect(refused({ ...braced, restraint: { ...braced.restraint, y: { mode: 'k', braced: true, k1: -1, k2: 0.5 } } })).toBe('k₁ and k₂ must be 0 or more (0.1 is used below 0.1).');
    expect(refused({ ...braced, restraint: { ...braced.restraint, z: { mode: 'figure', case: 'f' as 'a' } } })).toBe('Choose a Figure 5.7 case from a to e.');
  });

  test('the creep ratio', () => {
    expect(refused({ ...braced, qpRatio: 1.5 })).toBe('M_0Eqp/M_0Ed must be between 0 and 1.');
  });

  test('manual bars', () => {
    const manual = (b: Partial<{ dia: number; nb: number; nh: number; link: { dia: number; spacing: number } }>): ColumnInput =>
      ({ ...braced, bars: { mode: 'manual', dia: 20, nb: 2, nh: 2, link: { dia: 8, spacing: 200 }, ...b } });
    expect(refused(manual({ dia: 10 }))).toBe('Manual bars: choose a diameter from 12, 16, 20, 25, 32, 40 mm.');
    expect(refused(manual({ nb: 1 }))).toBe('Manual bars: use 2 to 12 bars on each face (corners included).');
    expect(refused(manual({ link: { dia: 6, spacing: 200 } }))).toBe('Manual links: choose a link diameter of 8, 10 or 12 mm.');
    expect(refused(manual({ link: { dia: 8, spacing: 500 } }))).toBe('Manual links: the spacing must be between 50 and 400 mm.');
  });

  test('materials are checked as for the other members', () => {
    expect(refused({ ...braced, concrete: 'C55/67' as ColumnInput['concrete'] })).toBe('Concrete class C55/67 is not available; choose C20/25 to C50/60.');
  });
});
