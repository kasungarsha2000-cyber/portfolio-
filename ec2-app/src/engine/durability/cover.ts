// VE: EC2-T4.3N, EC2-T4.4N, EC2-4.1, EC2-4.2, EC2-T4.2
import { CONCRETE_CLASSES, type ConcreteClass } from '../materials/concrete';
import { ndpBadge } from '../ndp';
import type { Exposure, NdpProfile } from '../ndp/types';
import { step } from '../report/step';
import type { Calc, Ref, Step } from '../report/types';

/** Short paraphrases of Table 4.1 for labels. */
export const EXPOSURE_LABELS: Record<Exposure, string> = {
  X0: 'X0 — no risk of corrosion',
  XC1: 'XC1 — dry or permanently wet (carbonation)',
  XC2: 'XC2 — wet, rarely dry (carbonation)',
  XC3: 'XC3 — moderate humidity (carbonation)',
  XC4: 'XC4 — cyclic wet and dry (carbonation)',
  XD1: 'XD1 — moderate humidity (chlorides)',
  XD2: 'XD2 — wet, rarely dry (chlorides)',
  XD3: 'XD3 — cyclic wet and dry (chlorides)',
  XS1: 'XS1 — airborne salt (sea water)',
  XS2: 'XS2 — permanently submerged (sea water)',
  XS3: 'XS3 — tidal, splash and spray zones (sea water)',
};

// Table 4.3N: minimum strength class for the "strength class" reduction
const STRENGTH_THRESHOLD: Record<Exposure, ConcreteClass> = {
  X0: 'C30/37', XC1: 'C30/37', XC2: 'C35/45', XC3: 'C35/45', XC4: 'C40/50',
  XD1: 'C40/50', XD2: 'C40/50', XS1: 'C40/50', XD3: 'C45/55', XS2: 'C45/55', XS3: 'C45/55',
};

// Table 4.4N columns: X0 | XC1 | XC2/XC3 | XC4 | XD1/XS1 | XD2/XS2 | XD3/XS3
const COLUMN: Record<Exposure, number> = {
  X0: 0, XC1: 1, XC2: 2, XC3: 2, XC4: 3, XD1: 4, XS1: 4, XD2: 5, XS2: 5, XD3: 6, XS3: 6,
};
const CMIN_DUR: number[][] = [
  [10, 10, 10, 15, 20, 25, 30],
  [10, 10, 15, 20, 25, 30, 35],
  [10, 10, 20, 25, 30, 35, 40],
  [10, 15, 25, 30, 35, 40, 45],
  [15, 20, 30, 35, 40, 45, 50],
  [20, 25, 35, 40, 45, 50, 55],
];

const T43: Ref = { doc: 'EN1992-1-1', clause: '4.4.1.2(5)', table: '4.3N' };

export function structuralClass(a: {
  exposure: Exposure;
  workingLife: 50 | 100;
  cls: ConcreteClass;
  slabGeometry: boolean;
  qualityControl: boolean;
}): Calc<{ sClass: 1 | 2 | 3 | 4 | 5 | 6 }> {
  const notes: string[] = ['S4 for a 50-year design working life'];
  let s = 4;
  if (a.workingLife === 100) { s += 2; notes.push('+2 for a 100-year working life'); }
  const threshold = STRENGTH_THRESHOLD[a.exposure];
  if (CONCRETE_CLASSES.indexOf(a.cls) >= CONCRETE_CLASSES.indexOf(threshold)) {
    s -= 1; notes.push(`−1 because ${a.cls} ≥ ${threshold}`);
  }
  if (a.slabGeometry) { s -= 1; notes.push('−1 for slab geometry'); }
  if (a.qualityControl) { s -= 1; notes.push('−1 for special quality control'); }
  const sClass = Math.min(6, Math.max(1, s)) as 1 | 2 | 3 | 4 | 5 | 6;
  if (sClass !== s) notes.push(`limited to S${sClass}`);
  return {
    value: { sClass },
    steps: [step({
      id: 'structural-class', title: 'Structural class', refs: [T43],
      result: { symbol: '\\text{Structural class}', value: sClass, unit: '', digits: 0 },
      note: notes.join('; ') + '.',
    })],
  };
}

