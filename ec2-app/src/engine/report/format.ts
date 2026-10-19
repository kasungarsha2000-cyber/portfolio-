function fixed(v: number, digits: number): string {
  const s = v.toFixed(digits);
  // toFixed keeps the sign of tiny negatives ("-0.00"); show them as zero
  return Number(s) === 0 ? s.replace('-', '') : s;
}

/** Display formatting: fixed decimals, true minus sign (U+2212). */
export function fmt(v: number, digits: number): string {
  return fixed(v, digits).replace('-', '−');
}

/** A number for use inside TeX (TeX typesets "-" as a minus). */
export function texNum(v: number, digits: number): string {
  return fixed(v, digits);
}
