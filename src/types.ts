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
  /**
   * Rent paid by a resident person (10%). Note: house rent received by a
   * natural person is *not* subject to TDS — it is taxed by the local
   * municipality under the house rent tax.
   */
  | "rent"
  /** Rent of a vehicle / equipment paid to a VAT-registered rental business. */
  | "rent-vehicle"
  /** Service fee paid to a VAT-registered resident (or a VAT-exempt entity). */
  | "service-vat-registered"
  /** Service fee paid to a resident who is not VAT-registered. */
  | "service-non-vat"
  /** Service fee paid to a non-resident. */
  | "service-non-resident"
  /** Royalty, interest, commission and similar returns — the general rate. */
  | "royalty"
  /** Dividend distributed by a resident company — final withholding. */
  | "dividend-resident"
  /** Dividend paid to a non-resident — final withholding. */
  | "dividend-non-resident"
  /** Deposit / bond interest paid to a natural person — final withholding. */
  | "interest-bank-individual"
  /** Interest paid to entities and other interest returns. */
  | "interest-other"
  /** Commission and sales incentives. */
  | "commission"
  /**
   * Service fee / commission paid to an insurance agent who is a **resident
   * natural person** — 20% final withholding from FY 2083/84 (Finance Act
   * 2083). Before FY 2083/84 the general commission rate (15%) applied.
   */
  | "insurance-agent"
  /** Windfall gain (lottery, prize) — final withholding. */
  | "lottery"
  /** Meeting / sitting fee. */
  | "meeting-allowance"
  /** Lease of an aircraft. */
  | "aircraft-lease"
  /** Reinsurance premium paid to a non-resident. */
  | "reinsurance-non-resident"
  /** Payment made through a consumer committee above the statutory threshold. */
  | "consumer-committee"
  /** Registration, tuition and exam fees paid to a foreign institution. */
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
  readonly vat: {
    /** Standard VAT rate (13% for every FY shipped so far). */
    readonly rate: number;
    /**
     * Reduced VAT rate introduced by the Finance Act 2083 (5%) for
     * ride-sharing platform collections and electricity sold to final
     * consumers. Absent for fiscal years that had a single rate — the
     * reduced rate then falls back to `rate`.
     */
    readonly rateReduced?: number;
    readonly thresholdGoods: number;
    readonly thresholdService: number;
  };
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
  /**
   * Disabled person — gets an additional deduction of 50% of the basic
   * exemption (first tax band). Modelled as a deduction from total income,
   * not as a widened tax band.
   */
  readonly isDisabled?: boolean;
  /**
   * Female with employment-only income — 10% rebate on tax.
   * Applies to `status: "single"` only (couples claim deduction differently).
   */
  readonly isWomanRebate?: boolean;
  /**
   * Pensioner — gets a deduction of the lower of 25% of the basic exemption
   * and the actual pension income. Modelled as a deduction from total income,
   * not as a widened tax band.
   */
  readonly isPensioner?: boolean;
  /**
   * Gross annual pension income. Only used when `isPensioner` is `true`; the
   * pension exemption is capped at the lower of this amount and 25% of the
   * basic exemption. When omitted, the full 25% cap is allowed.
   */
  readonly pensionIncome?: number;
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
  /**
   * Tax-deductible deductions applied to arrive at `taxableIncome`
   * (retirement + life insurance + health insurance + donation, each capped
   * per the FY rules).
   */
  readonly annualDeductions: number;
  /**
   * Total employee deductions actually withheld from salary (uncapped).
   * Use this for payslip totals: `annualGross - annualWithheld - annualTax`
   * is exactly `annualNet`.
   */
  readonly annualWithheld: number;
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
