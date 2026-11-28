/**
 * Nepal income tax calculation per IRD slabs.
 *
 * Uses the Finance Act slab table for the requested fiscal year (default
 * 2081/82). Supports single / couple status, SSF members (skip 1% SST),
 * non-resident flat 25%, women rebate (10% off tax), disabled/pensioner
 * exemptions, and remote-area allowances.
 *
 * @example
 * calculateIncomeTax({ income: 1_000_000, status: "single" });
 * // { fiscalYear: "2081/82", grossIncome: 1000000, taxableIncome: 1000000,
 * //   tax: 85000, effectiveRate: 0.085, perBracket: [...], notes: [...] }
 */

import { getRates } from "./data/index.js";
import type {
  FiscalYear,
  IncomeTaxResult,
  SlabSet,
  TaxProfile,
  TaxSlab,
} from "./types.js";
import { ensureNonNegative, r2, r4 } from "./util.js";

const REMOTE_AREA_DEDUCTIONS: Record<NonNullable<TaxProfile["remoteArea"]>, number> = {
  A: 50_000,
  B: 40_000,
  C: 30_000,
  D: 20_000,
  E: 10_000,
};

/**
 * Disability exemption (Income Tax Act 2058 s.22): an *additional deduction*
 * equal to 50% of the amount prescribed under the first tax band (or the
 * person's actual income, whichever is lower).
 */
const DISABLED_EXEMPTION_RATE = 0.5;

/**
 * Pension exemption (Income Tax Act 2058 s.22): a deduction equal to the lower
 * of 25% of the amount prescribed under the first tax band and the actual
 * pension income.
 */
const PENSION_EXEMPTION_RATE = 0.25;

/** Pure function: apply a slab table to a taxable income amount. */
export function applySlabs(taxableIncome: number, slabs: SlabSet): {
  tax: number;
  perBracket: IncomeTaxResult["perBracket"];
} {
  ensureNonNegative(taxableIncome, "applySlabs");
  const perBracket: Array<{ bracket: TaxSlab; amountInBracket: number; tax: number }> = [];
  let tax = 0;
  let remaining = taxableIncome;
  for (const slab of slabs) {
    if (remaining <= 0) break;
    const span = slab.to - slab.from;
    const inBracket = Math.min(remaining, span);
    if (inBracket < 0) {
      throw new RangeError(
        `applySlabs: slab ${slab.from}-${slab.to} is not a valid (positive-width) band`,
      );
    }
    const slabTax = inBracket * slab.rate;
    perBracket.push({ bracket: slab, amountInBracket: r2(inBracket), tax: r2(slabTax) });
    tax += slabTax;
    remaining -= inBracket;
  }
  if (remaining > 0) {
    throw new RangeError(
      `applySlabs: slab table does not cover the full taxable income (${remaining} left over)`,
    );
  }
  return { tax: r2(tax), perBracket };
}

/**
 * The basic exemption for a filing status = the amount prescribed under the
 * first tax band (the `to` of the first slab).
 */
function basicExemption(slabs: SlabSet): number {
  return slabs[0]?.to ?? 0;
}

/** Income tax options. */
export interface IncomeTaxOptions {
  /** Annual gross income (NPR rupees). */
  readonly income: number;
  /** Filing status — defaults to `"single"`. */
  readonly status?: TaxProfile["status"];
  /** Fiscal year — defaults to current. */
  readonly fiscalYear?: FiscalYear;
  /** Tax-payer profile flags. */
  readonly profile?: Omit<TaxProfile, "status">;
  /** Pre-calculated total deductions to subtract from gross. */
  readonly deductions?: number;
}

/**
 * Calculate income tax for an individual / sole proprietor.
 *
 * Returns the slab-applied tax (after rebates and rounding). For full
 * payroll-style breakdown including SSF/PF/insurance deductions, use
 * `calculatePayroll` instead.
 *
 * Section 22 allowances (`isDisabled`, `isPensioner`, `remoteArea`) are
 * deducted from total income before the slabs are applied.
 *
 * @example
 * calculateIncomeTax({ income: 800_000, status: "single" }).tax;
 * // 5000  + 20000 + 20000 = 45000
 */
