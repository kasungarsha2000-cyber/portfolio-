// Dev aid: every calc-sheet figure for a few designs on one page (written to the path given as the first argument).
import { writeFileSync } from 'node:fs';
import { designBeam } from '../src/engine/beam/design';
import { BEAM_EXAMPLES } from '../src/engine/beam/examples';
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../src/engine/slab/examples';
import { designOneWaySlab } from '../src/engine/slab/oneWay';
import { designTwoWaySlab } from '../src/engine/slab/twoWay';
import { groupFigures } from '../src/render/figures';
import { designColumn } from '../src/engine/column/design';
import { COLUMN_EXAMPLES } from '../src/engine/column/examples';
import { beamSectionSvg } from '../src/render/svg/beamSection';
import { interactionSvg } from '../src/render/svg/columnCharts';
import { columnElevationSvg, columnSectionSvg } from '../src/render/svg/columnSection';
import { diagramSvg } from '../src/render/svg/diagrams';
import { sectionSvg } from '../src/render/svg/section';
import { utilisationSvg } from '../src/render/svg/utilisation';

const designs = [
  ['Single span', designOneWaySlab(EXAMPLES.singleSpan)],
  ['Continuous', designOneWaySlab(EXAMPLES.continuous)],
  ['Cantilever', designOneWaySlab(EXAMPLES.cantilever)],
  ['Continuous h = 300, 7 m', designOneWaySlab({ ...EXAMPLES.continuous, h: 300, clearSpans: [7000, 7000, 7000] })],
  ['Two-way', designTwoWaySlab({ ...TWO_WAY_EXAMPLE, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'simple' } })],
] as const;
const beams = [
  ['Beam: single span', designBeam(BEAM_EXAMPLES.single)],
  ['Beam: continuous T', designBeam(BEAM_EXAMPLES.continuous)],
  ['Beam: cantilever', designBeam(BEAM_EXAMPLES.cantilever)],
  ['Beam: doubly reinforced', designBeam({ ...BEAM_EXAMPLES.single, loads: { ...BEAM_EXAMPLES.single.loads, superimposedG: 30, qk: 25 } })],
  ['Beam: L, high shear', designBeam({ ...BEAM_EXAMPLES.continuous, section: { ...BEAM_EXAMPLES.continuous.section, shape: 'L' }, clearSpans: [4000, 4000], supportWidths: [300, 300, 300], loads: { ...BEAM_EXAMPLES.single.loads, superimposedG: 90, qk: 50 } })],
] as const;

let html = '<!doctype html><meta charset="utf-8"><style>body{font-family:Arial;margin:24px;background:#f3f4f6}figure{background:#fff;margin:12px 0;padding:12px;display:inline-block;vertical-align:top}h2{margin-top:40px}</style>';
for (const [name, r] of designs) {
  html += `<h2>${name}</h2>`;
  for (const [g, figs] of Object.entries(groupFigures(r))) for (const f of figs) html += `<figure><figcaption>${g}: ${f.title}</figcaption>${f.svg}</figure>`;
  for (const s of r.sections) html += `<figure><figcaption>section</figcaption>${sectionSvg(s, r.layout.h, r.layout.cnom)}</figure>`;
  html += `<figure><figcaption>utilisation</figcaption>${utilisationSvg(r.checks)}</figure>`;
}
for (const [name, r] of beams) {
  html += `<h2>${name} — ${r.status}${r.message ? `: ${r.message}` : ''}</h2>`;
  for (const [g, figs] of Object.entries(groupFigures(r))) for (const f of figs) html += `<figure><figcaption>${g}: ${f.title}</figcaption>${f.svg}</figure>`;
  r.sections.forEach((s, i) => { html += `<figure><figcaption>section</figcaption>${beamSectionSvg(s, r.layout.cnom, r.layout.links[Math.min(i, r.layout.links.length - 1)])}</figure>`; });
}
const columns = [
  ['Column: braced, characteristic loads', designColumn(COLUMN_EXAMPLES.characteristic)],
  ['Column: slender', designColumn(COLUMN_EXAMPLES.slender)],
  ['Column: biaxial', designColumn(COLUMN_EXAMPLES.biaxial)],
] as const;
for (const [name, r] of columns) {
  html += `<h2>${name} — ${r.status}${r.message ? `: ${r.message}` : ''}</h2>`;
  html += `<figure><figcaption>model: section</figcaption>${columnSectionSvg(r)}</figure><figure><figcaption>model: elevation</figcaption>${columnElevationSvg(r)}</figure>`;
  if (r.axes) html += `<figure><figcaption>results: interaction z</figcaption>${interactionSvg(r.axes.z, r.actions.NEd)}</figure>`;
  for (const [g, figs] of Object.entries(groupFigures(r))) for (const f of figs) html += `<figure><figcaption>${g}: ${f.title}</figcaption>${f.svg}</figure>`;
}
// the result diagrams as the page draws them
for (const [name, r] of [...designs, ...beams]) {
  if (!r.envelope) continue;
  html += `<h2>Diagrams: ${name}</h2>`;
  for (const mv of ['M', 'V'] as const) html += `<figure><figcaption>results: ${mv}</figcaption>${diagramSvg(r.envelope, mv, { width: 640, height: 320, ends: (r.input as { ends?: never }).ends, units: r.kind === 'beam' ? 'member' : 'strip' })}</figure>`;
}
writeFileSync(process.argv[2], html);
console.log('written', process.argv[2]);
