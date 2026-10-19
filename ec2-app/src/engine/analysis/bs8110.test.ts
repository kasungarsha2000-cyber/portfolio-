import { InputError } from '../errors';
import type { PanelEdge } from '../slab/types';
import { bs8110Coefficients } from './bs8110';

type Edges = Record<'left' | 'right' | 'bottom' | 'top', PanelEdge>;
const all = (e: PanelEdge): Edges => ({ left: e, right: e, bottom: e, top: e });
// left/right are the long edges (length l_y); bottom/top the short edges (length l_x)
const run = (ratio: number, edges: Edges, cornersRestrained = true) => bs8110Coefficients({ lx: 4000, ly: 4000 * ratio, edges, cornersRestrained }).value;

describe('bs8110Coefficients (Table 3.14, corners restrained)', () => {
  test('interior panel, l_y/l_x = 1.0', () => {
    const v = run(1.0, all('continuous'));
    expect(v).toMatchObject({ table: '3.14', case: 1, msx: 0.024, mxSupport: 0.031, msy: 0.024, mySupport: 0.032 });
  });

  test('interior panel, l_y/l_x = 1.5', () => {
    expect(run(1.5, all('continuous'))).toMatchObject({ msx: 0.04, mxSupport: 0.053, msy: 0.024 });
  });

  test('four edges discontinuous, l_y/l_x = 1.5: no support moments', () => {
    const v = run(1.5, all('simple'));
    expect(v).toMatchObject({ case: 9, msx: 0.092, msy: 0.056 });
    expect(v.mxSupport).toBeUndefined();
    expect(v.mySupport).toBeUndefined();
  });

  test('linear interpolation between columns', () => {
    expect(run(1.25, all('continuous')).msx).toBeCloseTo((0.032 + 0.035) / 2, 12);
  });

  test('case selection from the edges', () => {
    const longDiscontinuous: Edges = { left: 'simple', right: 'simple', bottom: 'continuous', top: 'continuous' };
    expect(run(1.0, longDiscontinuous)).toMatchObject({ case: 6, msx: 0.034, mySupport: 0.045 });
    expect(run(1.0, longDiscontinuous).mxSupport).toBeUndefined();
    const adjacent: Edges = { left: 'simple', right: 'continuous', bottom: 'simple', top: 'continuous' };
    expect(run(1.2, adjacent)).toMatchObject({ case: 4, msx: 0.047, mxSupport: 0.063, msy: 0.034, mySupport: 0.045 });
    const oneShortContinuous: Edges = { left: 'simple', right: 'simple', bottom: 'simple', top: 'continuous' };
    expect(run(2.0, oneShortContinuous)).toMatchObject({ case: 8, msx: 0.105, msy: 0.044, mySupport: 0.058 });
  });

  test('beyond l_y/l_x = 2 the 2.0 column is used and the note says so', () => {
    const c = bs8110Coefficients({ lx: 3000, ly: 7500, edges: all('continuous'), cornersRestrained: true });
    expect(c.value.msx).toBe(0.048);
    expect(c.steps.map((s) => s.note).join(' ')).toContain('2.0');
  });

  test('every step is information referenced to BS 8110-1', () => {
    const c = bs8110Coefficients({ lx: 4000, ly: 5000, edges: all('continuous'), cornersRestrained: true });
    for (const s of c.steps) {
      expect(s.status).toBe('info');
      expect(s.refs.every((r) => r.doc === 'BS8110-1')).toBe(true);
    }
    expect(c.steps.map((s) => s.note).join(' ')).toContain('interpolated linearly');
  });
});

describe('bs8110Coefficients (Table 3.13, corners free to lift)', () => {
  test('simply supported, l_y/l_x = 1.2', () => {
    expect(run(1.2, all('simple'), false)).toMatchObject({ table: '3.13', msx: 0.084, msy: 0.059 });
  });
});

describe('outside the tables', () => {
  test('a free edge is refused', () => {
    expect(() => run(1.2, { ...all('simple'), top: 'free' })).toThrow(InputError);
  });
  test('Table 3.13 needs four simply supported edges', () => {
    expect(() => run(1.2, { ...all('simple'), top: 'continuous' }, false)).toThrow(InputError);
  });
});