export function calculateIncomeTax(options: IncomeTaxOptions): IncomeTaxResult {
  const {
    income,
    status = "single",
    fiscalYear,
    profile = {},
    deductions = 0,
  } = options;
  ensureNonNegative(income, "calculateIncomeTax");
  ensureNonNegative(deductions, "calculateIncomeTax");

  const rates = getRates(fiscalYear);
  const fullProfile: TaxProfile = { ...profile, status };
  const notes: string[] = [];

  // Non-resident — flat rate.
  if (fullProfile.residency === "non-resident") {
    const tax = r2(Math.max(0, income - deductions) * 0.25);
    notes.push("Non-resident flat 25%");
    return {
      fiscalYear: rates.fiscalYear,
      grossIncome: income,
      taxableIncome: r2(Math.max(0, income - deductions)),
      tax,
      effectiveRate: income > 0 ? r4(tax / income) : 0,
      perBracket: [],
      notes,
    };
  }

  let slabs = status === "couple" ? rates.slabsCouple : rates.slabsSingle;

  // SSF members are exempt from the 1% SST slab — replace with 0%.
  if (fullProfile.isSSFMember) {
    slabs = slabs.map((s, i) => (i === 0 ? { ...s, rate: 0, label: "Exempt (SSF)" } : s));
    notes.push("SSF member: 1% SST exempt");
  }

  // Section 22 allowances are *deductions from total income* — they are not
  // modelled as widened tax bands.
  const exemption = basicExemption(slabs);
  let extraDeduction = 0;

  if (fullProfile.remoteArea) {
    const remote = REMOTE_AREA_DEDUCTIONS[fullProfile.remoteArea];
    extraDeduction += remote;
    notes.push(`Remote area ${fullProfile.remoteArea}: -Rs ${remote.toLocaleString()}`);
  }

  if (fullProfile.isDisabled) {
    const disabled = Math.min(DISABLED_EXEMPTION_RATE * exemption, income);
    extraDeduction += disabled;
    notes.push(`Disabled exemption: -Rs ${disabled.toLocaleString()}`);
  }

  if (fullProfile.isPensioner) {
    const pensionCap = PENSION_EXEMPTION_RATE * exemption;
    const pension =
      fullProfile.pensionIncome !== undefined
        ? Math.min(pensionCap, fullProfile.pensionIncome)
        : pensionCap;
    extraDeduction += pension;
    notes.push(`Pension exemption: -Rs ${pension.toLocaleString()}`);
  }

  const taxable = Math.max(0, income - deductions - extraDeduction);
  const { tax: rawTax, perBracket } = applySlabs(taxable, slabs);

  // Women rebate: 10% off the computed tax (employment income, single only).
  let tax = rawTax;
  if (fullProfile.isWomanRebate && status === "single") {
    tax = r2(rawTax * 0.9);
    notes.push("Women rebate: 10% reduction");
  }

  return {
    fiscalYear: rates.fiscalYear,
    grossIncome: income,
    taxableIncome: r2(taxable),
    tax,
    effectiveRate: income > 0 ? r4(tax / income) : 0,
    perBracket,
    notes,
  };
}

/** Quick helper: get the slab table for a status & FY. */
export function getSlabs(
  status: TaxProfile["status"] = "single",
  fiscalYear?: FiscalYear,
): SlabSet {
  const rates = getRates(fiscalYear);
  return status === "couple" ? rates.slabsCouple : rates.slabsSingle;
}

/**
 * Effective tax rate (= tax / income) for a given income.
 *
 * @example
 * getEffectiveRate(1_000_000);   // 0.085
 */
export function getEffectiveRate(
  income: number,
  status: TaxProfile["status"] = "single",
  fiscalYear?: FiscalYear,
): number {
  ensureNonNegative(income, "getEffectiveRate");
  if (income === 0) return 0;
  const result = calculateIncomeTax({ income, status, fiscalYear });
  return result.effectiveRate;
}

/**
 * Marginal rate at a given income level — the rate of the tax bracket
 * containing this income. At an exact slab boundary the lower band's rate is
 * returned (the slab comparison is inclusive of its upper bound).
 *
 * @example
 * getMarginalRate(900_000);   // 0.2
 */
export function getMarginalRate(
  income: number,
  status: TaxProfile["status"] = "single",
  fiscalYear?: FiscalYear,
): number {
  ensureNonNegative(income, "getMarginalRate");
  const slabs = getSlabs(status, fiscalYear);
  for (const s of slabs) {
    if (income >= s.from && income <= s.to) return s.rate;
  }
  // Above all brackets — return top rate.
  return slabs[slabs.length - 1]?.rate ?? 0;
}
