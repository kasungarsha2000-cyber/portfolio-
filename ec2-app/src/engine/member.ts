// Every member type the studio designs, for the code that draws or reports any of them.
import type { BeamResult } from './beam/types';
import type { SlabResult } from './slab/types';

export type MemberResult = SlabResult | BeamResult;

/** Overall depth of the member, mm. */
export const memberDepth = (r: MemberResult): number => (r.kind === 'beam' ? r.layout.section.h : r.layout.h);
