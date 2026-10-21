// Dev aid: writes every column figure of a few designs as separate .svg files into the folder given.
import { mkdirSync, writeFileSync } from 'node:fs';
import { designColumn } from '../src/engine/column/design';
import { COLUMN_EXAMPLES } from '../src/engine/column/examples';
import { groupFigures } from '../src/render/figures';

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const designs = {
  braced: designColumn(COLUMN_EXAMPLES.braced),
  slender: designColumn(COLUMN_EXAMPLES.slender),
  unbraced: designColumn(COLUMN_EXAMPLES.unbraced),
  ties: designColumn({ ...COLUMN_EXAMPLES.braced, b: 400, h: 600, bars: { mode: 'manual', dia: 20, nb: 3, nh: 4, link: { dia: 8, spacing: 250 } } }),
};
for (const [k, r] of Object.entries(designs))
  for (const [g, figs] of Object.entries(groupFigures(r)))
    figs.forEach((f, i) => writeFileSync(`${dir}/${k}-${g}-${i}.svg`, f.svg));
