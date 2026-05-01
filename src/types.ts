/**
 * Shared types for `nepali-tax-pro-max`.
 *
 * All amounts are NPR rupees (`number`). Internally, sensitive arithmetic
 * uses paisa-precise rounding. For paisa-precise math callers should pre-round
 * inputs (e.g. via `Math.round(x * 100) / 100`).
 */

/** Nepali fiscal year identifier, e.g. `"2081/82"`. */
export type FiscalYear = `${number}/${number}`;

/** Marital tax filing status. */
export type FilingStatus = "single" | "couple";

/** A single income tax slab bracket. */
export interface TaxSlab {
  /** Lower bound (inclusive), in NPR. */
  readonly from: number;
  /** Upper bound (inclusive). `Infinity` for the top bracket. */
  readonly to: number;
  /** Marginal tax rate as a fraction (e.g. `0.10` for 10%). */
  readonly rate: number;
  /** Optional label like `"SST"` for the 1% Social Security Tax slab. */
  readonly label?: string;
}

/** Income tax slab table for one filing status. */
export type SlabSet = readonly TaxSlab[];

/** TDS payment categories with their default rates. */
export type TdsCategory =
  | "salary"
  | "rent"
  | "rent-vehicle"
  | "service-vat-registered"
  | "service-non-vat"
  | "service-non-resident"
  | "royalty"
  | "dividend-resident"
  | "dividend-non-resident"
  | "interest-bank-individual"
  | "interest-other"
  | "commission"
  | "lottery"
  | "meeting-allowance"
  | "aircraft-lease"
  | "reinsurance-non-resident"
  | "consumer-committee"
  | "exam-fee";

/** Capital gains asset categories. */
export type CapitalGainsAsset =
  | "shares-listed-individual-short"
  | "shares-listed-individual-long"
  | "shares-listed-entity"
  | "shares-listed-promoter"
  | "shares-unlisted-individual"
  | "shares-unlisted-entity"
  | "land-individual-short"
  | "land-individual-long"
  | "land-entity";

/** Corporate tax categories. */
export type CorporateCategory =
  | "standard"
  | "bank-financial"
  | "insurance"
  | "telecom"
  | "petroleum"
  | "capital-market"
  | "special-industry"
  | "export"
  | "tobacco-alcohol";

/** Annual rate snapshot for a fiscal year. */
export interface RatesSnapshot {
  readonly fiscalYear: FiscalYear;
  readonly slabsSingle: SlabSet;
  readonly slabsCouple: SlabSet;
  readonly tds: Readonly<Record<TdsCategory, number>>;
  readonly vat: { readonly rate: number; readonly thresholdGoods: number; readonly thresholdService: number };
  readonly capitalGains: Readonly<Record<CapitalGainsAsset, number>>;
  readonly corporate: Readonly<Record<CorporateCategory, number>>;
  readonly ssf: {
    readonly employee: number;
    readonly employer: number;
    readonly breakdown: { readonly medical: number; readonly accident: number; readonly dependent: number; readonly retirement: number };
  };
  readonly pf: { readonly employee: number; readonly employer: number };
  readonly deductionCaps: {
    readonly retirement: number;
    readonly retirementSsf: number;
    readonly lifeInsurance: number;
    readonly healthInsurance: number;
    readonly donation: number;
    readonly donationPercentOfTaxableIncome: number;
  };
  readonly sourceUrl?: string;
}

/** Profile of a tax-paying individual that affects calculations. */
export interface TaxProfile {
  readonly status: FilingStatus;
  /** Member of Social Security Fund — exempts from 1% SST and unlocks higher retirement cap. */
  readonly isSSFMember?: boolean;
  /** Disabled person — gets +50% on basic exemption. */
  readonly isDisabled?: boolean;
  /**
   * Female with employment-only income — 10% rebate on tax.
   * Applies to `status: "single"` only (couples claim deduction differently).
   */
  readonly isWomanRebate?: boolean;
  /** Pensioner — gets +25% on basic exemption. */
  readonly isPensioner?: boolean;
  /** Remote area category A-E (deduction Rs 10k–50k). */
  readonly remoteArea?: "A" | "B" | "C" | "D" | "E";
  /** Resident or non-resident — non-resident is flat 25%. */
  readonly residency?: "resident" | "non-resident";
}

/** Result of an income tax calculation. */
export interface IncomeTaxResult {
  readonly fiscalYear: FiscalYear;
  readonly grossIncome: number;
  readonly taxableIncome: number;
  readonly tax: number;
  /** Effective rate as a fraction (4 decimal places, e.g. `0.0669` = 6.69%). */
  readonly effectiveRate: number;
  readonly perBracket: ReadonlyArray<{
    readonly bracket: TaxSlab;
    readonly amountInBracket: number;
    readonly tax: number;
  }>;
  readonly notes: readonly string[];
}

/** Salary deductions input. */
export interface SalaryDeductions {
  /** Approved retirement contribution (PF/CIT/SSF retirement portion). */
  readonly retirement?: number;
  /** Life insurance premium (capped). */
  readonly lifeInsurance?: number;
  /** Health insurance premium (capped). */
  readonly healthInsurance?: number;
  /** Donation to approved charities (capped). */
  readonly donation?: number;
}

/** Full payroll calculation result. */
export interface PayrollResult {
  readonly fiscalYear: FiscalYear;
  readonly annualGross: number;
  readonly annualDeductions: number;
  readonly taxableIncome: number;
  readonly annualTax: number;
  readonly monthlyTds: number;
  readonly annualNet: number;
  readonly monthlyNet: number;
  readonly ssfEmployee: number;
  readonly ssfEmployer: number;
  readonly pfEmployee: number;
  readonly pfEmployer: number;
  readonly notes: readonly string[];
}

/** VAT calculation result. */
export interface VatResult {
  readonly base: number;
  readonly vat: number;
  readonly total: number;
  readonly rate: number;
  readonly inclusive: boolean;
}

/** Bill calculation (vendor invoice with VAT + TDS). */
export interface BillResult {
  readonly serviceAmount: number;
  readonly vat: number;
  readonly tds: number;
  readonly grossInvoice: number;
  readonly payableToVendor: number;
  readonly payableToGovtVAT: number;
  readonly payableToGovtTDS: number;
}
