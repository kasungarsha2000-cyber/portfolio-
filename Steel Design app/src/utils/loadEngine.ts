export interface Action {
  id: string;
  name: string;
  type: 'permanent' | 'imposed' | 'wind' | 'snow';
  value: number; // kN or kN/m
  psi0: number;
  psi1: number;
  psi2: number;
}

export interface CombinationResult {
  eq610: number;
  eq610a: number;
  eq610b: number;
  slsChar: number;
  slsFreq: number;
  slsQuasi: number;
  governingULS: number;
  governingULSType: string;
}

export function calculateCombinations(actions: Action[], rule: '6.10' | '6.10ab' | 'sls'): CombinationResult {
  const Gk = actions.filter(a => a.type === 'permanent').reduce((sum, a) => sum + a.value, 0);
  const variableActions = actions.filter(a => a.type !== 'permanent').sort((a, b) => b.value - a.value);
  
  const Qk1 = variableActions[0] || { value: 0, psi0: 0, psi1: 0, psi2: 0 };
  const Qki = variableActions.slice(1);

  // ULS Factors
  const gammaG = 1.35;
  const gammaQ = 1.5;
  const xi = 0.925;

  // Eq 6.10
  const eq610 = gammaG * Gk + gammaQ * Qk1.value + gammaQ * Qki.reduce((sum, a) => sum + a.psi0 * a.value, 0);

  // Eq 6.10a
  const eq610a = gammaG * Gk + gammaQ * variableActions.reduce((sum, a) => sum + a.psi0 * a.value, 0);

  // Eq 6.10b
  const eq610b = xi * gammaG * Gk + gammaQ * Qk1.value + gammaQ * Qki.reduce((sum, a) => sum + a.psi0 * a.value, 0);

  // SLS Combinations
  const slsChar = Gk + Qk1.value + Qki.reduce((sum, a) => sum + a.psi0 * a.value, 0);
  const slsFreq = Gk + Qk1.psi1 * Qk1.value + Qki.reduce((sum, a) => sum + a.psi2 * a.value, 0);
  const slsQuasi = Gk + variableActions.reduce((sum, a) => sum + a.psi2 * a.value, 0);

  let governingULS = eq610;
  let governingULSType = 'Eq. 6.10';

  if (rule === '6.10ab') {
    if (eq610a > eq610b) {
      governingULS = eq610a;
      governingULSType = 'Eq. 6.10a';
    } else {
      governingULS = eq610b;
      governingULSType = 'Eq. 6.10b';
    }
  }

  return {
    eq610,
    eq610a,
    eq610b,
    slsChar,
    slsFreq,
    slsQuasi,
    governingULS,
    governingULSType
  };
}
