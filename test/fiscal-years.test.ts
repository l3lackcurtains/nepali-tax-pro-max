import { describe, expect, it } from "vitest";
import {
  DEFAULT_FISCAL_YEAR,
  RATES_BY_FY,
  RATES_FY_2081_82,
  RATES_FY_2082_83,
  RATES_FY_2083_84,
  calculateCapitalGains,
  calculateIncomeTax,
  calculatePayroll,
  calculateSalaryTDS,
  calculateTDS,
  calculateVAT,
  getRates,
  getSlabs,
  getSupportedFiscalYears,
  getTDSRate,
  getVATRate,
  totalDeductions,
} from "../src/index.js";

/**
 * Fiscal-year registry tests — FY 2082/83 and FY 2083/84 are opt-in via the
 * `fiscalYear` option; the default stays pinned at FY 2081/82 so no existing
 * computed tax amount shifts.
 */

describe("fiscal year registry", () => {
  it("resolves every shipped fiscal year", () => {
    expect(getRates("2081/82")).toBe(RATES_FY_2081_82);
    expect(getRates("2082/83")).toBe(RATES_FY_2082_83);
    expect(getRates("2083/84")).toBe(RATES_FY_2083_84);
    expect(getRates("2081/82").fiscalYear).toBe("2081/82");
    expect(getRates("2082/83").fiscalYear).toBe("2082/83");
    expect(getRates("2083/84").fiscalYear).toBe("2083/84");
  });

  it("lists all three fiscal years", () => {
    expect(getSupportedFiscalYears()).toEqual(["2081/82", "2082/83", "2083/84"]);
    expect(RATES_BY_FY.size).toBe(3);
  });

  it("still rejects a fiscal year that is not shipped", () => {
    expect(() => getRates("2079/80" as never)).toThrow(RangeError);
  });
});

describe("default fiscal year is pinned", () => {
  it("DEFAULT_FISCAL_YEAR is still 2081/82", () => {
    expect(DEFAULT_FISCAL_YEAR).toBe("2081/82");
  });

  it("a call without fiscalYear produces the pre-existing numbers", () => {
    // Guard against accidental default drift when new FY files are added.
    expect(calculateIncomeTax({ income: 1_000_000, status: "single" }).tax).toBe(85_000);
    expect(calculateIncomeTax({ income: 1_000_000, status: "couple" }).tax).toBe(66_000);
    expect(calculateSalaryTDS({ annualIncome: 1_000_000 }).annualTax).toBe(85_000);
    expect(getVATRate()).toBe(0.13);

    const payroll = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 20_000,
      festivalBonus: true,
      profile: { status: "single", isSSFMember: true },
    });
    expect(payroll.fiscalYear).toBe("2081/82");
    expect(payroll.annualGross).toBe(910_000);
    expect(payroll.annualTax).toBe(47_700);
    expect(payroll.annualNet).toBe(790_800);
    expect(payroll.monthlyNet).toBe(65_900);
  });

  it("getRates() with no argument still returns FY 2081/82", () => {
    expect(getRates()).toBe(RATES_FY_2081_82);
    expect(getRates().fiscalYear).toBe("2081/82");
  });
});

describe("FY 2082/83", () => {
  it("keeps the FY 2081/82 income tax slabs", () => {
    expect(getSlabs("single", "2082/83")).toEqual(getSlabs("single", "2081/82"));
    expect(getSlabs("couple", "2082/83")).toEqual(getSlabs("couple", "2081/82"));
    expect(calculateIncomeTax({ income: 1_000_000, fiscalYear: "2082/83" }).tax).toBe(85_000);
    expect(calculateIncomeTax({ income: 1_000_000, status: "couple", fiscalYear: "2082/83" }).tax).toBe(66_000);
  });

  it("raises deposit interest withholding to 6%", () => {
    expect(getTDSRate("interest-bank-individual", "2081/82")).toBe(0.05);
    expect(getTDSRate("interest-bank-individual", "2082/83")).toBe(0.06);
    expect(calculateTDS({ amount: 100_000, type: "interest-bank-individual", fiscalYear: "2082/83" }).tds).toBe(6_000);
  });

  it("keeps every other rate identical to FY 2081/82", () => {
    const a = getRates("2081/82");
    const b = getRates("2082/83");
    expect(b.slabsSingle).toEqual(a.slabsSingle);
    expect(b.slabsCouple).toEqual(a.slabsCouple);
    expect(b.capitalGains).toEqual(a.capitalGains);
    expect(b.corporate).toEqual(a.corporate);
    expect(b.ssf).toEqual(a.ssf);
    expect(b.pf).toEqual(a.pf);
    expect(b.deductionCaps).toEqual(a.deductionCaps);
    expect(b.vat.rate).toBe(a.vat.rate);
    expect(b.vat.rateReduced).toBeUndefined();

    const changed = (Object.keys(a.tds) as Array<keyof typeof a.tds>).filter(
      (k) => a.tds[k] !== b.tds[k],
    );
    // Only the deposit-interest rate moved in FY 2082/83.
    expect(changed).toEqual(["interest-bank-individual"]);
  });
});

