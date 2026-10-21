// Every member type the studio designs, for the code that draws or reports any of them.
import type { BeamResult } from './beam/types';
import type { ColumnResult } from './column/types';
import type { SlabResult } from './slab/types';

export type MemberResult = SlabResult | BeamResult | ColumnResult;

/** Overall depth of the member, mm (a column's h). */
export const memberDepth = (r: MemberResult): number => (r.kind === 'beam' ? r.layout.section.h : r.layout.h);

/** The largest dimension of the model, mm: spans plus depth, or a column's height. */
export const memberExtent = (r: MemberResult): number =>
  r.kind === 'column' ? r.layout.l + r.layout.h : r.layout.spans.reduce((a, s) => a + s, 0) + memberDepth(r);