export function nominalCover(
  a: { exposure: Exposure; sClass: number; barDia: number; aggregateOver32: boolean; fireCover?: number },
  p: NdpProfile,
): Calc<{ cminB: number; cminDur: number; cmin: number; cnom: number }> {
  const cminB = a.barDia + (a.aggregateOver32 ? 5 : 0);
  const cminDur = CMIN_DUR[a.sClass - 1][COLUMN[a.exposure]];
  const durTerm = cminDur + p.deltaCdurGamma - p.deltaCdurSt - p.deltaCdurAdd;
  const cmin = Math.max(cminB, durTerm, 10);
  const cnomDur = cmin + p.deltaCdev;
  const cnom = Math.max(cnomDur, a.fireCover ?? 0);
  const steps: Step[] = [
    step({
      id: 'cminb', title: 'Minimum cover for bond', refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.2(3)', table: '4.2' }],
      latexSymbolic: 'c_{min,b} = \\phi' + (a.aggregateOver32 ? ' + 5' : ''),
      latexSubstituted: `c_{min,b} = ${a.barDia}` + (a.aggregateOver32 ? ' + 5' : ''),
      result: { symbol: 'c_{min,b}', value: cminB, unit: 'mm', digits: 0 },
    }),
    step({
      id: 'cmindur', title: 'Minimum cover for durability', refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.2(5)', table: '4.4N' }],
      result: { symbol: 'c_{min,dur}', value: cminDur, unit: 'mm', digits: 0 },
      note: `Exposure ${a.exposure}, structural class S${a.sClass}.`,
    }),
    step({
      id: 'cmin', title: 'Minimum cover', refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.2(2)P', expression: '4.2' }],
      latexSymbolic: 'c_{min} = \\max\\{c_{min,b};\\ c_{min,dur} + \\Delta c_{dur,\\gamma} - \\Delta c_{dur,st} - \\Delta c_{dur,add};\\ 10\\}',
      latexSubstituted: `c_{min} = \\max\\{${cminB};\\ ${cminDur} + ${p.deltaCdurGamma} - ${p.deltaCdurSt} - ${p.deltaCdurAdd};\\ 10\\} = \\max\\{${cminB};\\ ${durTerm};\\ 10\\}`,
      result: { symbol: 'c_{min}', value: cmin, unit: 'mm', digits: 0 },
      ndp: ndpBadge(p, 'deltaCdurGamma', '\\Delta c_{dur,\\gamma}', `${p.deltaCdurGamma} mm`),
    }),
    step({
      id: 'cnom', title: 'Nominal cover', refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.1(2)P', expression: '4.1' }],
      latexSymbolic: 'c_{nom} = c_{min} + \\Delta c_{dev}',
      latexSubstituted: `c_{nom} = ${cmin} + ${p.deltaCdev}`,
      result: { symbol: 'c_{nom}', value: cnomDur, unit: 'mm', digits: 0 },
      ndp: ndpBadge(p, 'deltaCdev', '\\Delta c_{dev}', `${p.deltaCdev} mm`),
    }),
  ];
  if (a.fireCover !== undefined && a.fireCover > 0)
    steps.push(step({
      id: 'cnom-fire', title: 'Nominal cover including the student-entered fire requirement',
      refs: [{ doc: 'EN1992-1-1', clause: '4.4.1.2(1)P' }],
      latexSymbolic: 'c_{nom} = \\max\\{c_{nom,dur};\\ c_{fire}\\}',
      latexSubstituted: `c_{nom} = \\max\\{${cnomDur};\\ ${a.fireCover}\\}`,
      result: { symbol: 'c_{nom}', value: cnom, unit: 'mm', digits: 0 },
      note: 'Fire design (EN 1992-1-2) is outside this tool; the fire cover is the value you entered.',
    }));
  return { value: { cminB, cminDur, cmin, cnom }, steps };
}
