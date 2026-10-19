import { refText, DOCS } from './docs';
import { fmt, texNum } from './format';
import { makeCheck, step } from './step';
import type { Quantity } from './types';

const q = (value: number): Quantity => ({ symbol: 'V', value, unit: 'kN', digits: 2 });

describe('refText', () => {
  test('clause with expression', () => {
    expect(refText({ doc: 'EN1992-1-1', clause: '6.2.2(1)', expression: '6.2.a' })).toBe('EN 1992-1-1 §6.2.2(1), Eq. (6.2.a)');
  });
  test('clause with table', () => {
    expect(refText({ doc: 'EN1990', clause: 'A1.2.2', table: 'A1.1' })).toBe('EN 1990 §A1.2.2, Table A1.1');
  });
  test('figure and national annex', () => {
    expect(refText({ doc: 'NA-SL-EN1992-1-1', clause: 'NA.2', table: 'NA.1' })).toBe('NA to SLS EN 1992-1-1 §NA.2, Table NA.1');
    expect(refText({ doc: 'EN1992-1-1', clause: '5.3.2.2(1)', figure: '5.4' })).toBe('EN 1992-1-1 §5.3.2.2(1), Figure 5.4');
  });
});

describe('DOCS', () => {
  test('edition strings are verbatim', () => {
    expect(DOCS['EN1992-1-1'].full).toBe('EN 1992-1-1:2004 (incorporating corrigenda January 2008 and November 2010)');
    expect(DOCS['EN1990'].full).toBe('EN 1990:2002+A1:2005 (incorporating corrigenda December 2008 and April 2010)');
    expect(DOCS['EN1991-1-1'].full).toBe('EN 1991-1-1:2002 (incorporating corrigendum March 2009)');
    expect(DOCS['NA-SL-EN1992-1-1'].full).toBe('NA to SLS EN 1992-1-1:2013 + AMD 522:2019');
    expect(DOCS['BS8110-1'].full).toBe('BS 8110-1:1997 (cross-check only)');
  });
});

describe('fmt / texNum', () => {
  test('fixed decimals with a true minus sign', () => {
    expect(fmt(-17.27206, 2)).toBe('−17.27');
    expect(fmt(340.9581, 2)).toBe('340.96');
  });
  test('negative zero prints as zero', () => {
    expect(fmt(-0.0001, 2)).toBe('0.00');
    expect(texNum(-0.0001, 1)).toBe('0.0');
  });
  test('texNum uses a TeX minus', () => {
    expect(texNum(-17.27206, 2)).toBe('-17.27');
  });
});

describe('makeCheck', () => {
  test('utilisation is demand over capacity', () => {
    expect(makeCheck('c', 'x', q(20.77), q(81.33), []).utilisation).toBeCloseTo(0.2554, 4);
    expect(makeCheck('c', 'x', q(20.77), q(81.33), []).status).toBe('pass');
  });
  test('fails when demand exceeds capacity', () => {
    expect(makeCheck('c', 'x', q(81.34), q(81.33), []).status).toBe('fail');
  });
  test('exactly equal passes', () => {
    expect(makeCheck('c', 'x', q(81.33), q(81.33), []).status).toBe('pass');
  });
});

describe('step', () => {
  test('defaults refs to an empty list', () => {
    expect(step({ id: 'a', title: 'A' }).refs).toEqual([]);
  });
});
