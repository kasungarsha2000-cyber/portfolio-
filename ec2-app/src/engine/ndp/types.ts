import type { Ref } from '../report/types';

export type NaId = 'recommended' | 'sri-lanka' | 'india' | 'uk' | 'custom';

export type ImposedCategory =
  | 'A' | 'A-stairs' | 'A-balconies' | 'B'
  | 'C1' | 'C2' | 'C3' | 'C4' | 'C5'
  | 'D1' | 'D2' | 'H';

export type PsiGroup = 'A' | 'B' | 'C' | 'D' | 'H' | 'wind';

export type Exposure = 'X0' | 'XC1' | 'XC2' | 'XC3' | 'XC4' | 'XD1' | 'XD2' | 'XD3' | 'XS1' | 'XS2' | 'XS3';

export type SpanDepthSystem = 'simply-supported' | 'end-span' | 'interior-span' | 'flat-slab' | 'cantilever';

/** [multiplier of h, cap in mm] */
export type SpacingRule = [number, number];

/** Where an NDP comes from, and whether its value has been checked against that document's page image. */
export type NdpSource = Ref & { verified: boolean };

export interface NdpProfile {
  id: NaId;
  label: string;
  available: boolean;
  en1990Label: string;
  // EN 1990 (Table A1.1, A1.2(B))
  gammaGsup: number;
  gammaGinf: number;
  gammaQ: number;
  xi: number;
  psi: Record<PsiGroup, { psi0: number; psi1: number; psi2: number }>;
  defaultExpression: '6.10' | '6.10ab';
  // EN 1992-1-1
  gammaC: number;
  gammaS: number;
  alphaCC: number;
  alphaCT: number;
  fykMax: number;
  deltaCdev: number;
  deltaCdurGamma: number;
  deltaCdurSt: number;
  deltaCdurAdd: number;
  redistribution: {
    k1: number;
    k2: (ecu2: number) => number;
    k3: number;
    k4: (ecu2: number) => number;
    k5: number;
    k6: number;
  };
  loadArrangement: 'ec2-recommended' | 'sri-lanka';
  CRdc: (gammaC: number) => number;
  vmin: (k: number, fck: number) => number;
  k1Shear: number;
  wmax: (e: Exposure) => number;
  spanDepth: Record<SpanDepthSystem, { K: number; high: number; light: number }>;
  asProvRatioCap: number | null;
  smax: { mainGeneral: SpacingRule; secondaryGeneral: SpacingRule; mainPeak: SpacingRule; secondaryPeak: SpacingRule };
  clearSpacing: { k1: number; k2: number };
  // beams
  /** strength reduction factor for concrete cracked in shear (6.6N) */
  nu: (fck: number) => number;
  /** [min, max] of cot θ (6.7N) */
  cotThetaRange: [number, number];
  /** minimum shear reinforcement ratio (9.5N) */
  rhoWMin: (fck: number, fyk: number) => number;
  /** support moment in monolithic construction, as a share of the span moment (9.2.1.2(1)) */
  beta1: number;
  /** bottom steel taken to an end support, as a share of the span steel (9.2.1.4(1)) */
  beta2: number;
  /** transverse spacing of link legs: 9.8N, or the Sri Lanka NA rule (≤ 400 mm, ≤ d, no bar > 150 mm from a leg) */
  linkLegRule: 'ec2' | 'sri-lanka';
  // columns
  /** basic inclination of the geometric imperfection θ0 (5.2(5)) */
  theta0: number;
  /** minimum diameter of longitudinal column bars, mm (9.5.2(1)) */
  phiMinColumn: number;
  /** A_s,min = max(0.10 N_Ed/f_yd; factor·A_c) (9.5.2(2)) */
  asMinColumnFactor: number;
  /** A_s,max outside laps, as a share of A_c (9.5.2(3)) */
  asMaxColumn: number;
  /** A_s,max at laps, as a share of A_c (9.5.2(3)) */
  asMaxColumnLap: number;
  // footings
  /** v_Rd,max for punching = factor × ν f_cd (6.4.5(3)) */
  vRdMaxPunch: number;
  /** minimum diameter of the main bars in footings, mm (9.8.2.1(1)) */
  phiMinFooting: number;
  /** nominal cover for concrete cast against prepared ground (k1) or directly against soil (k2), mm (4.4.1.3(4)) */
  coverGround: { k1: number; k2: number };
  /** One reference per NDP field, used by the NDP badges in the calc sheet. */
  sources: Record<string, NdpSource>;
}

/** A National Annex entered by the student: every NDP the tool uses, as numbers (k₂ for f_ck ≤ 50 MPa). */
export interface CustomNa {
  name: string;
  gammaGsup: number;
  gammaGinf: number;
  gammaQ: number;
  xi: number;
  psi: Record<PsiGroup, { psi0: number; psi1: number; psi2: number }>;
  gammaC: number;
  gammaS: number;
  alphaCC: number;
  alphaCT: number;
  fykMax: number;
  deltaCdev: number;
  deltaCdurGamma: number;
  deltaCdurSt: number;
  deltaCdurAdd: number;
  k1: number;
  k2: number;
  k5: number;
  loadArrangement: 'ec2-recommended' | 'sri-lanka';
  /** C_Rd,c = CRdcCoef/γ_C */
  CRdcCoef: number;
  /** v_min = vminCoef·k^1.5·f_ck^0.5 */
  vminCoef: number;
  wmaxX0XC1: number;
  wmaxOther: number;
  K: Record<SpanDepthSystem, number>;
  /** null = no limit on A_s,prov/A_s,req */
  asProvRatioCap: number | null;
  smax: { mainGeneral: SpacingRule; secondaryGeneral: SpacingRule; mainPeak: SpacingRule; secondaryPeak: SpacingRule };
  clearSpacing: { k1: number; k2: number };
  /** beams: support moment share β1 (9.2.1.2(1)) and end-support bottom steel share β2 (9.2.1.4(1)) */
  beta1: number;
  beta2: number;
  /** columns: θ0 (5.2(5)), φ_min (9.5.2(1)), the A_s,min factor of A_c (9.5.2(2)), A_s,max outside and at laps (9.5.2(3)) */
  theta0: number;
  phiMinColumn: number;
  asMinColumnFactor: number;
  asMaxColumn: number;
  asMaxColumnLap: number;
  /** footings: v_Rd,max factor (6.4.5(3)), φ_min (9.8.2.1(1)), cover against ground k1, k2 (4.4.1.3(4)) */
  vRdMaxPunch: number;
  phiMinFooting: number;
  coverGround: { k1: number; k2: number };
}
