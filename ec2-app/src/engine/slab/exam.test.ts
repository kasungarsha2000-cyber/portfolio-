// The calc sheet reads like an exam answer: one equation per working, each combined expression solved term by term.
import { splitRelations, workingRows } from '../../render/working';
import type { Step, Working } from '../report/types';
import { EXAMPLES, TWO_WAY_EXAMPLE } from './examples';
import { designOneWaySlab } from './oneWay';
import { designTwoWaySlab } from './twoWay';
import { designBeam } from '../beam/design';
import { BEAM_EXAMPLES } from '../beam/examples';
import type { StepGroup } from '../report/types';
import { designColumn } from '../column/design';
import { COLUMN_EXAMPLES } from '../column/examples';
import { designFooting } from '../footing/design';
import { FOOTING_EXAMPLES } from '../footing/examples';
import { customFrom } from '../ndp/custom';
import { SRI_LANKA } from '../ndp/sriLanka';

const one = EXAMPLES.singleSpan;
const beam = BEAM_EXAMPLES.single;
const col = COLUMN_EXAMPLES;
const COLUMNS: [string, { groups: StepGroup[] }][] = [
  ['column, braced', designColumn(col.braced)],
  ['column, characteristic loads (6.10)', designColumn(col.characteristic)],
  ['column, characteristic loads (6.10a/b)', designColumn({ ...col.characteristic, loading: { ...(col.characteristic.loading as Extract<NonNullable<typeof col.characteristic.loading>, { mode: 'characteristic' }>), expression: '6.10ab' } })],
  ['column, slender', designColumn(col.slender)],
  ['column, unbraced', designColumn(col.unbraced)],
  ['column, biaxial', designColumn(col.biaxial)],
  ['column, recommended values, short', designColumn({ ...col.braced, na: 'recommended', l: 2500 })],
  ['column, custom NA, manual bars with ties', designColumn({ ...col.braced, na: 'custom', customNa: customFrom(SRI_LANKA, 'X'), b: 400, h: 600, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } })],
  ['column, overloaded', designColumn({ ...col.slender, NEd: 20000 })],
  ['column, H40 bars, raised cover', designColumn({ ...col.unbraced, NEd: 3000, moments: { z: { top: 400, bottom: 0 }, y: { top: 0, bottom: 0 } } })],
];
const ft = FOOTING_EXAMPLES;
const FOOTINGS: [string, { groups: StepGroup[] }][] = [
  ['footing, square pad', designFooting(ft.pad)],
  ['footing, pad with a moment', designFooting(ft.padMoment)],
  ['footing, strip', designFooting(ft.strip)],
  ['footing, pad, moments both ways, 6.10a/b, against soil, recommended values', designFooting({ ...ft.padMoment, na: 'recommended', cast: 'soil', loads: { ...ft.padMoment.loads, expression: '6.10ab', moments: { gx: 40, qx: 20, gy: 20, qy: 10 } } })],
  ['footing, pad, custom NA', designFooting({ ...ft.pad, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') })],
  ['footing, thin pad failing punching', designFooting({ ...ft.pad, h: 300 })],
  ['footing, manual bars failing anchorage', designFooting({ ...ft.pad, bars: { mode: 'manual', diaX: 25, sX: 200, diaY: 25, sY: 200 } })],
  ['footing, strip too thin to bend', designFooting({ ...ft.strip, h: 200, sigmaRd: 2000, B: 3000, loads: { ...ft.strip.loads, Gk: 900, Qk: 400 } })],
];
const DESIGNS: [string, { groups: StepGroup[] }][] = [
  ...FOOTINGS,
  ...COLUMNS,
  ['beam, single span', designBeam(beam)],
  ['beam, continuous T', designBeam(BEAM_EXAMPLES.continuous)],
  ['beam, continuous L, recommended values, δ = 0.85', designBeam({ ...BEAM_EXAMPLES.continuous, na: 'recommended', delta: 0.85, section: { ...BEAM_EXAMPLES.continuous.section, shape: 'L' } })],
  ['beam, cantilever', designBeam(BEAM_EXAMPLES.cantilever)],
  ['beam, doubly reinforced', designBeam({ ...beam, loads: { ...beam.loads, superimposedG: 30, qk: 25 } })],
  ['beam, high shear (cot θ < 2.5)', designBeam({ ...beam, clearSpans: [3000], section: { ...beam.section, bw: 250, h: 600 }, loads: { ...beam.loads, superimposedG: 140, qk: 70 } })],
  ['beam, wind uplift', designBeam({ ...beam, loads: { superimposedG: 2, category: 'B', qk: 0, wk: -30 } })],
  ['beam, ends cast with supports, 6.10a/b', designBeam({ ...beam, endFixityNotModelled: true, expression: '6.10ab' })],
  ['single span', designOneWaySlab(one)],
  ['continuous', designOneWaySlab(EXAMPLES.continuous)],
  ['continuous, δ = 0.85, recommended values', designOneWaySlab({ ...EXAMPLES.continuous, na: 'recommended', delta: 0.85 })],
  ['continuous, h = 300, 7 m spans (crack calculation)', designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] })],
  ['cantilever', designOneWaySlab(EXAMPLES.cantilever)],
  ['canopy with uplift', designOneWaySlab(EXAMPLES.canopy)],
  ['single span, wind down, 6.10a/b, fire cover', designOneWaySlab({ ...one, expression: '6.10ab', fireCover: 30, loads: { ...one.loads, wk: 0.8 } })],
  ['single span, d > 200 (k not capped)', designOneWaySlab({ ...one, h: 260, clearSpans: [6000] })],
  ['two-way, simply supported', designTwoWaySlab(TWO_WAY_EXAMPLE)],
  ['two-way, continuous edges, h = 250', designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 250, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'simple' } })],
  ['two-way, free edge', designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'continuous', bottom: 'continuous', top: 'free' } })],
];

