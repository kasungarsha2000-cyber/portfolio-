import { barArea } from '../design/bars';
import { barsFit, chooseBeamBars, layerCentroid, maxPerLayer } from './bars';

const clear25 = () => 25;
const side = 30 + 8;

describe('bars across the web', () => {
  test('bars fit when 2 covers, n bars and n − 1 gaps fit in b_w', () => {
    // 2 × 38 + 6 × 16 + 5 × 25 = 297 ≤ 300
    expect(barsFit(6, 16, 300, side, 25)).toBe(true);
    expect(barsFit(7, 16, 300, side, 25)).toBe(false);
    expect(maxPerLayer(16, 300, side, 25)).toBe(6);
    expect(maxPerLayer(32, 300, side, 32)).toBe(4);
  });
});

describe('chooseBeamBars', () => {
  test('1100 mm² in a 300 web: one layer, the fewest bars within 5 % of the lightest → 4H20', () => {
    const r = chooseBeamBars({ As: 1100, bw: 300, sideCover: side, clear: clear25 });
    expect(r).toMatchObject({ n: 4, dia: 20, layers: 1, perLayer: 4 });
    if ('closest' in r) throw new Error('expected bars');
    expect(r.AsProv).toBeCloseTo(4 * barArea(20), 9);
    // clear gap = (300 − 76 − 4 × 20)/3
    expect(r.clearGap).toBeCloseTo(48, 9);
  });

  test('a second layer only when one layer cannot hold the bars', () => {
    const r = chooseBeamBars({ As: 4000, bw: 300, sideCover: side, clear: (d) => Math.max(d, 25) });
    expect(r).toMatchObject({ dia: 32, n: 5, layers: 2, perLayer: 3 });
  });

  test('the inner layer has at least two bars', () => {
    const r = chooseBeamBars({ As: 4000, bw: 300, sideCover: side, clear: (d) => Math.max(d, 25) });
    if ('closest' in r) throw new Error('expected bars');
    expect(r.n - r.perLayer).toBeGreaterThanOrEqual(2);
  });

  test('at least two bars, even for a tiny area', () => {
    expect(chooseBeamBars({ As: 10, bw: 300, sideCover: side, clear: clear25 })).toMatchObject({ n: 2, dia: 12 });
  });

  test('too much steel for the web: the closest arrangement and its clear spacing', () => {
    const r = chooseBeamBars({ As: 9000, bw: 200, sideCover: side, clear: (d) => Math.max(d, 25) });
    expect('closest' in r).toBe(true);
    if (!('closest' in r)) return;
    expect(r.closest).toContain('4H32');
    expect(r.closest).toContain('two layers');
    expect(r.closest).toMatch(/clear spacing/);
    expect(r.closest).toContain('b_w = 200 mm');
  });
});

describe('layer centroid', () => {
  test('one layer: 0', () => {
    expect(layerCentroid(4, 20, 1, 4, 25)).toBe(0);
  });

  test('6 bars in two layers (4 + 2): 2 × (20 + 25)/6 from the outer bar centres', () => {
    expect(layerCentroid(6, 20, 2, 4, 25)).toBeCloseTo(15, 12);
  });
});
