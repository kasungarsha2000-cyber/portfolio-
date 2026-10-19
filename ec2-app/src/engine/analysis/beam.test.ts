import { expectRel } from '../../test/expectRel';
import { InputError } from '../errors';
import { analyseBeam, type BeamResult } from './beam';

const at = (r: BeamResult, x: number) => r.x.findIndex((v) => Math.abs(v - x) < 1e-6);
const maxM = (r: BeamResult) => Math.max(...r.M);

describe('analyseBeam (direct stiffness, UDL)', () => {
  test('simply supported span: wL²/8 and wL/2', () => {
    const r = analyseBeam({ spans: [4000], ends: { left: 'pin', right: 'pin' }, loads: [10] });
    expectRel(r.M[at(r, 2000)], 2.0e7, 1e-6);
    expectRel(Math.abs(r.V[0]), 20000, 1e-6);
    expectRel(Math.abs(r.V[r.V.length - 1]), 20000, 1e-6);
  });

  test('two equal spans: support moment wL²/8, middle reaction 10wL/8, max span moment 9wL²/128 at 3L/8', () => {
    const r = analyseBeam({ spans: [5000, 5000], ends: { left: 'pin', right: 'pin' }, loads: [10, 10] });
    expectRel(r.M[at(r, 5000)], -3.125e7, 1e-6);
    expectRel(r.reactions[1], 62500, 1e-6);
    expectRel(maxM(r), 1.7578125e7, 1e-6);
    expect(r.x[r.M.indexOf(maxM(r))]).toBe(1875);
    expect(r.supportX).toEqual([0, 5000, 10000]);
  });

  test('cantilever: wL²/2 hogging and wL shear at the support', () => {
    const r = analyseBeam({ spans: [1500], ends: { left: 'fixed', right: 'free' }, loads: [10] });
    expectRel(r.M[0], -1.125e7, 1e-6);
    expectRel(Math.abs(r.V[0]), 15000, 1e-6);
    expect(Math.abs(r.M[r.M.length - 1])).toBeLessThan(1e-6);
  });

  test('fixed-fixed span: wL²/12 at the ends, wL²/24 at mid-span', () => {
    const r = analyseBeam({ spans: [6000], ends: { left: 'fixed', right: 'fixed' }, loads: [10] });
    expectRel(r.M[0], -3.0e7, 1e-6);
    expectRel(r.M[at(r, 3000)], 1.5e7, 1e-6);
  });

  test('three equal spans, all loaded: M_B = −wL²/10, R_A = 0.4wL', () => {
    const r = analyseBeam({ spans: [4000, 4000, 4000], ends: { left: 'pin', right: 'pin' }, loads: [16, 16, 16] });
    expectRel(r.M[at(r, 4000)], -2.56e7, 1e-6);
    expectRel(r.reactions[0], 25600, 1e-6);
  });

  test('overhang: continuous span with a free right end', () => {
    // span 4000 + cantilever 1000, w = 10: M at the support = −wa²/2 = −5e6
    const r = analyseBeam({ spans: [4000, 1000], ends: { left: 'pin', right: 'free' }, loads: [10, 10] });
    expectRel(r.M[at(r, 4000)], -5e6, 1e-6);
  });

  test('a mechanism is rejected', () => {
    expect(() => analyseBeam({ spans: [3000], ends: { left: 'pin', right: 'free' }, loads: [10] })).toThrow(InputError);
  });
});