const workings = (s: Step): Working[] => [...(s.parts ?? []), s, ...(s.compare ? [s.compare] : [])];
const texts = (w: Working) => [w.latexSymbolic, w.latexSubstituted].filter((t): t is string => !!t);
const norm = (t: string) => t.replace(/\\[,;:! ]|\s+/g, '');

/** the arguments of every \max / \min in a TeX string */
function maxMinArgs(tex: string): string[][] {
  const out: string[][] = [];
  const re = /\\(max|min)\s*(\\left)?\s*(\(|\\\{|\[)/g;
  for (let m = re.exec(tex); m; m = re.exec(tex)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    let end = tex.length;
    while (i < tex.length) {
      let step = 1;
      let delta = 0;
      if (tex.startsWith('\\{', i)) { delta = 1; step = 2; }
      else if (tex.startsWith('\\}', i)) { delta = -1; step = 2; }
      else if (tex.startsWith('\\left', i)) step = 5;
      else if (tex.startsWith('\\right', i)) step = 6;
      else if ('([{'.includes(tex[i])) delta = 1;
      else if (')]}'.includes(tex[i])) delta = -1;
      depth += delta;
      if (depth === 0) { end = tex.startsWith('\\right', i - 6) ? i - 6 : i; break; }
      i += step;
    }
    out.push(tex.slice(start, end).split(';').map((a) => a.replace(/\\[,;: ]|\\text\{[^}]*\}|\\mathrm\{[^}]*\}|\s+/g, '')));
  }
  return out;
}

describe.each(DESIGNS)('%s: exam-style working', (_name, r) => {
  const steps = r.groups.flatMap((g) => g.steps.map((s) => ({ g: g.id, s })));

  test('the design runs', () => {
    expect(r.groups.length).toBeGreaterThan(4);
  });

  test('no line holds two equations (",\\quad") or an implication', () => {
    for (const { g, s } of steps)
      for (const w of workings(s))
        for (const t of texts(w)) {
          expect.soft(t, `${g}/${s.id}`).not.toMatch(/,\s*\\quad/);
          expect.soft(t, `${g}/${s.id}`).not.toContain('\\Rightarrow');
        }
  });

  test('a max or min is finally taken of numbers already worked out', () => {
    for (const { g, s } of steps)
      for (const w of workings(s)) {
        const last = w.latexSubstituted ? maxMinArgs(w.latexSubstituted).slice(-1)[0] : undefined;
        for (const a of last ?? []) expect.soft(a, `${g}/${s.id}: ${w.latexSubstituted}`).toMatch(/^-?\d+(\.\d+)?$/);
      }
  });

  test('the numbers continue the formula of the same quantity, and the chain ends in its result', () => {
    for (const { g, s } of steps)
      for (const w of workings(s)) {
        const sym = w.latexSymbolic ? splitRelations(w.latexSymbolic) : null;
        const sub = w.latexSubstituted ? splitRelations(w.latexSubstituted) : null;
        if (sym?.rels[0]?.rel === '=' && sub?.rels[0]?.rel === '=') expect.soft(norm(sub.lhs), `${g}/${s.id}`).toBe(norm(sym.lhs));
        if (w.result && !w.result.symbol.startsWith('\\text') && (sym || sub)) {
          const lhs = (sym ?? sub)!.lhs;
          if ((sym ?? sub)!.rels[0]?.rel === '=') expect.soft(norm(lhs), `${g}/${s.id}`).toBe(norm(w.result.symbol));
        }
      }
  });

  test('every working of a step with a result ends in a row that shows it', () => {
    for (const { g, s } of steps) {
      if (!s.result) continue;
      const main = workingRows({ latexSymbolic: s.latexSymbolic, latexSubstituted: s.latexSubstituted, result: s.result })[0];
      expect.soft(main.slice(-1)[0]!.rel, `${g}/${s.id}`).toBe('=');
    }
  });
});

describe('combined expressions are solved term by term', () => {
  const r = designOneWaySlab(one);
  const find = (id: string) => r.groups.flatMap((g) => g.steps).find((s) => s.id === id)!;

  test('A_s,min: each expression of 9.1N separately, then the larger', () => {
    const s = find('AsMin');
    expect(s.parts!.map((p) => p.result!.symbol)).toEqual(['A_{s,min,1}', 'A_{s,min,2}']);
    expect(s.parts![0].latexSubstituted).toContain('\\dfrac{2.896}{500}');
    expect(s.latexSubstituted).toMatch(/^A_\{s,min\} = \\max\(\d+\.\d;\\ \d+\.\d\)$/);
  });

  test('V_Rd,c: v_Rd,c from 6.2.a first, then the larger of it and v_min', () => {
    const s = find('VRdc');
    expect(s.parts!.map((p) => p.result!.symbol)).toContain('v_{Rd,c}');
    expect(s.latexSubstituted).toContain('\\max(');
  });

  test('k for d < 200 mm: the value, the comparison with 2.0, then ∴ k = 2.000', () => {
    const rows = workingRows(find('k'))[0];
    expect(rows.slice(-2)[0]!.rel).toBe('>');
    expect(rows.slice(-1)[0]).toEqual({ lhs: '\\therefore\\ k', rel: '=', rhs: '2.000' });
  });

  test('bending groups show the effective depth d = h − c_nom − φ/2', () => {
    const g = r.groups.find((x) => x.id === 'bending-span-1')!;
    const d = g.steps.find((x) => x.id === 'd')!;
    expect(d.latexSymbolic).toBe('d = h - c_{nom} - \\phi/2');
    expect(d.latexSubstituted).toBe('d = 175 - 20 - 10/2');
    expect(d.result!.value).toBe(150);
  });

  test('bending groups check that the steel yields (ε_s ≥ ε_yd)', () => {
    const g = r.groups.find((x) => x.id === 'bending-span-1')!;
    const eps = g.steps.find((x) => x.id === 'steel-strain')!;
    expect(eps.compare!.latexSymbolic).toBe('\\varepsilon_s \\ge \\varepsilon_{yd}');
    expect(eps.status).toBe('pass');
  });
});
