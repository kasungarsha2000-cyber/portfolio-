import { ulsCases, slsLoads } from '../actions/combinations';
import { designFlexure } from '../design/flexure';
import { shearNoLinks } from '../design/shear';
import { concrete } from '../materials/concrete';
import { getProfile } from '../ndp';
import { UNITS } from './units';

const sl = getProfile('sri-lanka');
const c = concrete('C30/37').value;

describe('units basis: per metre width for slabs, per member for beams', () => {
  test('the unit table', () => {
    expect(UNITS.strip).toMatchObject({ load: 'kN/m²', moment: 'kNm/m', force: 'kN/m', area: 'mm²/m' });
    expect(UNITS.member).toMatchObject({ load: 'kN/m', moment: 'kNm', force: 'kN', area: 'mm²' });
  });

  test('load combinations of line loads print kN/m', () => {
    const r = ulsCases({ gk: 20, qk: 10, psiGroup: 'B', wk: null, expression: '6.10', basis: 'member' }, sl);
    const s = r.steps.find((x) => x.id === 'uls-Q-lead')!;
    expect(s.result!.unit).toBe('kN/m');
    expect(s.latexSubstituted).toContain('\\text{kN/m}');
    expect(s.latexSubstituted).not.toContain('^2');
    const sls = slsLoads({ gk: 20, qk: 10, psiGroup: 'B', wk: null, basis: 'member' }, sl);
    expect(sls.steps.every((x) => x.result!.unit === 'kN/m')).toBe(true);
  });

  test('bending of a beam section prints kNm and mm², with no "per metre"', () => {
    const f = designFlexure({ MEd: 150e6, b: 300, d: 450, fcd: 17, fyd: 434.8, c, delta: 1, basis: 'member' }, sl);
    expect(f.steps[0].result!.unit).toBe('kNm');
    expect(f.steps[0].title).not.toMatch(/metre/);
    expect(f.steps.find((s) => s.id === 'AsReq')!.result!.unit).toBe('mm²');
  });

  test('shear resistance of a beam section prints kN', () => {
    const v = shearNoLinks({ VEd: 80e3, bw: 300, d: 450, AsL: 942, fck: 30, gammaC: 1.5, basis: 'member' }, sl);
    expect(v.steps.find((s) => s.id === 'VRdc')!.result!.unit).toBe('kN');
    expect(v.steps.find((s) => s.id === 'shear-check')!.latexSubstituted).toContain('\\text{kN}');
    expect(v.steps.find((s) => s.id === 'shear-check')!.latexSubstituted).not.toContain('kN/m');
  });

  test('slabs keep their per-metre units by default', () => {
    const f = designFlexure({ MEd: 20e6, b: 1000, d: 150, fcd: 17, fyd: 434.8, c, delta: 1 }, sl);
    expect(f.steps[0].result!.unit).toBe('kNm/m');
  });
});
