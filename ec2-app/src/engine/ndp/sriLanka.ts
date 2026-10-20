// NA to SLS EN 1992-1-1:2013 + AMD 522:2019 (../standards/NA-SLS-EN1992-1-1-2013.md, Table NA.1–NA.3).
// Sri Lanka has no NA to EN 1990, so the EN 1990 values stay at the recommended ones.
import { RECOMMENDED } from './recommended';
import type { NdpProfile, NdpSource } from './types';

// every value below was checked against the NA page images (VERIFIED-EQUATIONS.md, NDP-* entries)
const na = (clause: string, table = 'NA.1'): NdpSource => ({ doc: 'NA-SL-EN1992-1-1', clause, table, verified: true });

export const SRI_LANKA: NdpProfile = {
  ...RECOMMENDED,
  id: 'sri-lanka',
  label: 'Sri Lanka (NA to SLS EN 1992-1-1:2013)',
  en1990Label: 'EN 1990 recommended values (no Sri Lanka NA to EN 1990)',
  alphaCC: 0.85,
  fykMax: 500,
  redistribution: {
    k1: 0.4,
    k2: (ecu2) => 0.6 + 0.0014 / ecu2,
    k3: 0.4,
    k4: (ecu2) => 0.6 + 0.0014 / ecu2,
    k5: 0.7,
    k6: 0.8,
  },
  loadArrangement: 'sri-lanka',
  wmax: () => 0.3,
  asProvRatioCap: 1.5,
  smax: { mainGeneral: [3, 300], secondaryGeneral: [3.5, 300], mainPeak: [2, 250], secondaryPeak: [3, 350] },
  beta1: 0.3,
  beta2: 0.3,
  linkLegRule: 'sri-lanka',
  // 9.5.2(3): the tool assumes vertically cast columns (6 %); 10 % at laps
  phiMinColumn: 12,
  asMinColumnFactor: 0.004,
  asMaxColumn: 0.06,
  asMaxColumnLap: 0.1,
  sources: {
    ...RECOMMENDED.sources,
    gammaC: na('2.4.2.4(1)'),
    gammaS: na('2.4.2.4(1)'),
    alphaCC: na('3.1.6(1)P'),
    alphaCT: na('3.1.6(2)P'),
    fykMax: na('3.2.2(3)P'),
    deltaCdev: na('4.4.1.3(1)P'),
    deltaCdurGamma: na('4.4.1.2(6)'),
    deltaCdurSt: na('4.4.1.2(7)'),
    deltaCdurAdd: na('4.4.1.2(8)'),
    redistribution: na('5.5(4)'),
    loadArrangement: na('5.1.3(1)P'),
    CRdc: na('6.2.2(1)'),
    vmin: na('6.2.2(1)'),
    k1Shear: na('6.2.2(1)'),
    wmax: na('7.3.1(5)', 'NA.2'),
    spanDepth: na('7.4.2(2)', 'NA.3'),
    asProvRatioCap: na('7.4.2(2)', 'NA.3'),
    smax: na('9.3.1.1(3)'),
    clearSpacing: na('8.2(2)'),
    nu: na('6.2.2(6)'),
    cotThetaRange: na('6.2.3(2)'),
    rhoWMin: na('9.2.2(5)'),
    slMax: na('9.2.2(6)'),
    // the NA table lists β1 under 9.2.1.3(1)
    beta1: na('9.2.1.3(1)'),
    beta2: na('9.2.1.4(1)'),
    linkLegRule: na('9.2.2(8)'),
    theta0: na('5.2(5)'),
    lambdaLim: na('5.8.3.1(1)'),
    phiMinColumn: na('9.5.2(1)'),
    asMinColumnFactor: na('9.5.2(2)'),
    asMaxColumn: na('9.5.2(3)'),
    asMaxColumnLap: na('9.5.2(3)'),
    sclTmax: na('9.5.3(3)'),
  },
};
