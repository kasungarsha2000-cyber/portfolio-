// @vitest-environment jsdom
import { designBeam } from '../engine/beam/design';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
import { groupFigures } from './figures';
import { beamSectionSvg } from './svg/beamSection';
import { shearTrussSvg } from './svg/beamMembers';

const isXml = (svg: string) => !new DOMParser().parseFromString(svg, 'image/svg+xml').querySelector('parsererror');
/** steel discs (the leader dots are r = 1.8, bar highlights are grey) */
/** the text of a drawing with the subscript tspans joined up (b_eff → beff) */
const plain = (svg: string) => svg.replace(/<[^>]+>/g, '');
const discs = (svg: string) => (svg.match(/<circle[^>]*r="(?!1\.8")[\d.]+" fill="#1f2933"/g) ?? []).length;

const beam = BEAM_EXAMPLES.single;
const single = designBeam(beam);
const tee = designBeam(BEAM_EXAMPLES.continuous);
const DESIGNS = {
  single,
  tee,
  ell: designBeam({ ...BEAM_EXAMPLES.continuous, section: { ...BEAM_EXAMPLES.continuous.section, shape: 'L' } }),
  cantilever: designBeam(BEAM_EXAMPLES.cantilever),
  doubly: designBeam({ ...beam, loads: { ...beam.loads, superimposedG: 30, qk: 25 } }),
  uplift: designBeam({ ...beam, loads: { superimposedG: 2, category: 'B', qk: 0, wk: -30 } }),
  shear: designBeam({ ...beam, clearSpans: [3000], section: { ...beam.section, bw: 250, h: 600 }, loads: { ...beam.loads, superimposedG: 140, qk: 70 } }),
};

describe('beam figures', () => {
  test.each(Object.entries(DESIGNS))('%s: every figure is valid XML, with no NaN, <use> or <pattern>', (_k, r) => {
    const figs = Object.values(groupFigures(r)).flat();
    expect(figs.length).toBeGreaterThan(6);
    for (const f of figs) {
      expect.soft(isXml(f.svg), f.title).toBe(true);
      expect.soft(f.svg, f.title).not.toMatch(/NaN|Infinity|<use|<pattern/);
    }
  });

  test('which figures each group shows', () => {
    const f = groupFigures(tee);
    expect(f.actions.map((x) => x.title)).toEqual(['Loading and supports']);
    expect(f.analysis.map((x) => x.title)).toEqual(['Effective span', 'Bending moment diagram', 'Shear force diagram']);
    expect(f.section.map((x) => x.title)).toEqual(['Effective flange width (EN 1992-1-1 Figure 5.3)']);
    expect(f['bending-span-1'].map((x) => x.title)).toEqual(['Bending moment diagram', 'Stress block, strains and forces']);
    expect(f['bending-support-B'].map((x) => x.title)).toEqual(['Bending moment diagram', 'Stress block, strains and forces']);
    expect(f.shear.map((x) => x.title)).toEqual(['Shear force diagram', 'Truss model for the links']);
    expect(f.detailing.map((x) => x.title)).toEqual(['Reinforcement detail', ...tee.sections.map((s) => `Cross-section: ${s.name}`)]);
  });

  test('moments and shears are per member', () => {
    const f = groupFigures(single);
    expect(f['bending-span-1'][0].svg).toContain('kNm');
    expect(f['bending-span-1'][0].svg).not.toContain('kNm/m');
    expect(f.shear[0].svg).not.toContain('kN/m');
    expect(f.actions[0].svg).toMatch(/w_d.*kN\/m/);
    expect(f.actions[0].svg).not.toContain('kN/m²');
  });

  test('the T-beam span section: b_eff, b_w, h_f, one disc per bar, the bar marks and the links', () => {
    const s = tee.sections.find((x) => x.name === 'Span 1')!;
    const svg = beamSectionSvg(s, tee.layout.cnom, tee.layout.links[0]);
    expect(plain(svg)).toContain(`beff = ${Math.round(s.section.beff)}`);
    expect(plain(svg)).toContain('bw = 300');
    expect(plain(svg)).toContain('hf = 150');
    expect(discs(svg)).toBe(s.bars.n + s.comp.n);
    expect(svg).toContain(`${s.bars.n}H${s.bars.dia} B`);
    expect(svg).toContain(`${s.comp.n}H${s.comp.dia} T`);
    const l = tee.layout.links[0];
    expect(svg).toContain(`H${l.dia} @ ${l.spacing}, ${l.legs} legs`);
  });

  test('a support section of a T-beam: top bars in tension, the flange shown broken', () => {
    const s = tee.sections.find((x) => x.name === 'Support B')!;
    const svg = beamSectionSvg(s, tee.layout.cnom, tee.layout.links[0]);
    expect(svg).toContain(`${s.bars.n}H${s.bars.dia} T`);
    expect(svg).toContain('flange in tension');
  });

  test('two layers of bars are drawn in two rows', () => {
    const r = DESIGNS.doubly;
    const s = r.sections.find((x) => x.name === 'Span 1')!;
    const svg = beamSectionSvg(s, r.layout.cnom, r.layout.links[0]);
    expect(discs(svg)).toBe(s.bars.n + s.comp.n);
    if (s.bars.layers === 2) expect(svg).toContain('2 layers');
  });

  test('the doubly reinforced stress block shows the compression steel force', () => {
    const f = groupFigures(DESIGNS.doubly);
    expect(plain(f['bending-span-1'].slice(-1)[0].svg)).toMatch(/Fsc = [\d.]+/);
  });

  test('the elevation labels the links of each span, the bottom bars and the top bars', () => {
    const svg = groupFigures(tee).detailing[0].svg;
    for (const l of tee.layout.links) expect(svg).toContain(`H${l.dia} @ ${l.spacing}`);
    expect(svg).toContain(`${tee.layout.bottom.n}H${tee.layout.bottom.dia} B`);
    for (const t of tee.layout.top) expect(svg).toContain(`${t.n}H${t.dia} T`);
    expect(svg).toContain('hangers');
  });

  test('the truss sketch shows θ from cot θ, z and the link spacing', () => {
    const svg = shearTrussSvg({ d: 450, z: 405, cotTheta: 2.5, spacing: 275, legs: 2, dia: 8 });
    expect(svg).toContain('θ = 21.8°');
    expect(svg).toContain('z = 405');
    expect(svg).toContain('s = 275');
    expect(isXml(svg)).toBe(true);
  });
});
