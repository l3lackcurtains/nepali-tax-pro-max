/**
 * Nepal income tax / TDS / VAT / SSF / PF / capital gains rates for
 * **Fiscal Year 2083/84** (Shrawan 1, 2083 → Ashad end, 2084 ≈ 2026-07-17 → 2027-07-16).
 *
 * Source: **Finance Act 2083 (Act no. 10 of 2083)**, published in the Nepal
 * Gazette on 30 Ashad 2083 (14 July 2026) and in force for most provisions
 * from 1 Shrawan 2083 (17 July 2026). Income tax amendments are in its
 * section 57; VAT amendments in section 55.
 *
 * ## ⚠️ CAPITAL GAINS — TWO READINGS, THE LATER NOTICE WINS HERE
 *
 * The Finance Act 2083 **rewrote** the personal income tax table (s.57, which
 * replaced sub-section (1) of Schedule 1, section 1 of the Income Tax Act
 * 2058 and deleted the couple ladder outright). As part of that rewrite the
 * Act **raised** the capital-gains rates on non-business chargeable assets:
 *
 * | Asset (resident individual) | FY 2082/83 | Finance Act 2083 (original) | Gazette notice of 22 Sep 2026 (used here) |
 * |---|---|---|---|
 * | Listed shares held **more than** 365 days | 5% | 7.5% | **3.75%** |
 * | Listed shares held **365 days or less** | 7.5% | 10% | **5%** |
 * | Land / building held **more than** 5 years | 5% | 7.5% | **7.5%** |
 * | Land / building held **5 years or less** | 7.5% | 10% | **10%** |
 *
 * A gazette notice dated **22 September 2026** superseded the Act's original
 * figures for listed shares with **3.75% (held more than 365 days) and 5%
 * (held 365 days or less)** — i.e. the long-term holding again attracts the
 * lower rate. The table in this file follows that notice.
 *
 * **If your filing position follows the original Finance Act 2083 rates
 * (7.5% / 10% for listed shares), override `capitalGains` explicitly** when
 * calling `calculateCapitalGains`:
 *
 * ```ts
 * calculateCapitalGains({
 *   gain: 100_000,
 *   asset: "shares-listed",
 *   ownerType: "individual",
 *   holdingDays: 400,
 *   fiscalYear: "2083/84",
 *   capitalGains: {
 *     "shares-listed-individual-long": 0.075,   // Finance Act 2083 original
 *     "shares-listed-individual-short": 0.10,
 *   },
 * });
 * ```
 *
 * Sources for the capital-gains position:
 *  - Finance Act 2083 (Act no. 10 of 2083), gazette 30 Ashad 2083 — §57
 *  - IRD gazette notice of 22 September 2026 (3.75% / 5% for listed shares)
 *  - CMA (Chartered Accountants, Nepal) — "Capital Gains Tax on Listed Shares
 *    in Nepal - FY 2083/84": "The lower 3.75% rate applies only where the
 *    interest was held for more than 365 days. A holding of exactly 365 days
 *    remains in the 5% category; 366 days or more crosses that boundary."
 *  - IRD / NBSM circular on gain from disposal of listed securities
 *    (5% if held for more than 365 days, 7.5% if held for 365 days)
 *
 * ## Other FY 2083/84 changes captured here
 *
 *  - **Personal tax table rebuilt**: first band doubled to Rs 10,00,000 at
 *    the 1% Social Security Tax, top rate cut from 39% to 29% (27% plus a 2%
 *    surcharge above Rs 40,00,000).
 *  - **Couple ladder deleted** — one table for natural persons *and* couples.
 *  - **Donation cap** raised from Rs 1,00,000 to Rs 3,00,000 (still capped at
 *    the lower of 3 lakh and 5% of assessable income).
 *  - **Deposit-interest withholding** for natural persons stays at 6%.
 *  - **New 20% final withholding** on service fees / commission paid to an
 *    insurance agent who is a resident natural person.
 *  - **Exam / tuition / registration fees** paid to a foreign school or
 *    university: 15% → 5%.
 *  - **Consumer-committee withholding removed** (the 1.5% on payments above
 *    Rs 50 lakh) — the rate is therefore 0% in this FY.
 *  - **New 5% VAT rate** for ride-sharing platform collections and for
 *    electricity sold to final consumers; the 13% standard rate is unchanged.
 *
 * ## Assumptions
 *
 * The SSF contribution schedule (11% / 20%), the provident-fund rates
 * (10% / 10%), the entity tax rates (25% general, 30% for banks, insurance,
 * telecom, petroleum, capital market and tobacco/alcohol, 20% for special
 * industries and exports) and the VAT registration thresholds (Rs 50 lakh for
 * goods, Rs 30 lakh for services) were not changed by the Finance Act 2083
 * and are carried forward from FY 2081/82.
 *
 * **Verify before deploying for production tax filings.** Any subsequent IRD
 * notification supersedes this file — open a PR to add a new FY file rather
 * than mutating this one.
 *
 * Sources:
 *  - https://ird.gov.np  (Finance Act 2083)
 *  - https://mof.gov.np  (Budget Speech 2083/84)
 *  - https://ssf.gov.np  (SSF contribution schedule)
 */

