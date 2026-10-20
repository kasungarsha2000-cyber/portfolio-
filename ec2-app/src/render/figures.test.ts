import { EXAMPLES, TWO_WAY_EXAMPLE } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { designTwoWaySlab } from '../engine/slab/twoWay';
import { designBeam } from '../engine/beam/design';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
import { groupFigures, placeFigures } from './figures';

describe('groupFigures: diagrams shown before the steps that use them', () => {
  const r = designOneWaySlab(EXAMPLES.singleSpan);
  const f = groupFigures(r);

  test('analysis shows the effective span, then the bending moment and shear force diagrams', () => {
    expect(f.analysis.map((x) => x.title)).toEqual(['Effective span', 'Bending moment diagram', 'Shear force diagram']);
    expect(f.analysis[0].svg).toContain('l_eff = 3975 mm');
  });

  test('actions show the design load on the strip and its supports', () => {
    expect(f.actions[0].title).toBe('Loading and supports');
    expect(f.actions[0].svg).toContain('kN/m² × 1 m');
  });

  test('a bending group ends its figures with the stress block, strains and forces of this design', () => {
    const g = f['bending-span-1'];
    expect(g.map((x) => x.title)).toEqual(['Bending moment diagram', 'Stress block, strains and forces']);
    const b = r.groups.find((x) => x.id === 'bending-span-1')!.block!;
    expect(g[1].svg).toContain(`z = ${b.z.toFixed(1)}`);
    expect(g[1].svg).toContain('Section (sagging)');
  });

  test('a support (hogging) stress block has its compression at the bottom', () => {
    const c = groupFigures(designOneWaySlab(EXAMPLES.continuous));
    expect(c['bending-support-B'].slice(-1)[0].svg).toContain('Section (hogging)');
  });

  test('detailing shows the reinforcement elevation', () => {
    expect(f.detailing[0].title).toBe('Reinforcement detail');
    expect(f.detailing[0].svg).toContain('H10 @ 225 B1, full length');
  });

  test('a calculated crack check shows the cracked section with σ_s', () => {
    const c = groupFigures(designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] }));
    expect(c.cracking[0].title).toBe('Cracked section');
    expect(c.cracking[0].svg).toContain('σ_s');
  });

  test('a bending group marks its design moment on the diagram and shows its section', () => {
    const g = f['bending-span-1'];
    expect(g[0].svg).toContain('Design value: 21.59 kNm/m');
    expect(f.detailing.some((x) => x.title === 'Cross-section: Span 1')).toBe(true);
  });

  test('the shear group marks the design shear at the support face', () => {
    expect(f.shear[0].title).toBe('Shear force diagram');
    expect(f.shear[0].svg).toContain('Design value: 20.77 kN/m');
  });

  test('a two-way panel shows the plate moments for bending and the edge reaction for shear', () => {
    const t = groupFigures(designTwoWaySlab(TWO_WAY_EXAMPLE));
    expect(t['bending-x'][0].title).toBe('Design moments along the panel centre lines');
    expect(t.shear[0].svg).toContain('averaged over 1 m');
    expect(t.actions[0].svg).toContain('simply supported');
    expect(t.detailing[0].svg).toContain('x bars: H');
    expect(t['bending-x'].slice(-1)[0].title).toBe('Stress block, strains and forces');
  });
});

describe('figures sit beside the steps that use them', () => {
  const designs = [
    designOneWaySlab(EXAMPLES.singleSpan),
    designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] }),
    designTwoWaySlab(TWO_WAY_EXAMPLE),
    designBeam(BEAM_EXAMPLES.single),
    designBeam(BEAM_EXAMPLES.continuous),
  ];

  test('no group opens with a figure, and every anchor names a step of its group', () => {
    for (const r of designs) {
      const f = groupFigures(r);
      for (const g of r.groups) {
        const figs = f[g.id] ?? [];
        const items = placeFigures(g.steps, figs);
        expect(items.length).toBe(g.steps.length + figs.length);
        if (items.length) expect(items[0].kind, g.id).toBe('step');
        for (const fig of figs) if (fig.after) expect(g.steps.map((s) => s.id), `${g.id}: ${fig.title}`).toContain(fig.after);
      }
    }
  });

  test('bending: the moment diagram follows M_Ed and the stress block follows A_s,req', () => {
    const r = designOneWaySlab(EXAMPLES.singleSpan);
    const g = r.groups.find((x) => x.id === 'bending-span-1')!;
    const order = placeFigures(g.steps, groupFigures(r)[g.id]).map((x) => (x.kind === 'step' ? x.step.id : x.figure.title));
    expect(order.slice(0, 2)).toEqual(['MEd', 'Bending moment diagram']);
    expect(order[order.indexOf('AsReq') + 1]).toBe('Stress block, strains and forces');
  });

  test('detailing ends with its drawings: the reinforcement detail, then a cross-section of every designed section', () => {
    for (const r of [designOneWaySlab(EXAMPLES.continuous), designBeam(BEAM_EXAMPLES.continuous)]) {
      const g = r.groups.find((x) => x.id === 'detailing')!;
      const items = placeFigures(g.steps, groupFigures(r).detailing);
      const tail = items.slice(-(r.sections.length + 1)).map((x) => (x.kind === 'figure' ? x.figure.title : x.step.id));
      expect(tail).toEqual(['Reinforcement detail', ...r.sections.map((s) => `Cross-section: ${s.name}`)]);
    }
  });

  test('shear: the shear force diagram follows the design shear; cracking: the cracked section follows σ_s', () => {
    const r = designBeam(BEAM_EXAMPLES.single);
    const f = groupFigures(r);
    expect(f.shear.find((x) => x.title === 'Shear force diagram')!.after).toBe('VEd-d');
    expect(f.shear.find((x) => x.title === 'Truss model for the links')!.after).toBe('links');
    expect(f.cracking[0].after).toBe('sigmaS');
  });
});
