// Many columns, every one designed without a throw, a NaN or a pass that is not one.
import { designColumn } from './design';
import { COLUMN_EXAMPLES } from './examples';
import type { AxisRestraint, ColumnInput } from './types';

const base = COLUMN_EXAMPLES.braced;
const sizes: [number, number][] = [[250, 250], [300, 400], [400, 400], [300, 600]];
const heights = [3000, 6000];
const forces = [300, 1500, 4000];
const momentSets = [
  { z: { top: 0, bottom: 0 }, y: { top: 0, bottom: 0 } },
  { z: { top: 50, bottom: 50 }, y: { top: 0, bottom: 0 } },
  { z: { top: 80, bottom: -60 }, y: { top: 30, bottom: 10 } },
];
const restraints: AxisRestraint[] = [{ mode: 'k', braced: true, k1: 0.5, k2: 0.5 }, { mode: 'figure', case: 'b' }];
const cases: [string, ColumnInput][] = [];
for (const [b, h] of sizes)
  for (const l of heights)
    for (const NEd of forces)
      for (const moments of momentSets)
        for (const r of restraints)
          cases.push([`${b}x${h} l${l} N${NEd} M${moments.z.top} ${r.mode === 'k' ? 'braced' : 'cantilever'}`, { ...base, b, h, l, NEd, moments, restraint: { z: r, y: r } }]);

test(`${cases.length} columns: no throw, no NaN, every pass has M_Rd ≥ M_Ed`, () => {
  let passes = 0;
  for (const [name, input] of cases) {
    const r = designColumn(input);
    expect(r.kind, name).toBe('column');
    for (const c of r.checks) expect(Number.isFinite(c.utilisation), `${name}: ${c.id}`).toBe(true);
    for (const g of r.groups) for (const s of g.steps) {
      for (const w of [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])])
        for (const t of [w.latexSymbolic, w.latexSubstituted, w.result && String(w.result.value)])
          if (t) expect(t, `${name}: ${g.id}/${s.id}`).not.toMatch(/NaN|Infinity/);
    }
    if (r.status === 'pass') {
      passes++;
      for (const ax of ['z', 'y'] as const) expect(r.axes![ax].MRd, `${name} ${ax}`).toBeGreaterThanOrEqual(r.axes![ax].MEd - 1);
      expect(r.layout.bars.AsProv, name).toBeGreaterThan(0);
    } else expect(r.message, name).toBeTruthy();
  }
  expect(passes).toBeGreaterThan(cases.length / 2);
}, 120000);
