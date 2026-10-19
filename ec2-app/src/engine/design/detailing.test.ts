// VE: EC2-8.2, EC2-8.3, EC2-8.4, EC2-8.6, EC2-8.10, EC2-8.11, EC2-9.2.1.3, EC2-9.3.1.2
import { expectRel } from '../../test/expectRel';
import { analyseBeam } from '../analysis/beam';
import { anchorage, goodBondTop, lapLength } from './anchorage';
import { partialFixityTop, secondarySteel, topBarExtension } from './detailing';

describe('anchorage (8.4)', () => {
  test('H10, C30/37, f_yd, good bond', () => {
    const v = anchorage({ dia: 10, fctd: 1.351685, sigmaSd: 434.7826, goodBond: true }).value;
    expectRel(v.fbd, 3.041292);
    expectRel(v.lbRqd, 357.3996);
    expectRel(v.lbMin, 107.2199);
    expectRel(v.lbd, 357.3996);
  });
  test('poor bond uses η1 = 0.7', () => {
    expectRel(anchorage({ dia: 10, fctd: 1.351685, sigmaSd: 434.7826, goodBond: false }).value.fbd, 0.7 * 3.041292);
  });
  test('slabs up to 250 mm deep have good bond for top bars (Figure 8.2)', () => {
    expect(goodBondTop(250)).toBe(true);
    expect(goodBondTop(260)).toBe(false);
  });
});

describe('lapLength (8.7.3)', () => {
  test('all bars lapped at one section: α6 = 1.5', () => {
    const v = lapLength({ dia: 10, lbRqd: 357.3996, alpha6: 1.5 }).value;
    expectRel(v.l0, 536.0994);
    expect(v.l0min).toBe(200);
  });
});

describe('slab detailing', () => {
  test('top bar extension from the hogging zero-crossing + a_l + l_bd (rounded up to 25 mm)', () => {
    const r = analyseBeam({ spans: [5000, 5000], ends: { left: 'pin', right: 'pin' }, loads: [10, 10] });
    const v = topBarExtension({ supportX: 5000, supportWidth: 200, envelopeX: r.x, Mmin: r.M, d: 150, lbd: 357.4, side: 'left' }).value;
    expect(v).toBe(1675);
    expect(topBarExtension({ supportX: 5000, supportWidth: 200, envelopeX: r.x, Mmin: r.M, d: 150, lbd: 357.4, side: 'right' }).value).toBe(1675);
  });
  test('partial fixity top steel at an end support (9.3.1.2(2))', () => {
    const v = partialFixityTop({ MspanMax: 21.59e6, adjacentSpan: 3975, atEnd: true }).value;
    expectRel(v.M, 3.2385e6);
    expect(v.length).toBe(795);
    expectRel(partialFixityTop({ MspanMax: 21.59e6, adjacentSpan: 3975, atEnd: false }).value.M, 5.3975e6);
  });
  test('secondary steel is 20 % of the main steel (9.3.1.1(2))', () => {
    expectRel(secondarySteel(349.066).value, 69.8132);
  });
});
