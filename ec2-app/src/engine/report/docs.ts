import type { DocId, Ref } from './types';

export const DOCS: Record<DocId, { short: string; full: string }> = {
  EN1990: {
    short: 'EN 1990',
    full: 'EN 1990:2002+A1:2005 (incorporating corrigenda December 2008 and April 2010)',
  },
  'EN1991-1-1': {
    short: 'EN 1991-1-1',
    full: 'EN 1991-1-1:2002 (incorporating corrigendum March 2009)',
  },
  'EN1992-1-1': {
    short: 'EN 1992-1-1',
    full: 'EN 1992-1-1:2004 (incorporating corrigenda January 2008 and November 2010)',
  },
  'NA-SL-EN1992-1-1': {
    short: 'NA to SLS EN 1992-1-1',
    full: 'NA to SLS EN 1992-1-1:2013 + AMD 522:2019',
  },
  'BS8110-1': {
    short: 'BS 8110-1',
    full: 'BS 8110-1:1997 (cross-check only)',
  },
};

export function refText(r: Ref): string {
  let s = DOCS[r.doc].short;
  if (r.clause) s += ` §${r.clause}`;
  if (r.expression) s += `, Eq. (${r.expression})`;
  if (r.table) s += `, Table ${r.table}`;
  if (r.figure) s += `, Figure ${r.figure}`;
  return s;
}
