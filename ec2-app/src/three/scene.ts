// The 3D model and its labels for any member: the stage and the viewer call these.
import type { Group } from 'three';
import type { ColumnResult } from '../engine/column/types';
import type { MemberResult } from '../engine/member';
import { beamLabelSpecs, buildBeamScene } from './beamScene';
import { buildColumnScene, columnLabelSpecs } from './columnScene';
import { buildSlabScene, disposeScene, labelSpecs, type LabelSpec } from './slabScene';

export { disposeScene, type LabelSpec };

export function buildScene(r: MemberResult | ColumnResult, opts: { showLoads: boolean }): Group {
  if (r.kind === 'column') return buildColumnScene(r, opts);
  return r.kind === 'beam' ? buildBeamScene(r, opts) : buildSlabScene(r, opts);
}

/** The default 3D view direction: a long, slender beam is seen more from the side so it fills the picture; a column from low down. */
export const homeView = (r: MemberResult | ColumnResult): [number, number, number] =>
  r.kind === 'column' ? [0.62, 0.32, 1] : r.kind === 'beam' ? [0.22, 0.42, 1] : [0.55, 0.62, 1];

export function sceneLabels(r: MemberResult | ColumnResult): LabelSpec[] {
  if (r.kind === 'column') return columnLabelSpecs(r);
  return r.kind === 'beam' ? beamLabelSpecs(r) : labelSpecs(r);
}
