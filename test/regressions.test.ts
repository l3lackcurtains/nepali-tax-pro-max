import { describe, expect, it } from "vitest";
import {
  applySlabs,
  calculateCapitalGains,
  calculateCIT,
  calculateIncomeTax,
  calculatePayroll,
  calculatePF,
  calculateSalaryTDS,
  calculateVAT,
  getEffectiveRate,
  getMarginalRate,
  getRates,
  getTDSRate,
  getVATThreshold,
  totalDeductions,
} from "../src/index.js";
import type { TaxProfile } from "../src/types.js";

/**
 * Regression tests for defects found during the 2026/27 correctness audit.
 *
 * Regression tests plus guard tests for behaviour that was already correct.
 * Most failed against the pre-fix source; the slab-arithmetic and explicit
 * `totalDeductions` guards did not.
 */

describe("regression: marginal rate helpers", () => {
  it("getMarginalRate(0) returns the first bracket rate, not the top rate", () => {
    // Was: 0.39 (the top bracket) because the slab scan used `income > s.from`,
    // which excludes income 0 from the first slab.
    expect(getMarginalRate(0)).toBe(0.01);
    expect(getMarginalRate(1)).toBe(0.01);
    expect(getMarginalRate(500_000)).toBe(0.01);
    expect(getMarginalRate(500_001)).toBe(0.10);
  });

  it("getMarginalRate rejects a negative income", () => {
    // Was: silently returned the top marginal rate (0.39) for negative income.
    expect(() => getMarginalRate(-1)).toThrow(RangeError);
  });

  it("getEffectiveRate rejects a negative income", () => {
    // Was: silently returned 0.
    expect(() => getEffectiveRate(-1)).toThrow(RangeError);
    expect(getEffectiveRate(0)).toBe(0);
  });
});

describe("regression: capital gains holding-period boundary", () => {
  it("listed shares need MORE than 365 days for the long-term rate", () => {
    // s.24: 5% only when held for more than 365 days; exactly 365 days is
    // still short-term (7.5%). Was: `>= 365` → 5% at exactly 365 days.
    const at365 = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 365,
    });
    expect(at365.rate).toBe(0.075);
    expect(at365.tax).toBe(7_500);

    const at366 = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 366,
    });
    expect(at366.rate).toBe(0.05);
    expect(at366.tax).toBe(5_000);
  });

  it("land needs MORE than 5 years for the long-term rate", () => {
    // s.24: 5% only when owned for more than 5 years; exactly 1,825 days
    // (= 5 × 365) is still short-term (7.5%). Was: `>= 1825` → 5%.
    const at1825 = calculateCapitalGains({
      gain: 100_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 1825,
    });
    expect(at1825.rate).toBe(0.075);

    const at1826 = calculateCapitalGains({
      gain: 100_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 1826,
    });
    expect(at1826.rate).toBe(0.05);
  });

  it("the documented @example produces the documented numbers", () => {
    // The old JSDoc example used `asset: "shares-listed-individual"` (not a
    // valid option — it silently fell through to the land branch) plus an
    // invalid `listed: true` property, and claimed tax 5,000.
    const r = calculateCapitalGains({
      asset: "shares-listed",
      gain: 100_000,
      holdingDays: 400,
      ownerType: "individual",
    });
    expect(r.tax).toBe(5_000);
    expect(r.rate).toBe(0.05);
    expect(r.asset).toBe("shares-listed-individual-long");
  });

  it("rejects a negative holding period", () => {
    expect(() =>
      calculateCapitalGains({
        gain: 100,
        asset: "land",
        ownerType: "individual",
        holdingDays: -1,
      }),
    ).toThrow(RangeError);
  });
});

