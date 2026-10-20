import { InputError } from '../errors';
import { BEAM_EXAMPLES } from './examples';
import type { BeamInput } from './types';
import { validateBeam } from './validate';

const single = BEAM_EXAMPLES.single;
const tee = BEAM_EXAMPLES.continuous;

function refused(i: BeamInput): string {
  try {
    validateBeam(i);
  } catch (e) {
    expect(e).toBeInstanceOf(InputError);
    return (e as Error).message;
  }
  throw new Error('expected the input to be refused');
}

describe('beam examples', () => {
  test('all three examples are valid', () => {
    for (const ex of Object.values(BEAM_EXAMPLES)) expect(() => validateBeam(ex)).not.toThrow();
  });

  test('the examples are the ones the plan names', () => {
    expect(single).toMatchObject({ member: 'beam', kind: 'single', clearSpans: [6000], supportWidths: [300, 300], ends: { left: 'pin', right: 'pin' } });
    expect(single.section).toMatchObject({ shape: 'rect', bw: 300, h: 500 });
    expect(single.loads).toMatchObject({ superimposedG: 15, qk: 12, category: 'B', wk: null });
    expect(single).toMatchObject({ concrete: 'C30/37', fyk: 500, exposure: 'XC1', na: 'sri-lanka' });
    expect(tee.section).toEqual({ shape: 'T', bw: 300, h: 550, hf: 150, b1: 1350 });
    expect(tee).toMatchObject({ kind: 'continuous', clearSpans: [7000, 7000, 7000], supportWidths: [300, 300, 300, 300] });
    expect(BEAM_EXAMPLES.cantilever).toMatchObject({ kind: 'cantilever', clearSpans: [2500], supportWidths: [300, 0], ends: { left: 'fixed', right: 'free' } });
    expect(BEAM_EXAMPLES.cantilever.section).toMatchObject({ shape: 'rect', bw: 300, h: 500 });
  });
});

