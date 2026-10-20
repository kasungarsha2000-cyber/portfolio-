import { BEAM_EXAMPLES } from './examples';
import { designBeam } from './design';
import type { BeamInput, BeamResult } from './types';

const finiteEverywhere = (r: BeamResult) =>
  r.groups.every((g) => g.steps.every((s) => [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])].every((w) => !w.result || Number.isFinite(w.result.value))));

describe('designBeam: the examples', () => {
  test.each(Object.entries(BEAM_EXAMPLES))('%s passes', (_k, ex) => {
    const r = designBeam(ex);
    expect(r.message).toBeUndefined();
    expect(r.status).toBe('pass');
    expect(finiteEverywhere(r)).toBe(true);
  });

  test('the single span: groups in order, links per span, bars named like 3H20', () => {
    const r = designBeam(BEAM_EXAMPLES.single);
    const ids = r.groups.map((g) => g.id);
    expect(ids.slice(0, 4)).toEqual(['materials', 'cover', 'actions', 'analysis']);
    expect(ids).toEqual(expect.arrayContaining(['bending-span-1', 'shear', 'deflection', 'cracking', 'detailing', 'limits']));
    expect(r.layout.links).toHaveLength(1);
    expect(r.layout.bottom.n).toBeGreaterThanOrEqual(2);
    const bars = r.groups.find((g) => g.id === 'bending-span-1')!.steps.find((s) => s.id === 'bars')!;
    expect(bars.result!.symbol).toMatch(/^\\text\{\d+H\d+\}$/);
    expect(r.checks.map((c) => c.id)).toEqual(expect.arrayContaining(['flexure-span-1', 'min-steel', 'shear', 'web-crushing', 'deflection', 'cracking', 'spacing']));
  });

  test('loads are line loads and moments are per member', () => {
    const r = designBeam(BEAM_EXAMPLES.single);
    const actions = r.groups.find((g) => g.id === 'actions')!.steps;
    expect(actions.find((s) => s.id === 'self-weight')!.result!.unit).toBe('kN/m');
    expect(actions.find((s) => s.id === 'Gk')!.result).toMatchObject({ value: 18.75, unit: 'kN/m' });
    const m = r.groups.find((g) => g.id === 'bending-span-1')!.steps.find((s) => s.id === 'MEd')!;
    expect(m.result!.unit).toBe('kNm');
  });
});

describe('designBeam: T-beams', () => {
  const r = designBeam(BEAM_EXAMPLES.continuous);

  test('sagging spans use b_eff, hogging supports use b_w', () => {
    const span1 = r.sections.find((s) => s.name === 'Span 1')!;
    const span2 = r.sections.find((s) => s.name === 'Span 2')!;
    const supB = r.sections.find((s) => s.name === 'Support B')!;
    // l_eff = 7000 + 150 + 150 = 7300; end span l0 = 0.85 × 7300 = 6205; b_eff,1 = 0.2 × 1350 + 620.5
    expect(span1.section.beff).toBeCloseTo(2 * (270 + 620.5) + 300, 6);
    expect(span2.section.beff).toBeLessThan(span1.section.beff);
    expect(supB.face).toBe('top');
    expect(supB.section.beff).toBe(300);
    expect(r.sections.map((s) => s.name)).toEqual(expect.arrayContaining(['Support B', 'Support C']));
  });

  test('the flange widths are worked in their own group', () => {
    expect(r.groups.find((g) => g.id === 'section')!.steps.map((s) => s.id)).toEqual(expect.arrayContaining(['beff-span-1', 'beff-span-2', 'beff-support-B']));
  });

  test('top bars at both interior supports, links in every span', () => {
    expect(r.layout.top.map((t) => t.atSupport)).toEqual([1, 2]);
    expect(r.layout.links).toHaveLength(3);
    for (const t of r.layout.top) expect(t.lengthLeft).toBeGreaterThan(0);
  });
});

