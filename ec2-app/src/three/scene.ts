// The 3D model and its labels for any member: the stage and the viewer call these.
import type { Group } from 'three';
import type { MemberResult } from '../engine/member';
import { beamLabelSpecs, buildBeamScene } from './beamScene';
import { buildSlabScene, disposeScene, labelSpecs, type LabelSpec } from './slabScene';

export { disposeScene, type LabelSpec };

export function buildScene(r: MemberResult, opts: { showLoads: boolean }): Group {
  return r.kind === 'beam' ? buildBeamScene(r, opts) : buildSlabScene(r, opts);
}

export function sceneLabels(r: MemberResult): LabelSpec[] {
  return r.kind === 'beam' ? beamLabelSpecs(r) : labelSpecs(r);
}