describe('validateBeam', () => {
  test('a deep beam is refused (l_eff < 3h)', () => {
    // l_eff = 1200 + min(500/2, 300/2) × 2 = 1500 = 3h → allowed; 1100 + 300 = 1400 < 1500 → deep
    expect(() => validateBeam({ ...single, clearSpans: [1200] })).not.toThrow();
    expect(refused({ ...single, clearSpans: [1100] })).toContain("A beam's span must be at least 3 times its depth (5.3.1(3)); this is a deep beam.");
  });

  test('the deep-beam message names the span of a continuous beam', () => {
    expect(refused({ ...tee, clearSpans: [7000, 1200, 7000] })).toMatch(/^Span 2: A beam's span must be at least 3 times its depth/);
  });

  test('a short cantilever is a deep beam too', () => {
    // free end: a = 0, so l_eff = 1350 + 150 = 1500 = 3h
    expect(() => validateBeam({ ...BEAM_EXAMPLES.cantilever, clearSpans: [1350] })).not.toThrow();
    expect(refused({ ...BEAM_EXAMPLES.cantilever, clearSpans: [1300] })).toContain('this is a deep beam');
  });

  test('section shape and sizes', () => {
    expect(refused({ ...single, section: { ...single.section, shape: 'I' as never } })).toBe('Choose a rectangular, T or L section.');
    expect(refused({ ...single, section: { ...single.section, h: 140 } })).toBe('Depth h must be between 150 and 1500 mm.');
    expect(refused({ ...single, section: { ...single.section, h: 1600 } })).toBe('Depth h must be between 150 and 1500 mm.');
    expect(refused({ ...single, section: { ...single.section, bw: 90 } })).toBe('Web width b_w must be between 100 and 1000 mm.');
    expect(refused({ ...single, section: { ...single.section, bw: NaN } })).toBe('Web width b_w must be between 100 and 1000 mm.');
  });

  test('a flange must be thinner than the beam and have a non-negative outstand', () => {
    expect(refused({ ...tee, section: { ...tee.section, hf: 550 } })).toBe('Flange thickness h_f must be greater than 0 and less than h.');
    expect(refused({ ...tee, section: { ...tee.section, hf: 0 } })).toBe('Flange thickness h_f must be greater than 0 and less than h.');
    expect(refused({ ...tee, section: { ...tee.section, b1: -1 } })).toBe('The flange outstand b_1 must be 0 mm or more.');
    expect(() => validateBeam({ ...tee, section: { ...tee.section, b1: 0 } })).not.toThrow();
    expect(() => validateBeam({ ...tee, section: { ...tee.section, shape: 'L' } })).not.toThrow();
  });

  test('a rectangular section ignores the flange fields', () => {
    expect(() => validateBeam({ ...single, section: { ...single.section, hf: 0, b1: -5 } })).not.toThrow();
  });

  test('spans, supports and ends', () => {
    expect(refused({ ...tee, clearSpans: [], supportWidths: [300] })).toBe('Enter between 1 and 6 spans.');
    expect(refused({ ...tee, clearSpans: [7000, 7000, 7000, 7000, 7000, 7000, 7000], supportWidths: Array(8).fill(300) })).toBe('Enter between 1 and 6 spans.');
    expect(refused({ ...tee, clearSpans: [7000, 0, 7000] })).toBe('Span 2: the clear span must be greater than 0 mm.');
    expect(refused({ ...tee, supportWidths: [300, 300, 300] })).toBe('Enter 4 support widths (one per support).');
    expect(refused({ ...tee, supportWidths: [300, -1, 300, 300] })).toBe('Support B: the width must be 0 mm or more.');
    expect(refused({ ...single, ends: { left: 'pin', right: 'free' } })).toBe('A single-span beam has one span with pinned or fixed ends.');
    expect(refused({ ...BEAM_EXAMPLES.cantilever, ends: { left: 'pin', right: 'free' } })).toBe('A cantilever beam has one span, fixed at one end and free at the other.');
    expect(refused({ ...tee, ends: { left: 'free', right: 'free' } })).toBe('Both ends cannot be free.');
  });

  test('loads: permanent and imposed 0 or more, wind of either sign', () => {
    expect(refused({ ...single, loads: { ...single.loads, qk: -1 } })).toBe('Loads must be 0 or more.');
    expect(refused({ ...single, loads: { ...single.loads, superimposedG: -1 } })).toBe('Loads must be 0 or more.');
    expect(refused({ ...single, loads: { ...single.loads, category: 'Z' as never } })).toBe('Use category Z is not available.');
    expect(refused({ ...single, loads: { ...single.loads, wk: NaN } })).toBe('Wind load must be a number.');
    expect(() => validateBeam({ ...single, loads: { ...single.loads, wk: -30 } })).not.toThrow();
  });

  test('materials and options are checked as for slabs', () => {
    expect(refused({ ...single, concrete: 'C90/105' as never })).toBe('Concrete class C90/105 is not available; choose C20/25 to C50/60.');
    expect(refused({ ...single, aggregate: 50 })).toBe('Maximum aggregate size d_g must be between 5 and 40 mm.');
    expect(refused({ ...single, creep: { RH: 10, t0: 28 } })).toBe('Relative humidity RH must be between 20 and 100 %.');
  });

  test('manual bars and links', () => {
    const manual: BeamInput['bars'] = { mode: 'manual', bottom: { n: 3, dia: 20 }, top: { n: 2, dia: 12 }, link: { dia: 8, legs: 2, spacing: 200 } };
    expect(() => validateBeam({ ...single, bars: manual })).not.toThrow();
    expect(refused({ ...single, bars: { ...manual, bottom: { n: 3, dia: 18 } } })).toBe('Manual bars: choose diameters from 12, 16, 20, 25, 32 mm.');
    expect(refused({ ...single, bars: { ...manual, top: { n: 1, dia: 12 } } })).toBe('Manual bars: use 2 to 12 bars in each face.');
    expect(refused({ ...single, bars: { ...manual, link: { dia: 6, legs: 2, spacing: 200 } } })).toBe('Manual links: choose a link diameter of 8, 10 or 12 mm.');
    expect(refused({ ...single, bars: { ...manual, link: { dia: 8, legs: 3, spacing: 200 } } })).toBe('Manual links: use 2 or 4 legs.');
    expect(refused({ ...single, bars: { ...manual, link: { dia: 8, legs: 2, spacing: 40 } } })).toBe('Manual links: the spacing must be at least 50 mm.');
    expect(refused({ ...single, bars: { mode: 'other' } as never })).toBe('Choose automatic or manual bars.');
  });
});
