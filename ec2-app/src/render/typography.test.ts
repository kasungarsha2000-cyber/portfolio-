// Every note, title, warning and caption the tool can show reads with proper subscripts: no raw "_" left in plain text.
import { designBeam } from '../engine/beam/design';
import { designColumn } from '../engine/column/design';
import { COLUMN_EXAMPLES } from '../engine/column/examples';
import { BEAM_EXAMPLES } from '../engine/beam/examples';
import { designFooting } from '../engine/footing/design';
import { FOOTING_EXAMPLES } from '../engine/footing/examples';
import { customFrom } from '../engine/ndp/custom';
import { SRI_LANKA } from '../engine/ndp/sriLanka';
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../engine/slab/examples';
import { designOneWaySlab } from '../engine/slab/oneWay';
import { designTwoWaySlab } from '../engine/slab/twoWay';
import { groupFigures } from './figures';
import { richParts } from './richText';

const designs = [
  designOneWaySlab(EXAMPLES.singleSpan),
  designOneWaySlab(EXAMPLES.continuous),
  designOneWaySlab(EXAMPLES.cantilever),
  designOneWaySlab(EXAMPLES.canopy),
  designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000], delta: 0.85, na: 'recommended' }),
  designOneWaySlab({ ...EXAMPLES.singleSpan, expression: '6.10ab', fireCover: 30, loads: { ...EXAMPLES.singleSpan.loads, wk: 0.8 }, endFixityNotModelled: true }),
  designTwoWaySlab(TWO_WAY_EXAMPLE),
  designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 250, na: 'custom', customNa: customFrom(SRI_LANKA, 'X'), edges: { left: 'continuous', right: 'continuous', bottom: 'continuous', top: 'free' } }),
  designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 150, loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: -6 } }),
];

const beam = BEAM_EXAMPLES.single;
const beams = [
  designBeam(beam),
  designBeam(BEAM_EXAMPLES.continuous),
  designBeam({ ...BEAM_EXAMPLES.continuous, na: 'custom', customNa: customFrom(SRI_LANKA, 'X'), section: { ...BEAM_EXAMPLES.continuous.section, shape: 'L' } }),
  designBeam(BEAM_EXAMPLES.cantilever),
  designBeam({ ...beam, loads: { ...beam.loads, superimposedG: 30, qk: 25 } }),
  designBeam({ ...beam, clearSpans: [3000], section: { ...beam.section, bw: 250, h: 600 }, loads: { ...beam.loads, superimposedG: 140, qk: 70 } }),
  designBeam({ ...beam, section: { shape: 'rect', bw: 150, h: 600, hf: 0, b1: 0 }, loads: { superimposedG: 120, category: 'B', qk: 80, wk: null } }),
  designBeam({ ...beam, loads: { superimposedG: 2, category: 'B', qk: 0, wk: -30 }, endFixityNotModelled: true }),
  designBeam({ ...beam, clearSpans: [1000] }),
];

test('no beam text keeps a raw underscore', () => {
  const raw: string[] = [];
  const check = (t?: string) => {
    if (!t) return;
    const plain = richParts(t).filter((p) => !p.sub).map((p) => p.text).join('');
    if (plain.includes('_')) raw.push(t);
  };
  for (const r of beams) {
    r.groups.forEach((g) => { check(g.title); g.steps.forEach((s) => { check(s.title); check(s.note); }); });
    r.checks.forEach((c) => check(c.title));
    r.warnings.forEach(check);
    check(r.message);
    Object.values(groupFigures(r)).flat().forEach((f) => { check(f.title); check(f.caption); });
  }
  expect([...new Set(raw)]).toEqual([]);
});

test('no text shown on screen or in the PDF keeps a raw underscore', () => {
  const raw: string[] = [];
  const check = (t?: string) => {
    if (!t) return;
    const plain = richParts(t).filter((p) => !p.sub).map((p) => p.text).join('');
    if (plain.includes('_')) raw.push(t);
  };
  for (const r of designs) {
    r.groups.forEach((g) => { check(g.title); g.steps.forEach((s) => { check(s.title); check(s.note); }); });
    r.checks.forEach((c) => check(c.title));
    r.warnings.forEach(check);
    check(r.message);
    Object.values(groupFigures(r)).flat().forEach((f) => { check(f.title); check(f.caption); });
  }
  expect([...new Set(raw)]).toEqual([]);
});

test('no column text keeps a raw underscore', () => {
  const col = COLUMN_EXAMPLES;
  const columns = [
    designColumn(col.braced), designColumn(col.characteristic), designColumn(col.slender), designColumn(col.unbraced), designColumn(col.biaxial),
    designColumn({ ...col.braced, na: 'custom', customNa: customFrom(SRI_LANKA, 'X'), b: 400, h: 600, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } }),
    designColumn({ ...col.slender, NEd: 20000 }),
    designColumn({ ...col.braced, restraint: { z: { mode: 'k', braced: false, k1: 0.05, k2: 2 }, y: { mode: 'figure', case: 'c' } } }),
  ];
  const raw: string[] = [];
  const check = (t?: string) => {
    if (!t) return;
    const plain = richParts(t).filter((p) => !p.sub).map((p) => p.text).join('');
    if (plain.includes('_')) raw.push(t);
  };
  for (const r of columns) {
    r.groups.forEach((g) => { check(g.title); g.steps.forEach((s) => { check(s.title); check(s.note); }); });
    r.checks.forEach((c) => check(c.title));
    r.warnings.forEach(check);
    check(r.message);
    Object.values(groupFigures(r)).flat().forEach((f) => { check(f.title); check(f.caption); });
  }
  expect([...new Set(raw)]).toEqual([]);
});

test('no footing text keeps a raw underscore', () => {
  const ft = FOOTING_EXAMPLES;
  const footings = [
    designFooting(ft.pad), designFooting(ft.padMoment), designFooting(ft.strip),
    designFooting({ ...ft.padMoment, na: 'recommended', cast: 'soil', loads: { ...ft.padMoment.loads, expression: '6.10ab', moments: { gx: 40, qx: 20, gy: 20, qy: 10 } } }),
    designFooting({ ...ft.pad, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
    designFooting({ ...ft.pad, h: 300 }),
    designFooting({ ...ft.pad, sigmaRd: 150 }),
    designFooting({ ...ft.pad, bars: { mode: 'manual', diaX: 25, sX: 200, diaY: 25, sY: 200 } }),
    designFooting({ ...ft.strip, h: 200, sigmaRd: 2000, B: 3000, loads: { ...ft.strip.loads, Gk: 900, Qk: 400 } }),
  ];
  const raw: string[] = [];
  const check = (t?: string) => {
    if (!t) return;
    const plain = richParts(t).filter((p) => !p.sub).map((p) => p.text).join('');
    if (plain.includes('_')) raw.push(t);
  };
  for (const r of footings) {
    r.groups.forEach((g) => { check(g.title); g.steps.forEach((s) => { check(s.title); check(s.note); }); });
    r.checks.forEach((c) => check(c.title));
    r.warnings.forEach(check);
    check(r.message);
  }
  expect([...new Set(raw)]).toEqual([]);
});
