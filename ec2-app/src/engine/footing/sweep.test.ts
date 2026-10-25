// Many footings, every one designed without a throw, a NaN or a pass that is not one.
import { designFooting } from './design';
import { FOOTING_EXAMPLES } from './examples';
import type { FootingInput } from './types';

const pad = FOOTING_EXAMPLES.pad;
const strip = FOOTING_EXAMPLES.strip;
const cases: [string, FootingInput][] = [];
for (const [L, B] of [[1500, 1500], [2400, 2400], [3000, 2000]])
  for (const h of [300, 500, 800])
    for (const [Gk, Qk] of [[400, 150], [1200, 500]])
      for (const [gx, qx, gy, qy] of [[0, 0, 0, 0], [40, 20, 0, 0], [30, 10, 20, 10]])
        for (const cast of ['blinding', 'soil'] as const)
          cases.push([`pad ${L}x${B} h${h} G${Gk} M${gx}/${gy} ${cast}`, { ...pad, L, B, h, cast, sigmaRd: 300, loads: { ...pad.loads, Gk, Qk, moments: { gx, qx, gy, qy } } }]);
for (const B of [800, 1500, 2500])
  for (const h of [250, 400, 600])
    for (const [Gk, Qk] of [[80, 30], [250, 100]])
      for (const [gx, qx] of [[0, 0], [10, 5]])
        cases.push([`strip B${B} h${h} G${Gk} M${gx}`, { ...strip, B, h, sigmaRd: 300, loads: { ...strip.loads, Gk, Qk, moments: { gx, qx, gy: 0, qy: 0 } } }]);

test(`${cases.length} footings: no throw, no NaN, every pass passes every check`, () => {
  let passes = 0;
  for (const [name, input] of cases) {
    const r = designFooting(input);
    expect(r.kind, name).toBe('footing');
    for (const c of r.checks) expect(Number.isFinite(c.utilisation), `${name}: ${c.id}`).toBe(true);
    for (const g of r.groups) for (const s of g.steps)
      for (const w of [s, ...(s.parts ?? []), ...(s.compare ? [s.compare] : [])])
        for (const t of [w.latexSymbolic, w.latexSubstituted, w.result && String(w.result.value)])
          if (t) expect(t, `${name}: ${g.id}/${s.id}`).not.toMatch(/NaN|Infinity/);
    if (r.status === 'pass') {
      passes++;
      expect(r.checks.every((c) => c.status === 'pass'), name).toBe(true);
      expect(r.layout.x.AsProv, name).toBeGreaterThan(0);
      expect(r.layout.y.AsProv, name).toBeGreaterThan(0);
      expect(r.pressure.sigmaMax, name).toBeLessThanOrEqual(300 + 1e-9);
    } else expect(r.message, name).toBeTruthy();
  }
  expect(passes).toBeGreaterThan(cases.length / 4);
}, 120000);