describe("FY 2083/84 — personal income tax", () => {
  it("applies the rebuilt slab table marginally at every boundary", () => {
    // 0–1,000,000 @1% | 1,000,000–1,500,000 @10% | 1,500,000–2,500,000 @20%
    // | 2,500,000–4,000,000 @27% | above 4,000,000 @29%
    expect(calculateIncomeTax({ income: 1_000_000, fiscalYear: "2083/84" }).tax).toBe(10_000);
    expect(calculateIncomeTax({ income: 1_500_000, fiscalYear: "2083/84" }).tax).toBe(60_000);
    expect(calculateIncomeTax({ income: 2_500_000, fiscalYear: "2083/84" }).tax).toBe(260_000);
    expect(calculateIncomeTax({ income: 4_000_000, fiscalYear: "2083/84" }).tax).toBe(665_000);
    expect(calculateIncomeTax({ income: 4_000_001, fiscalYear: "2083/84" }).tax).toBe(665_000.29);
    expect(calculateIncomeTax({ income: 5_000_000, fiscalYear: "2083/84" }).tax).toBe(955_000);
  });

  it("uses one table for couples and individuals", () => {
    expect(getSlabs("couple", "2083/84")).toEqual(getSlabs("single", "2083/84"));
    expect(calculateIncomeTax({ income: 1_000_000, status: "couple", fiscalYear: "2083/84" }).tax).toBe(10_000);
    expect(calculateIncomeTax({ income: 1_000_000, status: "single", fiscalYear: "2083/84" }).tax).toBe(10_000);
  });

  it("keeps the SSF member exemption on the widened first band", () => {
    expect(calculateIncomeTax({ income: 1_000_000, profile: { isSSFMember: true }, fiscalYear: "2083/84" }).tax).toBe(0);
    expect(calculateIncomeTax({ income: 1_000_000, profile: { isSSFMember: true }, fiscalYear: "2083/84" }).taxableIncome).toBe(1_000_000);
  });

  it("scales the section 22 exemptions off the new first band", () => {
    // 50% of the Rs 10,00,000 first band = Rs 5,00,000.
    const disabled = calculateIncomeTax({ income: 1_000_000, profile: { isDisabled: true }, fiscalYear: "2083/84" });
    expect(disabled.taxableIncome).toBe(500_000);
    expect(disabled.tax).toBe(5_000);
  });
});

describe("FY 2083/84 — TDS", () => {
  it("adds the 20% insurance-agent withholding", () => {
    expect(getTDSRate("insurance-agent", "2083/84")).toBe(0.20);
    const r = calculateTDS({ amount: 100_000, type: "insurance-agent", fiscalYear: "2083/84" });
    expect(r.rate).toBe(0.20);
    expect(r.tds).toBe(20_000);
    expect(r.netToVendor).toBe(80_000);
  });

  it("keeps the general commission rate for earlier fiscal years", () => {
    expect(getTDSRate("insurance-agent", "2081/82")).toBe(0.15);
    expect(getTDSRate("insurance-agent", "2082/83")).toBe(0.15);
    expect(getTDSRate("insurance-agent")).toBe(0.15);
  });

  it("removes the consumer-committee withholding", () => {
    expect(getTDSRate("consumer-committee", "2083/84")).toBe(0);
    expect(calculateTDS({ amount: 1_000_000, type: "consumer-committee", fiscalYear: "2083/84" }).tds).toBe(0);
    expect(getTDSRate("consumer-committee", "2082/83")).toBe(0.015);
  });

  it("reduces the exam fee to 5% and keeps deposit interest at 6%", () => {
    expect(getTDSRate("exam-fee", "2083/84")).toBe(0.05);
    expect(getTDSRate("exam-fee", "2082/83")).toBe(0.15);
    expect(getTDSRate("interest-bank-individual", "2083/84")).toBe(0.06);
  });
});

