import { BEAM_EXAMPLES } from './examples';
import { flangeWidths, grossSection, selfWeightLine } from './section';
import type { BeamSectionInput } from './types';

const T: BeamSectionInput = { shape: 'T', bw: 300, h: 550, hf: 150, b1: 1350 };
const pins = { left: 'pin', right: 'pin' } as const;

describe('effective flange width (5.3.2.1, Figure 5.2)', () => {
  test('T-beam over three equal spans: end spans 0.85 l, interior 0.7 l', () => {
    const r = flangeWidths({ spans: [7000, 7000, 7000], ends: pins, section: T });
    expect(r.value.l0).toEqual([5950, 4900, 5950]);
    // interior: b_eff,1 = min(0.2 × 1350 + 0.1 × 4900; 0.2 × 4900; 1350) = min(760; 980; 1350) = 760
    // end: min(270 + 595; 1190; 1350) = 865
    expect(r.value.beff[0]).toBeCloseTo(2 * 865 + 300, 9);
    expect(r.value.beff[1]).toBeCloseTo(2 * 760 + 300, 9);
    expect(r.value.beff[2]).toBeCloseTo(2030, 9);
  });

  test('over an interior support l0 = 0.15 (l1 + l2); simple ends have none', () => {
    const r = flangeWidths({ spans: [7000, 7000, 7000], ends: pins, section: T });
    expect(r.value.supports[0]).toBeNull();
    expect(r.value.supports[3]).toBeNull();
    // l0 = 2100: min(270 + 210; 420; 1350) = 420 → 2 × 420 + 300
    expect(r.value.supports[1]).toEqual({ l0: 2100, beff: 1140 });
  });

  test('a single span uses l0 = l', () => {
    const r = flangeWidths({ spans: [6000], ends: pins, section: T });
    expect(r.value.l0).toEqual([6000]);
    expect(r.value.beff[0]).toBeCloseTo(2 * 870 + 300, 9);
  });

  test('a span fixed at both ends counts as an interior span; one fixed end as an end span', () => {
    expect(flangeWidths({ spans: [6000], ends: { left: 'fixed', right: 'fixed' }, section: T }).value.l0).toEqual([4200]);
    expect(flangeWidths({ spans: [6000], ends: { left: 'fixed', right: 'pin' }, section: T }).value.l0).toEqual([5100]);
  });

  test('a cantilever: l0 = l3 + 0.15 l2 over its support', () => {
    const r = flangeWidths({ spans: [6000, 2000], ends: { left: 'pin', right: 'free' }, section: T });
    expect(r.value.l0).toEqual([5100, 2900]);
    // min(270 + 290; 580; 1350) = 560
    expect(r.value.supports[1]).toEqual({ l0: 2900, beff: 2 * 560 + 300 });
    expect(r.value.supports[2]).toBeNull();
  });

  test('b_1 = 0 gives b_eff = b_w', () => {
    const r = flangeWidths({ spans: [7000], ends: pins, section: { ...T, b1: 0 } });
    expect(r.value.beff).toEqual([300]);
  });

  test('a wide outstand is limited by b_1 itself (5.7b)', () => {
    const r = flangeWidths({ spans: [12000], ends: pins, section: { ...T, b1: 500 } });
    expect(r.value.beff).toEqual([1300]);
  });

  test('an L-beam has a flange on one side only', () => {
    const r = flangeWidths({ spans: [7000, 7000, 7000], ends: pins, section: { ...T, shape: 'L' } });
    expect(r.value.beff[1]).toBeCloseTo(760 + 300, 9);
  });

  test('a rectangular beam has b_eff = b_w and no flange steps', () => {
    const r = flangeWidths({ spans: [6000], ends: pins, section: BEAM_EXAMPLES.single.section });
    expect(r.value.beff).toEqual([300]);
    expect(r.steps).toEqual([]);
  });

  test('the working: l0, then b_eff,1 as a min of numbers, then b_eff and the check b_eff ≤ b', () => {
    const s = flangeWidths({ spans: [7000, 7000, 7000], ends: pins, section: T }).steps;
    const span2 = s.find((x) => x.id === 'beff-span-2')!;
    expect(span2.parts!.map((p) => p.result!.symbol)).toEqual(['l_0', 'b_{eff,1}']);
    expect(span2.parts![0].latexSubstituted).toBe('l_0 = 0.7 \\times 7000');
    expect(span2.parts![1].latexSubstituted).toContain('= \\min(760;\\ 980;\\ 1350)');
    expect(span2.latexSymbolic).toBe('b_{eff} = 2\\,b_{eff,1} + b_w');
    expect(span2.result).toMatchObject({ symbol: 'b_{eff}', value: 1820, unit: 'mm' });
    expect(span2.compare!.latexSubstituted).toBe('1820 \\le 3000\\ \\text{mm}');
    expect(s.find((x) => x.id === 'beff-support-B')!.result!.value).toBe(1140);
  });
});

describe('gross section', () => {
  test('rectangle: b h, h/2, b h³/12', () => {
    const g = grossSection({ shape: 'rect', bw: 300, h: 500, hf: 0, beff: 300 });
    expect(g.A).toBe(150000);
    expect(g.yTop).toBe(250);
    expect(g.I).toBeCloseTo((300 * 500 ** 3) / 12, 6);
  });

  test('T-section by hand', () => {
    // flange 1820 × 150 = 273 000 at 75; web 300 × 400 = 120 000 at 350
    const g = grossSection({ shape: 'T', bw: 300, h: 550, hf: 150, beff: 1820 });
    const A = 273000 + 120000;
    const y = (273000 * 75 + 120000 * 350) / A;
    const I = (1820 * 150 ** 3) / 12 + 273000 * (y - 75) ** 2 + (300 * 400 ** 3) / 12 + 120000 * (350 - y) ** 2;
    expect(g.A).toBe(A);
    expect(g.yTop).toBeCloseTo(y, 9);
    expect(g.I).toBeCloseTo(I, 3);
  });

  test('a flanged shape with b_eff = b_w is the rectangle', () => {
    const g = grossSection({ shape: 'T', bw: 300, h: 550, hf: 150, beff: 300 });
    expect(g.A).toBe(165000);
    expect(g.yTop).toBeCloseTo(275, 9);
    expect(g.I).toBeCloseTo((300 * 550 ** 3) / 12, 3);
  });
});

describe('self-weight per metre run', () => {
  test('rectangular: 25 × b h', () => {
    const r = selfWeightLine(BEAM_EXAMPLES.single.section);
    expect(r.value).toBeCloseTo(3.75, 12);
    expect(r.steps[0].latexSubstituted).toBe('g_{sw} = 25 \\times 0.3 \\times 0.5');
    expect(r.steps[0].result!.unit).toBe('kN/m');
  });

  test('flanged: the web below the slab only (the slab is in g_k)', () => {
    const r = selfWeightLine(T);
    expect(r.value).toBeCloseTo(25 * 0.3 * 0.4, 12);
    expect(r.steps[0].latexSymbolic).toBe('g_{sw} = \\gamma_c\\,b_w (h - h_f)');
    expect(r.steps[0].note).toMatch(/slab/);
  });
});
