import { designBeam } from '../beam/design';
import { BEAM_EXAMPLES } from '../beam/examples';
import { creepCoefficient } from './creep';

describe('notional size h0 = 2A_c/u in the creep working', () => {
  test('a slab keeps its own working (both faces drying)', () => {
    const s = creepCoefficient({ fcm: 38, h0: 175, RH: 50, t0: 28 }).steps[0];
    expect(s.note).toContain('slab');
  });

  test('a member passes its own A_c and u', () => {
    const s = creepCoefficient({ fcm: 38, h0: 171.4, RH: 50, t0: 28, notional: { latexSubstituted: 'h_0 = \\dfrac{2 \\times 300 \\times 400}{2 \\times (300 + 400)}', note: 'Whole perimeter drying.' } }).steps[0];
    expect(s.parts![0].latexSubstituted).toBe('h_0 = \\dfrac{2 \\times 300 \\times 400}{2 \\times (300 + 400)}');
    expect(s.note).toBe('Whole perimeter drying.');
  });

  test('the beam shows its web and depth, not a 1 m slab strip', () => {
    const r = designBeam(BEAM_EXAMPLES.single);
    const s = r.groups.flatMap((g) => g.steps).find((x) => x.id === 'phiRH')!;
    expect(s.parts![0].latexSubstituted).toContain('300 \\times 500');
    expect(s.note).not.toContain('slab');
  });
});
