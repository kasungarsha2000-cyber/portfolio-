// VE: EC2-T3.1, EC2-3.1.3(4), EC2-3.15, EC2-3.16, EC2-3.1.7-lambda-eta
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { texNum } from '../report/format';
import { step } from '../report/step';
import type { Calc, Ref } from '../report/types';

export type ConcreteClass = 'C20/25' | 'C25/30' | 'C30/37' | 'C35/45' | 'C40/50' | 'C45/55' | 'C50/60';

export const CONCRETE_CLASSES: ConcreteClass[] = ['C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60'];

export interface Concrete {
  cls: ConcreteClass;
  fck: number;
  fckCube: number;
  fcm: number;
  fctm: number;
  fctk005: number;
  /** MPa */
  Ecm: number;
  ecu2: 0.0035;
  lambda: 0.8;
  eta: 1.0;
  nu: 0.2;
}

// Rounded Table 3.1 values, shown next to the analytical ones
const TABLE: Record<ConcreteClass, { cube: number; fctm: number; fctk005: number; Ecm: number }> = {
  'C20/25': { cube: 25, fctm: 2.2, fctk005: 1.5, Ecm: 30 },
  'C25/30': { cube: 30, fctm: 2.6, fctk005: 1.8, Ecm: 31 },
  'C30/37': { cube: 37, fctm: 2.9, fctk005: 2.0, Ecm: 33 },
  'C35/45': { cube: 45, fctm: 3.2, fctk005: 2.2, Ecm: 34 },
  'C40/50': { cube: 50, fctm: 3.5, fctk005: 2.5, Ecm: 35 },
  'C45/55': { cube: 55, fctm: 3.8, fctk005: 2.7, Ecm: 36 },
  'C50/60': { cube: 60, fctm: 4.1, fctk005: 2.9, Ecm: 37 },
};

const T31: Ref = { doc: 'EN1992-1-1', clause: '3.1.2', table: '3.1' };

export function concrete(cls: ConcreteClass): Calc<Concrete> {
  const fck = Number(cls.slice(1, cls.indexOf('/')));
  const t = TABLE[cls];
  const fcm = fck + 8;
  const fctm = 0.3 * fck ** (2 / 3);
  const fctk005 = 0.7 * fctm;
  const Ecm = 22 * (fcm / 10) ** 0.3 * 1000;
  const value: Concrete = { cls, fck, fckCube: t.cube, fcm, fctm, fctk005, Ecm, ecu2: 0.0035, lambda: 0.8, eta: 1.0, nu: 0.2 };
  const steps = [
    step({
      id: 'fck', title: 'Characteristic cylinder strength', refs: [T31],
      result: { symbol: 'f_{ck}', value: fck, unit: 'MPa', digits: 0 },
      note: `Strength class ${cls}: f_ck,cube = ${t.cube} MPa.`,
    }),
    step({
      id: 'fcm', title: 'Mean compressive strength', refs: [T31],
      latexSymbolic: 'f_{cm} = f_{ck} + 8',
      latexSubstituted: `f_{cm} = ${fck} + 8`,
      result: { symbol: 'f_{cm}', value: fcm, unit: 'MPa', digits: 0 },
    }),
    step({
      id: 'fctm', title: 'Mean axial tensile strength', refs: [T31],
      latexSymbolic: 'f_{ctm} = 0.30\\,f_{ck}^{2/3}',
      latexSubstituted: `f_{ctm} = 0.30 \\times ${fck}^{2/3}`,
      result: { symbol: 'f_{ctm}', value: fctm, unit: 'MPa', digits: 3 },
      note: `Analytical relation used; Table 3.1 lists ${t.fctm.toFixed(1)} MPa (rounded).`,
    }),
    step({
      id: 'fctk005', title: 'Characteristic tensile strength (5 % fractile)', refs: [T31],
      latexSymbolic: 'f_{ctk,0.05} = 0.7\\,f_{ctm}',
      latexSubstituted: `f_{ctk,0.05} = 0.7 \\times ${texNum(fctm, 3)}`,
      result: { symbol: 'f_{ctk,0.05}', value: fctk005, unit: 'MPa', digits: 3 },
      note: `Table 3.1 lists ${t.fctk005.toFixed(1)} MPa (rounded).`,
    }),
    step({
      id: 'Ecm', title: 'Secant modulus of elasticity', refs: [T31],
      latexSymbolic: 'E_{cm} = 22\\,(f_{cm}/10)^{0.3}\\ \\text{GPa}',
      latexSubstituted: `E_{cm} = 22 \\times (${fcm}/10)^{0.3}`,
      result: { symbol: 'E_{cm}', value: Ecm / 1000, unit: 'GPa', digits: 2 },
      note: `Table 3.1 lists ${t.Ecm} GPa (rounded).`,
    }),
    step({
      id: 'block', title: 'Rectangular stress block factors',
      refs: [{ doc: 'EN1992-1-1', clause: '3.1.7(3)', expression: '3.19' }, { doc: 'EN1992-1-1', clause: '3.1.7(3)', expression: '3.21' }],
      parts: [{ latexSymbolic: '\\lambda = 0.8' }, { latexSymbolic: '\\eta = 1.0' }, { latexSymbolic: '\\varepsilon_{cu2} = 3.5\\,‰' }],
      status: 'info',
      note: 'For f_ck ≤ 50 MPa: the stress block is λx deep with a uniform stress ηf_cd, and the concrete crushes at ε_cu2.',
    }),
  ];
  return { value, steps };
}

export function concreteDesign(c: Concrete, p: NdpProfile): Calc<{ fcd: number; fctd: number }> {
  const fcd = (p.alphaCC * c.fck) / p.gammaC;
  const fctd = (p.alphaCT * c.fctk005) / p.gammaC;
  const steps = [
    step({
      id: 'fcd', title: 'Design compressive strength',
      refs: [{ doc: 'EN1992-1-1', clause: '3.1.6(1)P', expression: '3.15' }, { doc: 'EN1992-1-1', clause: '2.4.2.4(1)', table: '2.1N' }],
      latexSymbolic: 'f_{cd} = \\alpha_{cc}\\,f_{ck}/\\gamma_C',
      latexSubstituted: `f_{cd} = ${p.alphaCC} \\times ${c.fck} / ${p.gammaC}`,
      result: { symbol: 'f_{cd}', value: fcd, unit: 'MPa', digits: 2 },
      ndp: ndpBadge(p, 'alphaCC', '\\alpha_{cc}', String(p.alphaCC)),
    }),
    step({
      id: 'fctd', title: 'Design tensile strength',
      refs: [{ doc: 'EN1992-1-1', clause: '3.1.6(2)P', expression: '3.16' }],
      latexSymbolic: 'f_{ctd} = \\alpha_{ct}\\,f_{ctk,0.05}/\\gamma_C',
      latexSubstituted: `f_{ctd} = ${p.alphaCT} \\times ${texNum(c.fctk005, 3)} / ${p.gammaC}`,
      result: { symbol: 'f_{ctd}', value: fctd, unit: 'MPa', digits: 3 },
      ndp: ndpBadge(p, 'alphaCT', '\\alpha_{ct}', String(p.alphaCT)),
    }),
  ];
  return { value: { fcd, fctd }, steps };
}
