import { EXAMPLES, TWO_WAY_EXAMPLE } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { designTwoWaySlab } from '../engine/slab/twoWay';
import { groupFigures } from './figures';

describe('groupFigures: diagrams shown before the steps that use them', () => {
  const r = designOneWaySlab(EXAMPLES.singleSpan);
  const f = groupFigures(r);

  test('analysis shows the bending moment and shear force diagrams', () => {
    expect(f.analysis.map((x) => x.title)).toEqual(['Bending moment diagram', 'Shear force diagram']);
  });

  test('a bending group marks its design moment on the diagram and shows its section', () => {
    const g = f['bending-span-1'];
    expect(g[0].svg).toContain('Design value: 21.59 kNm/m');
    expect(g.some((x) => x.title.startsWith('Cross-section'))).toBe(true);
  });

  test('the shear group marks the design shear at the support face', () => {
    expect(f.shear[0].title).toBe('Shear force diagram');
    expect(f.shear[0].svg).toContain('Design value: 20.77 kN/m');
  });

  test('a two-way panel shows the plate moments for bending and the edge reaction for shear', () => {
    const t = groupFigures(designTwoWaySlab(TWO_WAY_EXAMPLE));
    expect(t['bending-x'][0].title).toBe('Design moments along the panel centre lines');
    expect(t.shear[0].svg).toContain('averaged over 1 m');
  });
});