import type { RatesSnapshot } from "../types.js";

export const RATES_FY_2083_84: RatesSnapshot = {
  fiscalYear: "2083/84",

  // Resident natural person — one table for individuals and couples
  // (the separate couple ladder was deleted by the Finance Act 2083).
  slabsSingle: [
    { from: 0, to: 1_000_000, rate: 0.01, label: "SST" },
    { from: 1_000_000, to: 1_500_000, rate: 0.10 },
    { from: 1_500_000, to: 2_500_000, rate: 0.20 },
    { from: 2_500_000, to: 4_000_000, rate: 0.27 },
    { from: 4_000_000, to: Infinity, rate: 0.29 },
  ],

  // Same table for couples.
  slabsCouple: [
    { from: 0, to: 1_000_000, rate: 0.01, label: "SST" },
    { from: 1_000_000, to: 1_500_000, rate: 0.10 },
    { from: 1_500_000, to: 2_500_000, rate: 0.20 },
    { from: 2_500_000, to: 4_000_000, rate: 0.27 },
    { from: 4_000_000, to: Infinity, rate: 0.29 },
  ],

  // TDS rates by category. All as fractions.
  tds: {
    salary: 0,                          // Uses slabs (handled separately).
    rent: 0.10,                         // House/land to individual.
    "rent-vehicle": 0.015,              // Commercial vehicle, VAT-registered.
    "service-vat-registered": 0.015,    // Service to VAT-registered vendor.
    "service-non-vat": 0.15,            // Service to non-VAT vendor.
    "service-non-resident": 0.15,       // Service paid to non-resident.
    royalty: 0.15,
    "dividend-resident": 0.05,
    "dividend-non-resident": 0.05,
    "interest-bank-individual": 0.06,   // Bank interest to natural person.
    "interest-other": 0.15,
    commission: 0.15,
    "insurance-agent": 0.20,            // New in FY 2083/84 — final withholding.
    lottery: 0.25,                      // Lottery / windfall gain.
    "meeting-allowance": 0.15,
    "aircraft-lease": 0.10,
    "reinsurance-non-resident": 0.015,
    "consumer-committee": 0,             // Withholding removed in FY 2083/84.
    "exam-fee": 0.05,                   // 15% → 5% for foreign institutions.
  },

  vat: {
    rate: 0.13,
    // New in FY 2083/84: 5% on ride-sharing platform collections and on
    // electricity sold to final consumers.
    rateReduced: 0.05,
    thresholdGoods: 5_000_000,
    thresholdService: 3_000_000,
  },

  // Capital gains — see the header note for the 22 Sep 2026 gazette notice.
  capitalGains: {
    "shares-listed-individual-short": 0.05,
    "shares-listed-individual-long": 0.0375,
    "shares-listed-entity": 0.10,
    "shares-listed-promoter": 0.10,
    "shares-unlisted-individual": 0.10,
    "shares-unlisted-entity": 0.15,
    "land-individual-short": 0.10,
    "land-individual-long": 0.075,
    "land-entity": 0.015,
  },

  // Entity rates — left unchanged by the Finance Act 2083.
  corporate: {
    standard: 0.25,
    "bank-financial": 0.30,
    insurance: 0.30,
    telecom: 0.30,
    petroleum: 0.30,
    "capital-market": 0.30,
    "special-industry": 0.20,
    export: 0.20,
    "tobacco-alcohol": 0.30,
  },

  ssf: {
    employee: 0.11,    // 11% of basic
    employer: 0.20,    // 20% of basic
    breakdown: {
      medical: 0.0322,
      accident: 0.0140,
      dependent: 0.0027,
      retirement: 0.2611,
    },
  },

  pf: {
    employee: 0.10,
    employer: 0.10,
  },

  deductionCaps: {
    // Lowest of the actual contribution, Rs 500,000 and 1/3 of assessable
    // income (the 1/3 limb is not modelled by this library).
    retirement: 500_000,         // Non-SSF members (PF / CIT / pension fund)
    retirementSsf: 500_000,      // SSF members
    lifeInsurance: 40_000,       // Unchanged.
    healthInsurance: 20_000,     // Unchanged.
    donation: 300_000,           // Raised from Rs 1,00,000.
    donationPercentOfTaxableIncome: 0.05,
  },

  sourceUrl: "https://ird.gov.np",
};