describe("regression: payroll net-pay identity", () => {
  it("annualNet = gross − withheld deductions − tax", () => {
    const r = calculatePayroll({
      monthlyBasic: 100_000,
      monthlyAllowances: 0,
      festivalBonus: true,
      profile: { status: "single" },
      deductions: { lifeInsurance: 40_000, healthInsurance: 20_000 },
    });
    expect(r.annualGross).toBe(1_300_000);
    expect(r.annualWithheld).toBe(190_000);
    expect(r.annualTax).toBe(118_000);
    expect(r.annualNet).toBe(r.annualGross - r.annualWithheld - r.annualTax);
    expect(r.annualNet).toBe(992_000);
    expect(r.monthlyNet).toBeCloseTo(r.annualNet / 12, 2);
  });

  it("insurance / health / donation are withheld from net pay", () => {
    // Was: only the SSF/PF employee contribution was subtracted from net pay,
    // so take-home was overstated by the voluntary deductions.
    const withDeductions = calculatePayroll({
      monthlyBasic: 100_000,
      monthlyAllowances: 0,
      festivalBonus: false,
      profile: { status: "single" },
      deductions: { lifeInsurance: 40_000, healthInsurance: 20_000, donation: 50_000 },
    });
    const without = calculatePayroll({
      monthlyBasic: 100_000,
      monthlyAllowances: 0,
      festivalBonus: false,
      profile: { status: "single" },
    });
    // Rs 110,000 extra withheld, less the tax saved on those deductions.
    const taxSaved = without.annualTax - withDeductions.annualTax;
    expect(withDeductions.annualWithheld - without.annualWithheld).toBe(110_000);
    expect(withDeductions.annualNet).toBe(without.annualNet - (110_000 - taxSaved));
    expect(withDeductions.annualNet).toBe(891_000);
    expect(without.annualNet).toBe(971_000);
  });

  it("holds across a spread of payroll configurations", () => {
    const configs = [
      { monthlyBasic: 50_000, monthlyAllowances: 10_000, festivalBonus: true, profile: { status: "single" as const } },
      { monthlyBasic: 120_000, monthlyAllowances: 30_000, festivalBonus: true, profile: { status: "couple" as const, isSSFMember: true } },
      { monthlyBasic: 300_000, monthlyAllowances: 0, festivalBonus: false, profile: { status: "single" as const } },
      { monthlyBasic: 75_000, monthlyAllowances: 0, festivalBonus: true, profile: { status: "single" as const, isSSFMember: true }, deductions: { lifeInsurance: 30_000, donation: 20_000 } },
    ];
    for (const cfg of configs) {
      const r = calculatePayroll(cfg);
      expect(r.annualNet).toBeCloseTo(r.annualGross - r.annualWithheld - r.annualTax, 2);
      expect(r.taxableIncome).toBeCloseTo(r.annualGross - r.annualDeductions, 2);
      expect(r.monthlyNet).toBeCloseTo(r.annualNet / 12, 2);
    }
  });

  it("rejects a non-positive number of months", () => {
    // Was: `months: 0` produced a division by zero surfaced as
    // "r2: non-finite Infinity".
    expect(() => calculatePayroll({ monthlyBasic: 1_000, months: 0 })).toThrow(RangeError);
    expect(() => calculatePayroll({ monthlyBasic: 1_000, months: 1.5 })).toThrow(RangeError);
  });
});

describe("regression: retirement contribution cap", () => {
  it("caps PF / CIT retirement contributions at Rs 500,000 (not Rs 300,000)", () => {
    // FY 2081/82: the retirement-contribution deduction is the lowest of the
    // actual contribution, Rs 500,000 and 1/3 of assessable income. The
    // Rs 500,000 ceiling applies to every approved retirement fund from
    // FY 2081/82. Was: Rs 300,000 for non-SSF members.
    expect(totalDeductions({ retirement: 390_000 })).toBe(390_000);
    expect(totalDeductions({ retirement: 600_000 })).toBe(500_000);
    expect(totalDeductions({ retirement: 600_000 }, undefined, true)).toBe(500_000);
  });

  it("calculateCIT reports the Rs 500,000 cap", () => {
    const r = calculateCIT(600_000);
    expect(r.cap).toBe(500_000);
    expect(r.cappedContribution).toBe(500_000);
    expect(r.excess).toBe(100_000);
  });
});

describe("regression: donation cap base", () => {
  it("caps the donation at 5% of the taxable income before the donation", () => {
    // The donation cap is 5% of assessable income, i.e. income less the other
    // deductions — not 5% of gross income.
    expect(totalDeductions({ retirement: 200_000, donation: 100_000 }, undefined, false, 800_000)).toBe(240_000);
    // Without a base only the absolute cap applies.
    expect(totalDeductions({ retirement: 200_000, donation: 100_000 })).toBe(300_000);
  });

  it("calculateSalaryTDS uses the taxable income before the donation", () => {
    // Was: the gross annual income was used as the base (donation capped at
    // 50,000 instead of 40,000) — the tax was understated by 2,000.
    const r = calculateSalaryTDS({
      annualIncome: 1_000_000,
      deductions: { retirement: 200_000, donation: 100_000 },
    });
    expect(r.annualTax).toBe(37_000);
  });

  it("rejects negative deduction amounts", () => {
    expect(() => totalDeductions({ retirement: -1 })).toThrow(RangeError);
    expect(() => totalDeductions({ lifeInsurance: -1 })).toThrow(RangeError);
    expect(() => totalDeductions({ healthInsurance: -1 })).toThrow(RangeError);
  });
});

