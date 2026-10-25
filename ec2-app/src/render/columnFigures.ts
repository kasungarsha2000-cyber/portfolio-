// The sketches of a column design, each after the step it illustrates; the reinforcement drawings close the detailing.
import type { ColumnResult } from '../engine/column/types';
import type { GroupFigure } from './figures';
import { biaxialSvg, effectiveLengthSvg, interactionSvg, momentSketchSvg } from './svg/columnCharts';
import { columnElevationSvg, columnSectionSvg } from './svg/columnSection';

const CAP_L0 = 'The buckled shape between the end restraints; l₀ is the length of the equivalent pin-ended column.';
const CAP_M = 'First order moments with the imperfection N_Ed·e_i (blue) and, for a slender column, with the nominal second order moment M₂ (green).';
const CAP_NM = 'Every pair (M, N) inside the green line is carried by the section; M_Rd is read at N_Ed.';
const CAP_BIAX = 'The two uniaxial ratios combined with the exponent a; the point must lie inside the curve.';
const CAP_SECTION = 'Drawn to scale: the link with c_nom to its outer face, the bars inside it, cross-ties where a bar is more than 150 mm from a held bar.';
const CAP_ELEV = 'Starter bars lap with the column bars above the floor below; links are closed up near both floors and over the lap.';

export function columnFigures(r: ColumnResult): Record<string, GroupFigure[]> {
  const out: Record<string, GroupFigure[]> = {};
  if (!r.axes || r.layout.bars.n === 0) return out;
  const NEd = r.actions.NEd;
  for (const ax of ['z', 'y'] as const) {
    const a = r.axes[ax];
    out[`slenderness-${ax}`] = [{ title: `Effective length about ${ax}`, svg: effectiveLengthSvg({ l: r.input.l, l0: a.l0, restraint: r.input.restraint[ax], axis: ax, braced: a.braced }), caption: CAP_L0, after: `l0-${ax}` }];
    out[`moment-${ax}`] = [{ title: `Moments along the column about ${ax}`, svg: momentSketchSvg(a, r.actions.moments[ax]), caption: CAP_M, after: `MEd-${ax}` }];
    if (a.curve.length) out[`resistance-${ax}`] = [{ title: `N–M interaction about ${ax}`, svg: interactionSvg(a, NEd), caption: CAP_NM, after: `MRd-${ax}` }];
  }
  if (r.biaxial?.needed && r.axes.z.MRd > 0 && r.axes.y.MRd > 0) {
    const b = r.biaxial;
    out.biaxial = [{ title: 'Biaxial interaction (5.39)', svg: biaxialSvg({ a: b.a, x: b.Mz / r.axes.z.MRd, y: b.My / r.axes.y.MRd }), caption: CAP_BIAX, after: 'biax-check' }];
  }
  out.detailing = [
    { title: 'Cross-section', svg: columnSectionSvg(r), caption: CAP_SECTION },
    { title: 'Elevation', svg: columnElevationSvg(r), caption: CAP_ELEV },
  ];
  return out;
}
