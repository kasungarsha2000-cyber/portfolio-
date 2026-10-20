// Every note, title, warning and caption the tool can show reads with proper subscripts: no raw "_" left in plain text.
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