describe("FY 2083/84 — VAT", () => {
  it("keeps 13% as the standard rate", () => {
    expect(getVATRate("2083/84")).toBe(0.13);
    const r = calculateVAT(1_000, { fiscalYear: "2083/84" });
    expect(r.vat).toBe(130);
    expect(r.total).toBe(1_130);
    expect(r.rate).toBe(0.13);
  });

  it("exposes the new 5% reduced rate", () => {
    expect(getVATRate("2083/84", "reduced")).toBe(0.05);
    const r = calculateVAT(1_000, { fiscalYear: "2083/84", reduced: true });
    expect(r.vat).toBe(50);
    expect(r.total).toBe(1_050);
    expect(r.rate).toBe(0.05);
    expect(r.base).toBe(1_000);
  });

  it("backs the reduced rate out of an inclusive amount", () => {
    const r = calculateVAT(1_050, { fiscalYear: "2083/84", reduced: true, inclusive: true });
    expect(r.base).toBe(1_000);
    expect(r.vat).toBe(50);
    expect(r.total).toBe(1_050);
  });

  it("falls back to the standard rate for fiscal years without one", () => {
    expect(getVATRate("2081/82", "reduced")).toBe(0.13);
    expect(getVATRate("2082/83", "reduced")).toBe(0.13);
    expect(calculateVAT(1_000, { fiscalYear: "2081/82", reduced: true }).vat).toBe(130);
    expect(calculateVAT(1_000, { fiscalYear: "2082/83", reduced: true }).vat).toBe(130);
    expect(calculateVAT(1_000, { reduced: true }).vat).toBe(130);
  });

  it("lets an explicit rate override win over the reduced tier", () => {
    expect(calculateVAT(1_000, { fiscalYear: "2083/84", reduced: true, rate: 0.13 }).vat).toBe(130);
  });
});

describe("FY 2083/84 — deductions and capital gains", () => {
  it("raises the donation cap to Rs 3,00,000", () => {
    expect(totalDeductions({ donation: 500_000 }, "2083/84")).toBe(300_000);
    expect(totalDeductions({ donation: 500_000 }, "2081/82")).toBe(100_000);
    expect(totalDeductions({ lifeInsurance: 100_000 }, "2083/84")).toBe(40_000);
    expect(totalDeductions({ healthInsurance: 50_000 }, "2083/84")).toBe(20_000);
    expect(getRates("2083/84").deductionCaps.retirement).toBe(500_000);
    expect(getRates("2083/84").deductionCaps.retirementSsf).toBe(500_000);
  });

  it("applies the 22 Sep 2026 gazette listed-share rates", () => {
    const long = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 400,
      fiscalYear: "2083/84",
    });
    expect(long.rate).toBe(0.0375);
    expect(long.tax).toBe(3_750);

    const short = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 300,
      fiscalYear: "2083/84",
    });
    expect(short.rate).toBe(0.05);
    expect(short.tax).toBe(5_000);
  });

  it("applies the land rates", () => {
    const long = calculateCapitalGains({
      gain: 100_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 1_826,
      fiscalYear: "2083/84",
    });
    expect(long.rate).toBe(0.075);

    const short = calculateCapitalGains({
      gain: 100_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 1_000,
      fiscalYear: "2083/84",
    });
    expect(short.rate).toBe(0.10);
  });

  it("keeps the entity, promoter and unlisted rates unchanged", () => {
    const a = getRates("2081/82").capitalGains;
    const b = getRates("2083/84").capitalGains;
    expect(b["shares-listed-entity"]).toBe(a["shares-listed-entity"]);
    expect(b["shares-listed-promoter"]).toBe(a["shares-listed-promoter"]);
    expect(b["shares-unlisted-individual"]).toBe(a["shares-unlisted-individual"]);
    expect(b["shares-unlisted-entity"]).toBe(a["shares-unlisted-entity"]);
    expect(b["land-entity"]).toBe(a["land-entity"]);
  });

  it("allows the original Finance Act 2083 rates to be overridden explicitly", () => {
    const r = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 400,
      fiscalYear: "2083/84",
      capitalGains: {
        "shares-listed-individual-long": 0.075,
        "shares-listed-individual-short": 0.10,
      },
    });
    expect(r.rate).toBe(0.075);
    expect(r.tax).toBe(7_500);
  });

  it("rejects an out-of-range override", () => {
    expect(() =>
      calculateCapitalGains({
        gain: 100_000,
        asset: "land",
        ownerType: "individual",
        fiscalYear: "2083/84",
        capitalGains: { "land-individual-short": 1.5 },
      }),
    ).toThrow(RangeError);
  });
});
