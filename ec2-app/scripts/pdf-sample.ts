// Dev aid: build the calc-sheet PDF in Node for a few designs and write them to the folder given as the first argument.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { designBeam } from '../src/engine/beam/design';
import { BEAM_EXAMPLES } from '../src/engine/beam/examples';
import { designColumn } from '../src/engine/column/design';
import { COLUMN_EXAMPLES } from '../src/engine/column/examples';
import { customFrom } from '../src/engine/ndp/custom';
import { RECOMMENDED } from '../src/engine/ndp/recommended';
import { EXAMPLES, TWO_WAY_EXAMPLE } from '../src/engine/slab/examples';
import { designOneWaySlab } from '../src/engine/slab/oneWay';
import { designTwoWaySlab } from '../src/engine/slab/twoWay';
import { buildDocDefinition, vfsFromSource } from '../src/pdf/calcSheet';
import { texToSvg } from '../src/render/tex';

const require = createRequire(import.meta.url);
const pdfMake = require('pdfmake/build/pdfmake.js');
pdfMake.vfs = vfsFromSource(readFileSync(require.resolve('pdfmake/build/vfs_fonts.js'), 'utf8'));
const logo = readFileSync(new URL('../../images/logo/ks-logo-green-black.svg', import.meta.url), 'utf8');
const out = process.argv[2];

const only = process.argv[3];
const all = {
  single: designOneWaySlab(EXAMPLES.singleSpan),
  continuous: designOneWaySlab(EXAMPLES.continuous),
  custom: designOneWaySlab({ ...EXAMPLES.singleSpan, na: 'custom', customNa: { ...customFrom(RECOMMENDED, 'Sample NA'), gammaC: 1.4 } }),
  twoway: designTwoWaySlab({ ...TWO_WAY_EXAMPLE, h: 250, edges: { left: 'continuous', right: 'simple', bottom: 'continuous', top: 'simple' } }),
  'beam-single': designBeam(BEAM_EXAMPLES.single),
  'beam-tee': designBeam(BEAM_EXAMPLES.continuous),
  'beam-doubly': designBeam({ ...BEAM_EXAMPLES.single, loads: { ...BEAM_EXAMPLES.single.loads, superimposedG: 30, qk: 25 } }),
  'column-braced': designColumn(COLUMN_EXAMPLES.braced),
  'column-slender': designColumn(COLUMN_EXAMPLES.slender),
};
const designs = Object.fromEntries(Object.entries(all).filter(([k]) => !only || k.startsWith(only)));
for (const [name, r] of Object.entries(designs)) {
  const def = buildDocDefinition(r, { project: 'Sample', student: 'A. Student', date: '2026-10-20' }, { logoSvg: logo, tex: texToSvg });
  await new Promise<void>((resolve, reject) => {
    try {
      pdfMake.createPdf(def).getBuffer((buf: Uint8Array) => { writeFileSync(`${out}/${name}.pdf`, buf); resolve(); });
    } catch (e) { reject(e); }
  });
  console.log('written', name);
}
