// The one report model: every engine function returns its value plus the Steps that explain it.
// The calc sheet, results summary, drawings and PDF all render from these types.

export type DocId = 'EN1990' | 'EN1991-1-1' | 'EN1992-1-1' | 'NA-SL-EN1992-1-1' | 'BS8110-1';

export interface Ref {
  doc: DocId;
  clause: string;
  expression?: string;
  table?: string;
  figure?: string;
}

export type Status = 'pass' | 'fail' | 'warn' | 'info';

/** A displayed quantity. `symbol` is TeX; `value` is in `unit`. */
export interface Quantity {
  symbol: string;
  value: number;
  unit: string;
  digits: number;
}

export interface Step {
  id: string;
  title: string;
  refs: Ref[];
  latexSymbolic?: string;
  latexSubstituted?: string;
  result?: Quantity;
  status?: Status;
  /** Set when the value used is a Nationally Determined Parameter. */
  /** a Nationally Determined Parameter used by this step; `verified` = checked against the source page */
  ndp?: { symbol: string; value: string; source: string; verified?: boolean; ref?: Ref };
  note?: string;
}

export interface StepGroup {
  id: string;
  title: string;
  steps: Step[];
  /** where on the diagrams this group's design value comes from (x along the member in mm, or a panel edge) */
  focus?: { x?: number; edge?: 'left' | 'right' | 'bottom' | 'top'; value: number; unit: string };
}

export interface Check {
  id: string;
  title: string;
  demand: Quantity;
  capacity: Quantity;
  utilisation: number;
  status: 'pass' | 'fail';
  refs: Ref[];
}

export interface Calc<T> {
  value: T;
  steps: Step[];
}
