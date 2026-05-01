/**
 * `nepali-tax-pro-max` — Nepal IRD tax calculator suite.
 *
 * Covers income tax, TDS, VAT, capital gains, SSF, PF, CIT, payroll, and
 * corporate tax. Fiscal-year-aware (default 2081/82). Zero deps. ESM + CJS.
 *
 * @packageDocumentation
 *
 * @example Income tax
 * ```ts
 * import { calculateIncomeTax } from "nepali-tax-pro-max";
 * calculateIncomeTax({ income: 1_000_000, status: "single" });
 * // { tax: 85000, effectiveRate: 0.085, ... }
 * ```
 *
 * @example Payroll
 * ```ts
 * import { calculatePayroll } from "nepali-tax-pro-max";
 * calculatePayroll({
 *   monthlyBasic: 50_000,
 *   monthlyAllowances: 20_000,
 *   profile: { status: "single", isSSFMember: true },
 *   deductions: { lifeInsurance: 30_000 },
 * });
 * ```
 *
 * @example VAT + TDS bill
 * ```ts
 * import { calculateBill } from "nepali-tax-pro-max";
 * calculateBill({
 *   serviceAmount: 100_000,
 *   applyVAT: true,
 *   tdsType: "service-vat-registered",
 * });
 * ```
 */

// ---------- Data / rates ----------
export {
  DEFAULT_FISCAL_YEAR,
  RATES_BY_FY,
  RATES_FY_2081_82,
  getRates,
  getSupportedFiscalYears,
} from "./data/index.js";

// ---------- Income tax ----------
export {
  type IncomeTaxOptions,
  applySlabs,
  calculateIncomeTax,
  getEffectiveRate,
  getMarginalRate,
  getSlabs,
} from "./income-tax.js";

// ---------- TDS ----------
export {
  type SalaryTdsOptions,
  type SalaryTdsResult,
  type TdsOptions,
  type TdsResult,
  calculateSalaryTDS,
  calculateTDS,
  getTDSRate,
  totalDeductions,
} from "./tds.js";

// ---------- VAT ----------
export {
  type VatOptions,
  addVAT,
  calculateVAT,
  extractVAT,
  getVATRate,
  getVATThreshold,
  isAboveVATThreshold,
} from "./vat.js";

// ---------- Capital gains ----------
export {
  type CapitalGainsOptions,
  type CapitalGainsResult,
  calculateCapitalGains,
  getCapitalGainsRate,
} from "./capital-gains.js";

// ---------- SSF / PF / CIT ----------
export {
  type CitResult,
  type PfResult,
  type SsfResult,
  calculateCIT,
  calculatePF,
  calculateSSF,
} from "./contributions.js";

// ---------- Corporate tax ----------
export {
  type CorporateTaxOptions,
  type CorporateTaxResult,
  calculateCorporateTax,
  getCorporateRate,
} from "./corporate.js";

// ---------- Payroll ----------
export {
  type PayrollOptions,
  calculatePayroll,
} from "./payroll.js";

// ---------- Bill / invoice ----------
export {
  type BillOptions,
  calculateBill,
} from "./bill.js";

// ---------- Types ----------
export type {
  BillResult,
  CapitalGainsAsset,
  CorporateCategory,
  FilingStatus,
  FiscalYear,
  IncomeTaxResult,
  PayrollResult,
  RatesSnapshot,
  SalaryDeductions,
  SlabSet,
  TaxProfile,
  TaxSlab,
  TdsCategory,
  VatResult,
} from "./types.js";
