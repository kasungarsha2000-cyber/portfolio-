import { EXAMPLES, TWO_WAY_EXAMPLE } from '../slab/examples';
import { designOneWaySlab } from '../slab/oneWay';
import { designTwoWaySlab } from '../slab/twoWay';
import { designBeam } from '../beam/design';
import { BEAM_EXAMPLES } from '../beam/examples';
import { customFrom } from '../ndp/custom';
import { SRI_LANKA } from '../ndp/sriLanka';
import { designColumn } from '../column/design';
import { COLUMN_EXAMPLES } from '../column/examples';
import { designFooting } from '../footing/design';
import { FOOTING_EXAMPLES } from '../footing/examples';
import { clauseNote, equationsOf } from './clauses';
import type { Check, Ref, StepGroup } from './types';

const beam = BEAM_EXAMPLES.single;
const col = COLUMN_EXAMPLES;
const ft = FOOTING_EXAMPLES;
const results: { groups: StepGroup[]; checks: Check[] }[] = [
  designFooting(ft.pad),
  designFooting(ft.padMoment),
  designFooting(ft.strip),
  designFooting({ ...ft.padMoment, na: 'recommended', cast: 'soil', loads: { ...ft.padMoment.loads, expression: '6.10ab', moments: { gx: 40, qx: 20, gy: 20, qy: 10 } } }),
  designFooting({ ...ft.pad, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
  designFooting({ ...ft.pad, h: 300 }),
  designFooting({ ...ft.pad, bars: { mode: 'manual', diaX: 25, sX: 200, diaY: 25, sY: 200 } }),
  designFooting({ ...ft.strip, h: 200, sigmaRd: 2000, B: 3000, loads: { ...ft.strip.loads, Gk: 900, Qk: 400 } }),
  designColumn(col.braced),
  designColumn(col.characteristic),
  designColumn({ ...col.characteristic, loading: { ...(col.characteristic.loading as Extract<NonNullable<typeof col.characteristic.loading>, { mode: 'characteristic' }>), expression: '6.10ab' } }),
  designColumn(col.slender),
  designColumn(col.unbraced),
  designColumn(col.biaxial),
  designColumn({ ...col.braced, na: 'recommended' }),
  designColumn({ ...col.braced, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
  designColumn({ ...col.slender, NEd: 20000 }),
  designColumn({ ...col.braced, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } }),
  designBeam(beam),
  designBeam(BEAM_EXAMPLES.continuous),
  designBeam({ ...BEAM_EXAMPLES.continuous, na: 'recommended', section: { ...BEAM_EXAMPLES.continuous.section, shape: 'L' } }),
  designBeam({ ...BEAM_EXAMPLES.continuous, na: 'custom', customNa: customFrom(SRI_LANKA, 'X') }),
  designBeam(BEAM_EXAMPLES.cantilever),
  designBeam({ ...beam, loads: { ...beam.loads, superimposedG: 30, qk: 25 } }),
  designBeam({ ...beam, clearSpans: [3000], section: { ...beam.section, bw: 250, h: 600 }, loads: { ...beam.loads, superimposedG: 140, qk: 70 } }),
  designBeam({ ...beam, section: { shape: 'rect', bw: 150, h: 600, hf: 0, b1: 0 }, loads: { superimposedG: 120, category: 'B', qk: 80, wk: null } }),
  designBeam({ ...beam, loads: { superimposedG: 2, category: 'B', qk: 0, wk: -30 }, endFixityNotModelled: true }),
  designOneWaySlab(EXAMPLES.singleSpan),
  designOneWaySlab({ ...EXAMPLES.singleSpan, endFixityNotModelled: true, h: 300, clearSpans: [7000], expression: '6.10ab' }),
  designOneWaySlab(EXAMPLES.continuous),
  designOneWaySlab({ ...EXAMPLES.continuous, slOption: 'b', delta: 0.85, na: 'recommended', loads: { ...EXAMPLES.continuous.loads, wk: 1 } }),
  designOneWaySlab(EXAMPLES.cantilever),
  designOneWaySlab(EXAMPLES.canopy),
  designOneWaySlab({ ...EXAMPLES.continuous, h: 150, loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: 1 } }),
  designOneWaySlab({ ...EXAMPLES.continuous, h: 150, loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: -6 } }),
  designTwoWaySlab(TWO_WAY_EXAMPLE),
  designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 250, edges: { left: 'continuous', right: 'continuous', bottom: 'simple', top: 'free' } }),
  designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 150, loads: { superimposedG: 0, category: 'H', qk: 0.4, partitions: 0, wk: -6 } }),
];

const refs: Ref[] = [];
for (const r of results) {
  for (const g of r.groups) for (const s of g.steps) {
    refs.push(...s.refs);
    if (s.ndp?.ref) refs.push(s.ndp.ref);
  }
  for (const c of r.checks) refs.push(...c.refs);
}

describe('clause popups', () => {
  test('every reference the calc sheet can show has a written summary', () => {
    const missing = refs.filter((r) => {
      const n = clauseNote(r);
      return !n.clause || ((r.table || r.figure || r.expression) && !n.item);
    });
    expect([...new Set(missing.map((r) => JSON.stringify(r)))]).toEqual([]);
  });

  test('a table reference gives the edition, the clause and the table, and no page number', () => {
    const n = clauseNote({ doc: 'EN1992-1-1', clause: '3.1.2', table: '3.1' });
    expect(n.heading).toBe('EN 1992-1-1:2004, clause 3.1.2, Table 3.1');
    expect(n.doc).toBe('EN 1992-1-1:2004');
    expect(n.where).toBe('Clause 3.1.2, Table 3.1');
    expect(n.item!.title).toContain('Table 3.1');
    expect(n).not.toHaveProperty('page');
  });

  test('an item with several relations lists one equation each', () => {
    expect(equationsOf(clauseNote({ doc: 'EN1992-1-1', clause: '3.1.2', table: '3.1' }).item)).toHaveLength(4);
    expect(equationsOf(clauseNote({ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression: '6.2.a' }).item)).toHaveLength(3);
    expect(equationsOf(clauseNote({ doc: 'EN1992-1-1', clause: '3.1.6(1)P', expression: '3.15' }).item)).toHaveLength(1);
    for (const r of refs) for (const t of equationsOf(clauseNote(r).item)) expect(t).not.toMatch(/,\s*\\quad/);
  });

  test('an unknown reference still gives a heading, without inventing a summary', () => {
    const n = clauseNote({ doc: 'EN1992-1-1', clause: '12.9.9' });
    expect(n.heading).toContain('12.9.9');
    expect(n.clause).toBeUndefined();
  });
});
