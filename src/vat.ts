/**
 * VAT (Value Added Tax) — 13% standard rate on Nepali invoices.
 *
 * @example
 * calculateVAT(1000);                        // { base: 1000, vat: 130, total: 1130, ... }
 * calculateVAT(1130, { inclusive: true });   // { base: 1000, vat: 130, total: 1130, ... }
 * extractVAT(1130);                          // 130
 * isAboveVATThreshold(60_00_000, "goods")    // true
 */

import { getRates } from "./data/index.js";
import type { FiscalYear, VatResult } from "./types.js";
import { ensureNonNegative, r2 } from "./util.js";

/** Options for `calculateVAT`. */
export interface VatOptions {
  /** Whether the input amount is VAT-inclusive (default `false`). */
  readonly inclusive?: boolean;
  /** Fiscal year (default current). */
  readonly fiscalYear?: FiscalYear;
  /** Override VAT rate (default = current FY rate, 13%). */
  readonly rate?: number;
  /**
   * Use the fiscal year's **reduced** VAT rate instead of the standard one.
   *
   * The Finance Act 2083 introduced a 5% rate for ride-sharing platform
   * collections and for electricity sold to final consumers (FY 2083/84).
   * Fiscal years without a reduced rate fall back to the standard rate, so
   * this option is safe to pass for any year. Ignored when `rate` is given.
   */
  readonly reduced?: boolean;
}

/**
 * Compute VAT on a base amount. By default treats input as VAT-exclusive.
 * Pass `{ inclusive: true }` to back-out VAT from a tax-included total.
 *
 * @example
 * calculateVAT(1000)                         // exclusive: vat=130, total=1130
 * calculateVAT(1130, { inclusive: true })    // inclusive: base=1000, vat=130
 * calculateVAT(1000, { fiscalYear: "2083/84", reduced: true })   // vat=50
 */
export function calculateVAT(amount: number, options: VatOptions = {}): VatResult {
  ensureNonNegative(amount, "calculateVAT");
  const rates = getRates(options.fiscalYear);
  const rate =
    options.rate ??
    (options.reduced ? (rates.vat.rateReduced ?? rates.vat.rate) : rates.vat.rate);
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate > 1) {
    throw new RangeError(`calculateVAT: rate must be a finite fraction between 0 and 1, got ${rate}`);
  }
  if (options.inclusive) {
    const base = amount / (1 + rate);
    const vat = amount - base;
    return {
      base: r2(base),
      vat: r2(vat),
      total: r2(amount),
      rate,
      inclusive: true,
    };
  }
  const vat = amount * rate;
  return {
    base: r2(amount),
    vat: r2(vat),
    total: r2(amount + vat),
    rate,
    inclusive: false,
  };
}

/** Just return the VAT amount from an inclusive total. */
export function extractVAT(totalInclusive: number, fiscalYear?: FiscalYear): number {
  return calculateVAT(totalInclusive, { inclusive: true, fiscalYear }).vat;
}

/** Just return the VAT amount on top of an exclusive base. */
export function addVAT(base: number, fiscalYear?: FiscalYear): number {
  return calculateVAT(base, { inclusive: false, fiscalYear }).vat;
}

/**
 * Get the VAT rate for a fiscal year.
 *
 * @param fiscalYear - fiscal year (default = the pinned default FY).
 * @param tier - `"standard"` (13%) or `"reduced"` (5% from FY 2083/84).
 *               Years without a reduced rate return the standard rate.
 */
export function getVATRate(
  fiscalYear?: FiscalYear,
  tier: "standard" | "reduced" = "standard",
): number {
  const vat = getRates(fiscalYear).vat;
  if (tier === "reduced") return vat.rateReduced ?? vat.rate;
  return vat.rate;
}

/** Get the VAT-registration threshold for goods or services. */
export function getVATThreshold(
  type: "goods" | "service",
  fiscalYear?: FiscalYear,
): number {
  const rates = getRates(fiscalYear);
  if (type === "goods") return rates.vat.thresholdGoods;
  if (type === "service") return rates.vat.thresholdService;
  throw new TypeError(`getVATThreshold: unknown threshold type "${type}"`);
}

/** True if a turnover triggers mandatory VAT registration. */
export function isAboveVATThreshold(
  turnover: number,
  type: "goods" | "service",
  fiscalYear?: FiscalYear,
): boolean {
  return turnover >= getVATThreshold(type, fiscalYear);
}
