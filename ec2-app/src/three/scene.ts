// The 3D model and its labels for any member: the stage and the viewer call these.
import type { Group } from 'three';
import type { MemberResult } from '../engine/member';
import { beamLabelSpecs, buildBeamScene } from './beamScene';
import { buildSlabScene, disposeScene, labelSpecs, type LabelSpec } from './slabScene';

export { disposeScene, type LabelSpec };

export function buildScene(r: MemberResult, opts: { showLoads: boolean }): Group {
  return r.kind === 'beam' ? buildBeamScene(r, opts) : buildSlabScene(r, opts);
}

/** The default 3D view direction: a long, slender beam is seen more from the side so it fills the picture. */
export const homeView = (r: MemberResult): [number, number, number] => (r.kind === 'beam' ? [0.22, 0.42, 1] : [0.55, 0.62, 1]);

export function sceneLabels(r: MemberResult): LabelSpec[] {
  return r.kind === 'beam' ? beamLabelSpecs(r) : labelSpecs(r);
}
