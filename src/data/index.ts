/**
 * Fiscal-year rate registry. To add a new FY:
 *  1. Create `fy-<year>.ts` next to this file with a `RATES_FY_<year>` export.
 *  2. Add it to the `RATES_BY_FY` map below.
 *  3. Update `DEFAULT_FISCAL_YEAR` if the new FY is the current one.
 *
 * Rates from past FYs are immutable — never mutate a published file.
 *
 * ## The default fiscal year is deliberately pinned
 *
 * `DEFAULT_FISCAL_YEAR` is intentionally kept at `"2081/82"` so that no
 * existing caller sees a computed tax amount change silently when a newer
 * fiscal year is published. **Newer fiscal years are opt-in**: pass them
 * explicitly with the `fiscalYear` option on every call, e.g.
 * `calculateIncomeTax({ income, fiscalYear: "2083/84" })`.
 *
 * Shipping a new FY file therefore never changes an existing result — only
 * an explicit `fiscalYear` selects the newer table. Moving the default
 * forward is a deliberate, separately reviewed (and breaking) change.
 */

import type { FiscalYear, RatesSnapshot } from "../types.js";
import { RATES_FY_2081_82 } from "./fy-2081-82.js";
import { RATES_FY_2082_83 } from "./fy-2082-83.js";
import { RATES_FY_2083_84 } from "./fy-2083-84.js";

/** All FYs currently shipped in the package. */
export const RATES_BY_FY: ReadonlyMap<FiscalYear, RatesSnapshot> = new Map([
  ["2081/82", RATES_FY_2081_82],
  ["2082/83", RATES_FY_2082_83],
  ["2083/84", RATES_FY_2083_84],
]);

/**
 * The default fiscal year used when callers don't pass `fiscalYear`.
 *
 * Pinned to `"2081/82"` on purpose — see the module note above. Pass
 * `fiscalYear` explicitly to use a newer year.
 */
export const DEFAULT_FISCAL_YEAR: FiscalYear = "2081/82";

/** Resolve rates for a given fiscal year, defaulting to the pinned default. */
export function getRates(fiscalYear: FiscalYear = DEFAULT_FISCAL_YEAR): RatesSnapshot {
  const r = RATES_BY_FY.get(fiscalYear);
  if (!r) {
    throw new RangeError(
      `getRates: fiscal year "${fiscalYear}" not supported. Available: ${[...RATES_BY_FY.keys()].join(", ")}`,
    );
  }
  return r;
}

/** All supported fiscal years in the registry. */
export function getSupportedFiscalYears(): FiscalYear[] {
  return [...RATES_BY_FY.keys()];
}

export { RATES_FY_2081_82, RATES_FY_2082_83, RATES_FY_2083_84 };