describe('designBeam: special cases', () => {
  test('a heavily loaded single span is doubly reinforced', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, loads: { ...BEAM_EXAMPLES.single.loads, superimposedG: 30, qk: 25 } });
    const span = r.sections.find((s) => s.name === 'Span 1')!;
    expect(span.comp.used).toBe(true);
    expect(span.As2Req).toBeGreaterThan(0);
    expect(r.layout.topFull.n * Math.PI * r.layout.topFull.dia ** 2 / 4).toBeGreaterThanOrEqual(span.As2Req - 1e-6);
    expect(r.groups.find((g) => g.id === 'bending-span-1')!.steps.map((s) => s.id)).toEqual(expect.arrayContaining(['x-lim', 'M-lim', 'fsc', 'As2', 'comp-bars']));
    expect(finiteEverywhere(r)).toBe(true);
  });

  test('wind uplift on a light beam designs top steel for the span hogging', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, loads: { superimposedG: 2, category: 'B', qk: 0, wk: -30 } });
    expect(r.layout.topFull.reversal).toBe(true);
    expect(r.sections.some((s) => s.face === 'top' && /uplift/.test(s.name))).toBe(true);
    expect(r.groups.map((g) => g.id)).toContain('bending-top-reversal');
    expect(finiteEverywhere(r)).toBe(true);
  });

  test('ends cast with their supports get top steel for β1 × the span moment (Sri Lanka 0.3)', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, endFixityNotModelled: true });
    const span = r.sections.find((s) => s.name === 'Span 1')!;
    const a = r.sections.find((s) => s.name === 'Support A')!;
    expect(a.MEd).toBeCloseTo(0.3 * span.MEd, 6);
    expect(r.layout.top.map((t) => t.atSupport)).toEqual([0, 1]);
  });

  test('a deep beam is refused, never thrown', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, clearSpans: [1100] });
    expect(r.status).toBe('fail');
    expect(r.message).toContain('deep beam');
  });

  test('nonsense input comes back as a failed result', () => {
    const bad = { ...BEAM_EXAMPLES.single, section: { ...BEAM_EXAMPLES.single.section, bw: NaN } } as BeamInput;
    expect(() => designBeam(bad)).not.toThrow();
    expect(designBeam(bad).status).toBe('fail');
  });

  test('a web too thin for the shear fails on the struts, with no NaN', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, section: { shape: 'rect', bw: 150, h: 600, hf: 0, b1: 0 }, loads: { superimposedG: 120, category: 'B', qk: 80, wk: null } });
    expect(r.status).toBe('fail');
    expect(finiteEverywhere(r)).toBe(true);
  });

  test('manual bars and links are checked', () => {
    const r = designBeam({ ...BEAM_EXAMPLES.single, bars: { mode: 'manual', bottom: { n: 2, dia: 12 }, top: { n: 2, dia: 12 }, link: { dia: 8, legs: 2, spacing: 300 } } });
    expect(r.status).toBe('fail');
    expect(r.layout.bottom).toMatchObject({ n: 2, dia: 12 });
    expect(r.layout.links[0]).toEqual({ dia: 8, legs: 2, spacing: 300 });
  });

  test('a cantilever has top bars at the root and no bottom design moment', () => {
    const r = designBeam(BEAM_EXAMPLES.cantilever);
    expect(r.layout.top.map((t) => t.atSupport)).toEqual([0]);
    expect(r.layout.top[0].lengthRight).toBeGreaterThan(2000);
  });

  test('bars and effective depth that would flip between two arrangements still end with enough steel', () => {
    // 4H12 at d = 566 needs 401.5 mm², so 2H16 (402.1) is tried; at its d = 564 it needs 402.9 mm²
    const r = designBeam({
      ...BEAM_EXAMPLES.continuous, na: 'recommended', clearSpans: [5000, 7000, 5000, 6000], supportWidths: [300, 300, 300, 300, 300],
      ends: { left: 'fixed', right: 'pin' }, section: { shape: 'T', bw: 300, h: 600, hf: 150, b1: 1200 },
      loads: { superimposedG: 10, category: 'B', qk: 8, wk: null }, delta: 0.85, endFixityNotModelled: true,
    });
    for (const s of r.sections) expect.soft(s.AsProv, s.name).toBeGreaterThanOrEqual(s.AsReq - 1e-6);
    expect(r.status).toBe('pass');
  });

  test('the link spacing in the shear working is the spacing in the schedule and drawings (15φ applied in the design)', () => {
    for (const [bw, h, ln, g] of [[250, 400, 5000, 25], [250, 500, 6000, 25], [300, 400, 5000, 25]] as const) {
      const r = designBeam({ ...BEAM_EXAMPLES.single, clearSpans: [ln], section: { ...BEAM_EXAMPLES.single.section, bw, h }, loads: { ...BEAM_EXAMPLES.single.loads, superimposedG: g, qk: g * 0.8 } });
      const sym = r.groups.find((x) => x.id === 'shear')!.steps.find((s) => s.id === 'links')!.result!.symbol;
      expect(sym, `${bw}×${h}`).toContain(`@ ${r.layout.links[0].spacing},`);
    }
  });

  test('recommended values and a custom annex run', () => {
    expect(designBeam({ ...BEAM_EXAMPLES.continuous, na: 'recommended' }).status).toBe('pass');
  });
});
