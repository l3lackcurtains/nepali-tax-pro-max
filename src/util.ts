/**
 * Internal helpers for the tax library.
 */

/** Round to 2 decimal places (paisa precision), half-up. */
export function r2(n: number): number {
  if (!Number.isFinite(n)) {
    throw new RangeError(`r2: non-finite ${n}`);
  }
  const sign = n < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(n) * 100) / 100;
}

/** Round to 4 decimal places, half-up. Used for rates / ratios. */
export function r4(n: number): number {
  if (!Number.isFinite(n)) {
    throw new RangeError(`r4: non-finite ${n}`);
  }
  const sign = n < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(n) * 10000) / 10000;
}

/** Ensure a value is a finite non-negative number. */
export function ensureNonNegative(n: number, fnName: string): number {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    throw new RangeError(`${fnName}: expected a finite number, got ${n}`);
  }
  if (n < 0) {
    throw new RangeError(`${fnName}: expected non-negative, got ${n}`);
  }
  return n;
}

/** Ensure a value is a finite integer greater than or equal to `min`. */
export function ensureIntegerAtLeast(n: number, min: number, fnName: string): number {
  if (typeof n !== "number" || !Number.isFinite(n)) {
    throw new RangeError(`${fnName}: expected a finite number, got ${n}`);
  }
  if (!Number.isInteger(n)) {
    throw new RangeError(`${fnName}: expected an integer, got ${n}`);
  }
  if (n < min) {
    throw new RangeError(`${fnName}: expected an integer >= ${min}, got ${n}`);
  }
  return n;
}
