import { expect } from 'vitest';

/** Asserts |actual − expected| ≤ tol·|expected| (absolute tol when expected is 0). */
export function expectRel(actual: number, expected: number, tol = 1e-5): void {
  const err = Math.abs(actual - expected);
  const limit = expected === 0 ? tol : tol * Math.abs(expected);
  expect(err, `expected ${actual} ≈ ${expected} (rel tol ${tol})`).toBeLessThanOrEqual(limit);
}