describe("regression: section 22 exemptions are deductions", () => {
  it("disability exemption is a deduction of 50% of the first tax band", () => {
    // Was: the first tax band was widened to 750,000 and taxed at 1%, which
    // levied the 1% SST on 250,000 more than the Act allows and gave a
    // low-income disabled taxpayer no benefit at all.
    const r = calculateIncomeTax({
      income: 700_000,
      profile: { isDisabled: true },
    });
    expect(r.taxableIncome).toBe(450_000);
    expect(r.tax).toBe(4_500);
  });

  it("disability exemption is capped at the actual income", () => {
    const r = calculateIncomeTax({
      income: 100_000,
      profile: { isDisabled: true },
    });
    expect(r.taxableIncome).toBe(0);
    expect(r.tax).toBe(0);
  });

  it("couple disability exemption uses the couple first band", () => {
    const r = calculateIncomeTax({
      income: 700_000,
      status: "couple",
      profile: { isDisabled: true },
    });
    expect(r.taxableIncome).toBe(400_000);
    expect(r.tax).toBe(4_000);
  });

  it("pension exemption is the lower of 25% of the first band and the pension income", () => {
    const capped = calculateIncomeTax({
      income: 700_000,
      profile: { isPensioner: true },
    });
    expect(capped.taxableIncome).toBe(575_000);
    expect(capped.tax).toBe(12_500);

    const limited = calculateIncomeTax({
      income: 700_000,
      profile: { isPensioner: true, pensionIncome: 50_000 },
    });
    expect(limited.taxableIncome).toBe(650_000);
    expect(limited.tax).toBe(20_000);
  });
});

describe("regression: filing status precedence", () => {
  it("the explicit `status` option wins over a `status` inside `profile`", () => {
    // Was: `{ status, ...profile }` let a stray `profile.status` override the
    // documented top-level option.
    const profile = { status: "single" } as unknown as Omit<TaxProfile, "status">;
    const r = calculateIncomeTax({ income: 1_000_000, status: "couple", profile });
    expect(r.tax).toBe(66_000);
    expect(r.tax).toBe(calculateIncomeTax({ income: 1_000_000, status: "couple" }).tax);
  });
});

describe("regression: input validation", () => {
  it("rejects an out-of-range VAT rate", () => {
    expect(() => calculateVAT(1_000, { rate: 1.5 })).toThrow(RangeError);
    expect(() => calculateVAT(1_000, { rate: -0.1 })).toThrow(RangeError);
    expect(() => calculateVAT(1_000, { rate: Number.NaN })).toThrow(RangeError);
    expect(calculateVAT(1_000, { rate: 0 }).vat).toBe(0);
  });

  it("rejects out-of-range PF rates", () => {
    expect(() => calculatePF(1_000, { employeeRate: -0.1 })).toThrow(RangeError);
    expect(() => calculatePF(1_000, { employerRate: 2 })).toThrow(RangeError);
  });

  it("rejects an unsupported fiscal year with a clear error", () => {
    expect(() => getRates("2079/80" as never)).toThrow(RangeError);
    expect(() => getRates("2079/80" as never)).toThrow(/not supported/);
  });

  it("getTDSRate rejects the slab-based salary category", () => {
    // Was: silently returned 0, which reads as "no TDS on salary".
    expect(() => getTDSRate("salary")).toThrow(TypeError);
  });

  it("getVATThreshold rejects an unknown threshold type", () => {
    // Was: silently fell back to the service threshold.
    expect(() => getVATThreshold("Goods" as never)).toThrow(TypeError);
  });
});

describe("regression: slab boundary arithmetic", () => {
  it("applies each rate only to the portion of income inside that band", () => {    const bands: ReadonlyArray<readonly [number, number, number]> = [
      [0, 500_000, 0.01],
      [500_000, 700_000, 0.10],
      [700_000, 1_000_000, 0.20],
      [1_000_000, 2_000_000, 0.30],
      [2_000_000, 5_000_000, 0.36],
      [5_000_000, Number.POSITIVE_INFINITY, 0.39],
    ];
    const expected = (income: number): number => {
      let tax = 0;
      for (const [from, to, rate] of bands) {
        if (income > from) tax += (Math.min(income, to) - from) * rate;
      }
      return Math.round(tax * 100) / 100;
    };
    for (const edge of [
      0, 1, 499_999, 500_000, 500_001, 699_999, 700_000, 700_001, 999_999,
      1_000_000, 1_000_001, 1_999_999, 2_000_000, 2_000_001, 3_999_999,
      4_000_000, 4_000_001, 4_999_999, 5_000_000, 5_000_001, 7_000_000,
      12_000_000,
    ]) {
      expect(calculateIncomeTax({ income: edge }).tax).toBe(expected(edge));
    }
  });

  it("applySlabs refuses a table that leaves income untaxed", () => {
    // Was: the uncovered remainder was silently dropped, understating the tax.
    expect(() =>
      applySlabs(1_000_000, [{ from: 0, to: 500_000, rate: 0.01 }]),
    ).toThrow(RangeError);
    expect(() => applySlabs(1_000, [])).toThrow(RangeError);
  });
});
