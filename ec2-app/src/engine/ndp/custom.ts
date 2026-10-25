// A National Annex entered by the student: every Nationally Determined Parameter the tool uses, as plain numbers.
// It starts from the recommended values or the Sri Lanka NA and is range-checked before a design runs.
import { InputError } from '../errors';
import { step } from '../report/step';
import type { Step, StepGroup, Working } from '../report/types';
import { RECOMMENDED } from './recommended';
import type { CustomNa, NdpProfile, PsiGroup, SpanDepthSystem } from './types';

export const PSI_GROUPS: PsiGroup[] = ['A', 'B', 'C', 'D', 'H', 'wind'];
export const SYSTEMS: SpanDepthSystem[] = ['simply-supported', 'end-span', 'interior-span', 'flat-slab', 'cantilever'];
const ECU2 = 0.0035; // the tool covers f_ck ≤ 50 MPa only

/** The values of a profile, ready to edit. */
export function customFrom(p: NdpProfile, name: string): CustomNa {
  const psi = Object.fromEntries(PSI_GROUPS.map((g) => [g, { ...p.psi[g] }])) as CustomNa['psi'];
  return {
    name,
    gammaGsup: p.gammaGsup, gammaGinf: p.gammaGinf, gammaQ: p.gammaQ, xi: p.xi, psi,
    gammaC: p.gammaC, gammaS: p.gammaS, alphaCC: p.alphaCC, alphaCT: p.alphaCT, fykMax: p.fykMax,
    deltaCdev: p.deltaCdev, deltaCdurGamma: p.deltaCdurGamma, deltaCdurSt: p.deltaCdurSt, deltaCdurAdd: p.deltaCdurAdd,
    k1: p.redistribution.k1, k2: round(p.redistribution.k2(ECU2)), k5: p.redistribution.k5,
    loadArrangement: p.loadArrangement,
    CRdcCoef: round(p.CRdc(1)), vminCoef: round(p.vmin(1, 1)),
    wmaxX0XC1: p.wmax('XC1'), wmaxOther: p.wmax('XC3'),
    K: Object.fromEntries(SYSTEMS.map((s) => [s, p.spanDepth[s].K])) as CustomNa['K'],
    asProvRatioCap: p.asProvRatioCap,
    smax: { mainGeneral: [...p.smax.mainGeneral], secondaryGeneral: [...p.smax.secondaryGeneral], mainPeak: [...p.smax.mainPeak], secondaryPeak: [...p.smax.secondaryPeak] },
    clearSpacing: { ...p.clearSpacing },
    beta1: p.beta1,
    beta2: p.beta2,
    theta0: p.theta0,
    phiMinColumn: p.phiMinColumn,
    asMinColumnFactor: p.asMinColumnFactor,
    asMaxColumn: p.asMaxColumn,
    asMaxColumnLap: p.asMaxColumnLap,
    vRdMaxPunch: p.vRdMaxPunch,
    phiMinFooting: p.phiMinFooting,
    coverGround: { ...p.coverGround },
  };
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;

/** The profile the engine uses for a student-entered National Annex (call validateCustom first). */
export function customProfile(c: CustomNa): NdpProfile {
  const name = typeof c.name === 'string' ? c.name.trim() : '';
  return {
    ...RECOMMENDED,
    id: 'custom',
    label: name ? `Other National Annex: ${name}` : 'Other National Annex',
    available: true,
    en1990Label: 'EN 1990 values from the other National Annex',
    gammaGsup: c.gammaGsup, gammaGinf: c.gammaGinf, gammaQ: c.gammaQ, xi: c.xi,
    psi: Object.fromEntries(PSI_GROUPS.map((g) => [g, { ...c.psi[g] }])) as NdpProfile['psi'],
    gammaC: c.gammaC, gammaS: c.gammaS, alphaCC: c.alphaCC, alphaCT: c.alphaCT, fykMax: c.fykMax,
    deltaCdev: c.deltaCdev, deltaCdurGamma: c.deltaCdurGamma, deltaCdurSt: c.deltaCdurSt, deltaCdurAdd: c.deltaCdurAdd,
    redistribution: { k1: c.k1, k2: () => c.k2, k3: c.k1, k4: () => c.k2, k5: c.k5, k6: RECOMMENDED.redistribution.k6 },
    loadArrangement: c.loadArrangement,
    CRdc: (gammaC) => c.CRdcCoef / gammaC,
    vmin: (k, fck) => c.vminCoef * k ** 1.5 * Math.sqrt(fck),
    wmax: (e) => (e === 'X0' || e === 'XC1' ? c.wmaxX0XC1 : c.wmaxOther),
    spanDepth: Object.fromEntries(SYSTEMS.map((s) => [s, { ...RECOMMENDED.spanDepth[s], K: c.K[s] }])) as NdpProfile['spanDepth'],
    asProvRatioCap: c.asProvRatioCap,
    smax: c.smax,
    clearSpacing: c.clearSpacing,
    beta1: c.beta1,
    beta2: c.beta2,
    theta0: c.theta0,
    phiMinColumn: c.phiMinColumn,
    asMinColumnFactor: c.asMinColumnFactor,
    asMaxColumn: c.asMaxColumn,
    asMaxColumnLap: c.asMaxColumnLap,
    vRdMaxPunch: c.vRdMaxPunch,
    phiMinFooting: c.phiMinFooting,
    coverGround: c.coverGround,
    sources: Object.fromEntries(Object.entries(RECOMMENDED.sources).map(([k, v]) => [k, { ...v, verified: false }])),
  };
}

const PSI_NAME: Record<PsiGroup, string> = { A: 'category A', B: 'category B', C: 'category C', D: 'category D', H: 'category H', wind: 'wind' };

/** Refuse values no National Annex would set, naming the parameter. Throws InputError. */
export function validateCustom(c: CustomNa | undefined): asserts c is CustomNa {
  if (!c || typeof c !== 'object') throw new InputError('Enter the National Annex values, or choose a National Annex from the list.');
  const range = (sym: string, v: unknown, lo: number, hi: number) => {
    if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw new InputError(`Other National Annex: ${sym} must be between ${lo} and ${hi}.`);
  };
  range('γ_G,sup', c.gammaGsup, 1, 2);
  range('γ_G,inf', c.gammaGinf, 0.5, 1.5);
  range('γ_Q', c.gammaQ, 1, 2);
  range('ξ', c.xi, 0.5, 1);
  for (const g of PSI_GROUPS) {
    const v = c.psi?.[g];
    range(`ψ₀ for ${PSI_NAME[g]}`, v?.psi0, 0, 1);
    range(`ψ₁ for ${PSI_NAME[g]}`, v?.psi1, 0, 1);
    range(`ψ₂ for ${PSI_NAME[g]}`, v?.psi2, 0, 1);
  }
  range('γ_C', c.gammaC, 1, 2);
  range('γ_S', c.gammaS, 1, 1.5);
  range('α_cc', c.alphaCC, 0.8, 1);
  range('α_ct', c.alphaCT, 0.8, 1);
  range('f_yk,max', c.fykMax, 400, 700);
  range('Δc_dev', c.deltaCdev, 0, 20);
  range('Δc_dur,γ', c.deltaCdurGamma, 0, 20);
  range('Δc_dur,st', c.deltaCdurSt, 0, 20);
  range('Δc_dur,add', c.deltaCdurAdd, 0, 20);
  range('k₁ (redistribution)', c.k1, 0, 1);
  range('k₂ (redistribution)', c.k2, 0.5, 2);
  range('k₅ (redistribution)', c.k5, 0.5, 1);
  if (c.loadArrangement !== 'ec2-recommended' && c.loadArrangement !== 'sri-lanka') throw new InputError('Other National Annex: choose a load arrangement rule.');
  range('the C_Rd,c coefficient', c.CRdcCoef, 0.1, 0.25);
  range('the v_min coefficient', c.vminCoef, 0.02, 0.06);
  range('w_max for X0 and XC1', c.wmaxX0XC1, 0.1, 0.5);
  range('w_max for the other exposure classes', c.wmaxOther, 0.1, 0.5);
  for (const s of SYSTEMS) range(`K (${s.replace('-', ' ')})`, c.K?.[s], 0.2, 2);
  if (c.asProvRatioCap !== null) range('the A_s,prov/A_s,req limit', c.asProvRatioCap, 1, 3);
  const rules: [string, keyof CustomNa['smax']][] = [['main bars', 'mainGeneral'], ['secondary bars', 'secondaryGeneral'], ['main bars, max-moment areas', 'mainPeak'], ['secondary bars, max-moment areas', 'secondaryPeak']];
  for (const [label, key] of rules) {
    range(`the s_max multiple of h (${label})`, c.smax?.[key]?.[0], 1, 5);
    range(`the s_max cap (${label})`, c.smax?.[key]?.[1], 100, 600);
  }
  range('k₁ (clear spacing)', c.clearSpacing?.k1, 0.5, 2);
  range('k₂ (clear spacing)', c.clearSpacing?.k2, 0, 20);
  range('β₁', c.beta1, 0, 0.5);
  range('β₂', c.beta2, 0, 0.5);
  range('θ₀', c.theta0, 1 / 400, 1 / 100);
  range('φ_min (columns)', c.phiMinColumn, 6, 16);
  range('the A_s,min factor of A_c (columns)', c.asMinColumnFactor, 0.001, 0.01);
  range('A_s,max (columns)', c.asMaxColumn, 0.02, 0.1);
  range('A_s,max at laps (columns)', c.asMaxColumnLap, 0.04, 0.12);
  range('the v_Rd,max factor (punching)', c.vRdMaxPunch, 0.3, 0.6);
  range('φ_min (footings)', c.phiMinFooting, 6, 16);
  range('k₁ (cover on blinding)', c.coverGround?.k1, 20, 60);
  range('k₂ (cover against soil)', c.coverGround?.k2, 50, 100);
}

const rows = (pairs: [string, number | string][]): Working[] => pairs.map(([sym, v]) => ({ latexSymbolic: `${sym} = ${v}` }));

/** The calc-sheet group that lists the values entered, so the sheet records which annex it follows. */
export function customValuesGroup(c: CustomNa, psiGroup: PsiGroup, member: 'slab' | 'beam' | 'column' = 'slab'): StepGroup {
  const ec2 = (clause: string) => ({ doc: 'EN1992-1-1' as const, clause });
  const info = (id: string, title: string, refs: Step['refs'], parts: Working[], note?: string) => step({ id, title, refs, parts, status: 'info', note });
  const psi = c.psi[psiGroup];
  const w = c.psi.wind;
  return {
    id: 'na-values',
    title: `National Annex values${c.name.trim() ? `: ${c.name.trim()}` : ''}`,
    steps: [
      info('na-actions', 'Partial factors for actions', [{ doc: 'EN1990', clause: 'A1.3.1(4)', table: 'A1.2(B)' }],
        rows([['\\gamma_{G,sup}', c.gammaGsup], ['\\gamma_{G,inf}', c.gammaGinf], ['\\gamma_{Q}', c.gammaQ], ['\\xi', c.xi]])),
      info('na-psi', `Combination factors (${PSI_NAME[psiGroup]} and wind)`, [{ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' }],
        rows([['\\psi_0', psi.psi0], ['\\psi_1', psi.psi1], ['\\psi_2', psi.psi2], ['\\psi_{0,w}', w.psi0], ['\\psi_{1,w}', w.psi1], ['\\psi_{2,w}', w.psi2]])),
      info('na-materials', 'Materials', [{ ...ec2('2.4.2.4(1)'), table: '2.1N' }, { ...ec2('3.1.6(1)P'), expression: '3.15' }, ec2('3.2.2(3)P')],
        rows([['\\gamma_C', c.gammaC], ['\\gamma_S', c.gammaS], ['\\alpha_{cc}', c.alphaCC], ['\\alpha_{ct}', c.alphaCT], ['f_{yk,max}', `${c.fykMax}\\ \\text{MPa}`]])),
      info('na-cover', 'Cover allowances', [ec2('4.4.1.2(6)'), ec2('4.4.1.3(1)P')],
        rows([['\\Delta c_{dev}', `${c.deltaCdev}\\ \\text{mm}`], ['\\Delta c_{dur,\\gamma}', `${c.deltaCdurGamma}\\ \\text{mm}`], ['\\Delta c_{dur,st}', `${c.deltaCdurSt}\\ \\text{mm}`], ['\\Delta c_{dur,add}', `${c.deltaCdurAdd}\\ \\text{mm}`]])),
      info('na-analysis', 'Redistribution and load arrangement', [{ ...ec2('5.5(4)'), expression: '5.10a' }, ec2('5.1.3(1)P')],
        rows([['k_1', c.k1], ['k_2', c.k2], ['k_5', c.k5]]),
        c.loadArrangement === 'sri-lanka' ? 'Load arrangements: the Sri Lanka options (a), (b) and (c).' : 'Load arrangements: the EC2 recommendation (alternate and adjacent spans).'),
      info('na-shear', 'Shear', [{ ...ec2('6.2.2(1)'), expression: '6.2.a' }, { ...ec2('6.2.2(1)'), expression: '6.3N' }],
        [{ latexSymbolic: `C_{Rd,c} = ${c.CRdcCoef}/\\gamma_C` }, { latexSymbolic: `v_{min} = ${c.vminCoef}\\,k^{3/2} f_{ck}^{1/2}` }]),
      info('na-sls', 'Crack width and span/depth limits', [{ ...ec2('7.3.1(5)'), table: '7.1N' }, { ...ec2('7.4.2(2)'), table: '7.4N' }],
        rows([['w_{max}\\ (\\text{X0, XC1})', `${c.wmaxX0XC1}\\ \\text{mm}`], ['w_{max}\\ (\\text{other classes})', `${c.wmaxOther}\\ \\text{mm}`]]),
        `K: simply supported ${c.K['simply-supported']}, end span ${c.K['end-span']}, interior span ${c.K['interior-span']}, flat slab ${c.K['flat-slab']}, cantilever ${c.K.cantilever}. ${c.asProvRatioCap === null ? 'No limit on A_s,prov/A_s,req.' : `A_s,prov/A_s,req limited to ${c.asProvRatioCap}.`}`),
      info('na-detailing', 'Bar spacing', [ec2('9.3.1.1(3)'), ec2('8.2(2)')],
        [
          { latexSymbolic: `s_{max,main} = \\min(${c.smax.mainGeneral[0]}h;\\ ${c.smax.mainGeneral[1]})` },
          { latexSymbolic: `s_{max,sec} = \\min(${c.smax.secondaryGeneral[0]}h;\\ ${c.smax.secondaryGeneral[1]})` },
          ...rows([['k_1', c.clearSpacing.k1], ['k_2', `${c.clearSpacing.k2}\\ \\text{mm}`]]),
        ],
        `In areas of maximum moment: main bars min(${c.smax.mainPeak[0]}h; ${c.smax.mainPeak[1]} mm), secondary bars min(${c.smax.secondaryPeak[0]}h; ${c.smax.secondaryPeak[1]} mm). k₁ and k₂ set the minimum clear spacing (8.2(2)).`),
      ...(member === 'column'
        ? [info('na-columns', 'Column values', [ec2('5.2(5)'), ec2('9.5.2(1)'), ec2('9.5.2(2)'), ec2('9.5.2(3)')],
            rows([['\\theta_0', `1/${Math.round(1 / c.theta0)}`], ['\\phi_{min}', `${c.phiMinColumn}\\ \\text{mm}`]]).concat([
              { latexSymbolic: `A_{s,min} = \\max(0.10\\,N_{Ed}/f_{yd};\\ ${c.asMinColumnFactor}\\,A_c)` },
              { latexSymbolic: `A_{s,max} = ${c.asMaxColumn}\\,A_c` },
              { latexSymbolic: `A_{s,max,lap} = ${c.asMaxColumnLap}\\,A_c` },
            ]),
            'θ₀: basic inclination of the imperfection; φ_min: smallest longitudinal bar; A_s,max at laps applies where the bars are lapped.')]
        : []),
      ...(member === 'beam'
        ? [info('na-beams', 'Beam detailing', [ec2('9.2.1.2(1)'), ec2('9.2.1.4(1)')], rows([['\\beta_1', c.beta1], ['\\beta_2', c.beta2]]),
            'β₁: share of the span moment taken at supports cast with the beam; β₂: share of the span bottom steel taken to an end support.')]
        : []),
    ],
  };
}
