// VE: EC2-3.2.7
import { InputError } from '../errors';
import { ndpBadge } from '../ndp';
import type { NdpProfile } from '../ndp/types';
import { step } from '../report/step';
import type { Calc } from '../report/types';

export function steel(fyk: number, p: NdpProfile): Calc<{ fyk: number; fyd: number; Es: 200000 }> {
  if (!(fyk >= 400))
    throw new InputError(`f_yk = ${fyk} MPa is below 400 MPa; the EC2 rules apply to f_yk from 400 to 600 MPa (3.2.2(3)P)`);
  if (fyk > p.fykMax)
    throw new InputError(`f_yk = ${fyk} MPa exceeds the National Annex limit of ${p.fykMax} MPa (3.2.2(3)P)`);
  const fyd = fyk / p.gammaS;
  const steps = [
    step({
      id: 'fyk', title: 'Characteristic yield strength of reinforcement',
      refs: [{ doc: 'EN1992-1-1', clause: '3.2.2(3)P' }],
      result: { symbol: 'f_{yk}', value: fyk, unit: 'MPa', digits: 0 },
      ndp: ndpBadge(p, 'fykMax', 'f_{yk,max}', `${p.fykMax} MPa`),
      status: 'pass',
    }),
    step({
      id: 'fyd', title: 'Design yield strength (horizontal top branch)',
      refs: [{ doc: 'EN1992-1-1', clause: '3.2.7(2)', figure: '3.8' }, { doc: 'EN1992-1-1', clause: '2.4.2.4(1)', table: '2.1N' }],
      latexSymbolic: 'f_{yd} = f_{yk}/\\gamma_S',
      latexSubstituted: `f_{yd} = ${fyk} / ${p.gammaS}`,
      result: { symbol: 'f_{yd}', value: fyd, unit: 'MPa', digits: 1 },
      note: 'Assumption (b) of 3.2.7(2): no strain limit needs checking. E_s = 200 GPa (3.2.7(4)).',
    }),
  ];
  return { value: { fyk, fyd, Es: 200000 }, steps };
}
