/**
 * Capital gains tax for shares (listed/unlisted) and real estate.
 *
 * Holding-period thresholds (Income Tax Act 2058 s.24):
 *  - Listed shares (individual): held for **more than** 365 days → long-term
 *  - Land/building (individual): owned for **more than** 5 years → long-term
 *
 * @example
 * calculateCapitalGains({
 *   asset: "shares-listed",
 *   gain: 100000,
 *   holdingDays: 400,
 *   ownerType: "individual",
 * });
 * // { tax: 5000, rate: 0.05, ... }
 */

import { getRates } from "./data/index.js";
import type {
  CapitalGainsAsset,
  FiscalYear,
} from "./types.js";
import { ensureNonNegative, r2 } from "./util.js";

/** Options for `calculateCapitalGains` — high-level form. */
export interface CapitalGainsOptions {
  /** Realised gain in NPR. */
  readonly gain: number;
  /**
   * Asset class.
   *  - `"shares-listed"`: ordinary listed shares (individual: 7.5% short / 5% long, entity: 10%).
   *  - `"shares-listed-promoter"`: promoter shares — flat 10% regardless of holding period.
   *  - `"shares-unlisted"`: unlisted/private shares (10% individual, 15% entity).
   *  - `"land"`: real estate (individual: 7.5% short / 5% long over 5y, entity: 1.5%).
   *
   * For **bonus shares**, pass `gain = sellPrice * qty` (cost basis = 0) and
   * `asset: "shares-listed"` — the rate then follows the holding period.
   */
  readonly asset:
    | "shares-listed"
    | "shares-listed-promoter"
    | "shares-unlisted"
    | "land";
  /** Owner type. Ignored for `"shares-listed-promoter"` (always individual flat rate). */
  readonly ownerType: "individual" | "entity";
  /**
   * Holding period in days (only relevant for individuals on listed shares / land).
   * Long-term treatment requires **more than** 365 days for listed shares and
   * **more than** 5 years (1,826 days) for land/building.
   */
  readonly holdingDays?: number;
  /**
   * Override individual capital-gains rates, keyed by the canonical
   * `CapitalGainsAsset` key.
   *
   * Useful when the gazette position differs from the rate table shipped for
   * the fiscal year — e.g. FY 2083/84 listed shares are 3.75% / 5% per the
   * gazette notice of 22 September 2026, while the original Finance Act 2083
   * rates were 7.5% / 10%. Any key not present falls back to the fiscal-year
   * rate.
   */
  readonly capitalGains?: Partial<Record<CapitalGainsAsset, number>>;
  /** Fiscal year (default current). */
  readonly fiscalYear?: FiscalYear;
}

/** Result of capital gains calculation. */
export interface CapitalGainsResult {
  readonly fiscalYear: FiscalYear;
  readonly asset: CapitalGainsAsset;
  readonly gain: number;
  readonly rate: number;
  readonly tax: number;
  readonly netProceeds: number;
}

/**
 * Holding-period thresholds. The Act grants the long-term (lower) rate only
 * for securities held for *more than* 365 days and property owned for *more
 * than* 5 years — so exactly 365 days (or exactly 1,825 days) is still
 * short-term.
 */
const SHARES_LONG_TERM_DAYS = 365;
const LAND_LONG_TERM_DAYS = 5 * 365; // 1825

/** Resolve the canonical `CapitalGainsAsset` key from high-level inputs. */
function resolveAssetKey(opts: CapitalGainsOptions): CapitalGainsAsset {
  const { asset, ownerType, holdingDays = 0 } = opts;
  if (asset === "shares-listed-promoter") {
    return "shares-listed-promoter";
  }
  if (asset === "shares-listed") {
    if (ownerType === "entity") return "shares-listed-entity";
    return holdingDays > SHARES_LONG_TERM_DAYS
      ? "shares-listed-individual-long"
      : "shares-listed-individual-short";
  }
  if (asset === "shares-unlisted") {
    return ownerType === "entity"
      ? "shares-unlisted-entity"
      : "shares-unlisted-individual";
  }
  // land
  if (ownerType === "entity") return "land-entity";
  return holdingDays > LAND_LONG_TERM_DAYS
    ? "land-individual-long"
    : "land-individual-short";
}

/** Calculate capital gains tax (high-level form). */
export function calculateCapitalGains(opts: CapitalGainsOptions): CapitalGainsResult {
  ensureNonNegative(opts.gain, "calculateCapitalGains");
  ensureNonNegative(opts.holdingDays ?? 0, "calculateCapitalGains.holdingDays");
  const rates = getRates(opts.fiscalYear);
  const key = resolveAssetKey(opts);
  const override = opts.capitalGains?.[key];
  if (override !== undefined) {
    if (!Number.isFinite(override) || override < 0 || override > 1) {
      throw new RangeError(
        `calculateCapitalGains: capitalGains["${key}"] must be a finite fraction between 0 and 1, got ${override}`,
      );
    }
  }
  const rate = override ?? rates.capitalGains[key];
  const tax = r2(opts.gain * rate);
  return {
    fiscalYear: rates.fiscalYear,
    asset: key,
    gain: r2(opts.gain),
    rate,
    tax,
    netProceeds: r2(opts.gain - tax),
  };
}

/** Get the rate for a specific canonical asset key. */
export function getCapitalGainsRate(
  asset: CapitalGainsAsset,
  fiscalYear?: FiscalYear,
): number {
  return getRates(fiscalYear).capitalGains[asset];
}
