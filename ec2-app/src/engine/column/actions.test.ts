import { InputError } from '../errors';
import { RECOMMENDED } from '../ndp/recommended';
import { expectRel } from '../../test/expectRel';
import { resolveActions } from './actions';
import { COLUMN_EXAMPLES } from './examples';
import type { ColumnInput, ColumnLoading } from './types';
import { validateColumn } from './validate';

const zero = { gTop: 0, gBottom: 0, qTop: 0, qBottom: 0 };
const charLoading = (patch: Partial<Extract<ColumnLoading, { mode: 'characteristic' }>> = {}): ColumnLoading => ({
  mode: 'characteristic', Gk: 800, Qk: 300, category: 'B', selfWeight: true, expression: '6.10',
  moments: { z: { gTop: 30, gBottom: -15, qTop: 12, qBottom: -6 }, y: zero },
  ...patch,
});
const input = (loading: ColumnLoading): ColumnInput => ({ ...COLUMN_EXAMPLES.braced, loading });

describe('column actions from characteristic loads (EN 1990 6.10, 6.10a/b; EN 1991-1-1 Table A.1)', () => {
  test('6.10: N_Ed = γ_G (G_k + G_sw) + γ_Q Q_k, with the self-weight 25 b h l', () => {
    const r = resolveActions(input(charLoading()), RECOMMENDED).value;
    expectRel(r.Gsw, 25 * 0.3 * 0.4 * 3.5);
    expectRel(r.NEd, 1.35 * 810.5 + 1.5 * 300);
    expect(r.combination).toBe('6.10');
  });

  test('end moments combine the same way, each end with its sign', () => {
    const r = resolveActions(input(charLoading()), RECOMMENDED).value;
    expectRel(r.moments.z.top, 1.35 * 30 + 1.5 * 12);
    expectRel(r.moments.z.bottom, 1.35 * -15 + 1.5 * -6);
    expect(r.moments.y).toEqual({ top: 0, bottom: 0 });
  });

  test('M_0Eqp/M_0Ed at the larger end (ψ2 = 0.3 for offices); from the axial loads where there is no moment', () => {
    const r = resolveActions(input(charLoading()), RECOMMENDED).value;
    expectRel(r.qpRatio.z, (30 + 0.3 * 12) / (1.35 * 30 + 1.5 * 12));
    expectRel(r.qpRatio.y, (810.5 + 0.3 * 300) / (1.35 * 810.5 + 1.5 * 300));
  });

  test('6.10a/b: the combination giving the larger N_Ed is used, with its own factors on the moments', () => {
    const r = resolveActions(input(charLoading({ expression: '6.10ab' })), RECOMMENDED).value;
    const a = 1.35 * 810.5 + 1.5 * 0.7 * 300;
    const b = 0.85 * 1.35 * 810.5 + 1.5 * 300;
    expectRel(r.NEd, Math.max(a, b));
    expect(r.combination).toBe(a >= b ? '6.10a' : '6.10b');
    expectRel(r.moments.z.top, a >= b ? 1.35 * 30 + 1.5 * 0.7 * 12 : 0.85 * 1.35 * 30 + 1.5 * 12);
  });

  test('without the self-weight', () => {
    const r = resolveActions(input(charLoading({ selfWeight: false })), RECOMMENDED).value;
    expect(r.Gsw).toBe(0);
    expectRel(r.NEd, 1.35 * 800 + 1.5 * 300);
  });

  test('design values pass straight through, with the entered ratio for both directions', () => {
    const r = resolveActions(COLUMN_EXAMPLES.braced, RECOMMENDED).value;
    expect(r.NEd).toBe(1600);
    expect(r.moments).toEqual(COLUMN_EXAMPLES.braced.moments);
    expect(r.qpRatio).toEqual({ z: 0.7, y: 0.7 });
    expect(r.combination).toBe('design');
  });

  test('the steps show the working', () => {
    const s = resolveActions(input(charLoading()), RECOMMENDED).steps;
    const ids = s.map((x) => x.id);
    expect(ids).toEqual(expect.arrayContaining(['Gsw', 'Gk-total', 'category', 'NEd', 'moments-z', 'moments-y', 'qp-ratio-z', 'qp-ratio-y']));
    expect(s.find((x) => x.id === 'NEd')!.latexSymbolic).toBe('N_{Ed} = \\gamma_{G}\\,G_k + \\gamma_{Q}\\,Q_k');
  });
});

describe('characteristic loads the tool refuses', () => {
  const refused = (l: ColumnLoading) => {
    try {
      validateColumn(input(l));
    } catch (e) {
      expect(e).toBeInstanceOf(InputError);
      return (e as Error).message;
    }
    throw new Error('expected a refusal');
  };
  test('loads must be 0 or more, and not both 0', () => {
    expect(refused(charLoading({ Gk: -1 }))).toBe('Loads must be 0 or more.');
    expect(refused(charLoading({ Gk: 0, Qk: 0, selfWeight: false }))).toBe('Enter the axial load on the column: G_k or Q_k.');
  });
  test('moments must be numbers; the category must exist', () => {
    expect(refused(charLoading({ moments: { z: { ...zero, qTop: NaN }, y: zero } }))).toBe('End moments must be numbers (kNm).');
    expect(refused(charLoading({ category: 'Z' as 'B' }))).toBe('Use category Z is not available.');
  });
});
