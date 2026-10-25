import { InputError } from '../errors';
import { FOOTING_EXAMPLES } from './examples';
import type { FootingInput } from './types';
import { validateFooting } from './validate';

const pad = FOOTING_EXAMPLES.pad;
function refused(i: FootingInput): string {
  try {
    validateFooting(i);
  } catch (e) {
    expect(e).toBeInstanceOf(InputError);
    return (e as Error).message;
  }
  throw new Error('expected the input to be refused');
}

describe('footing examples', () => {
  test('all three are valid and as the plan names them', () => {
    for (const ex of Object.values(FOOTING_EXAMPLES)) expect(() => validateFooting(ex)).not.toThrow();
    expect(pad).toMatchObject({ member: 'footing', kind: 'pad', L: 2200, B: 2200, h: 500, column: { cx: 400, cy: 400 }, sigmaRd: 300, cast: 'blinding' });
    expect(pad.loads).toMatchObject({ Gk: 900, Qk: 400, category: 'B' });
    expect(FOOTING_EXAMPLES.strip).toMatchObject({ kind: 'strip', B: 1200, h: 400, column: { cx: 230 } });
  });
});

describe('footing inputs the tool refuses', () => {
  test('sizes', () => {
    expect(refused({ ...pad, L: 300 })).toBe('Length L must be between 500 and 8000 mm.');
    expect(refused({ ...pad, h: 150 })).toBe('Depth h must be between 200 and 2000 mm.');
  });
  test('the column must be smaller than the base; the wall narrower than the strip', () => {
    expect(refused({ ...pad, column: { cx: 2200, cy: 400 } })).toBe('The column must be smaller than the base in both directions.');
    expect(refused({ ...FOOTING_EXAMPLES.strip, column: { cx: 1200, cy: 0 } })).toBe('The wall must be narrower than the strip.');
  });
  test('loads and the bearing resistance', () => {
    expect(refused({ ...pad, loads: { ...pad.loads, Gk: -1 } })).toBe('Loads must be 0 or more.');
    expect(refused({ ...pad, loads: { ...pad.loads, Gk: 0, Qk: 0 } })).toBe('Enter the load on the footing: G_k or Q_k.');
    expect(refused({ ...pad, sigmaRd: 10 })).toBe('The design bearing resistance must be between 25 and 2000 kPa.');
  });
  test('soil and manual bars', () => {
    expect(refused({ ...pad, soil: { cover: -5, gamma: 18 } })).toBe('Soil cover must be between 0 and 5000 mm.');
    expect(refused({ ...pad, bars: { mode: 'manual', diaX: 8, sX: 200, diaY: 12, sY: 200 } })).toBe('Manual bars: choose diameters from 10, 12, 16, 20, 25, 32 mm.');
    expect(refused({ ...pad, bars: { mode: 'manual', diaX: 12, sX: 50, diaY: 12, sY: 200 } })).toBe('Manual bars: spacings must be between 75 and 400 mm.');
  });
});
