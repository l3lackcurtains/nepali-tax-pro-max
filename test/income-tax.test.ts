import { describe, expect, it } from "vitest";
import {
  applySlabs,
  calculateIncomeTax,
  getEffectiveRate,
  getMarginalRate,
  getSlabs,
} from "../src/index.js";

describe("calculateIncomeTax (single, FY 2081/82)", () => {
  it("zero income → zero tax", () => {
    const r = calculateIncomeTax({ income: 0 });
    expect(r.tax).toBe(0);
  });

  it("under 500k = 1% SST", () => {
    const r = calculateIncomeTax({ income: 400_000 });
    expect(r.tax).toBe(4_000);
    expect(r.effectiveRate).toBe(0.01);
  });

  it("700k = 5000 + 20000 = 25000", () => {
    const r = calculateIncomeTax({ income: 700_000 });
    expect(r.tax).toBe(25_000);
  });

  it("800k = 5000 + 20000 + 20000 = 45000", () => {
    const r = calculateIncomeTax({ income: 800_000 });
    expect(r.tax).toBe(45_000);
  });

  it("1M = 5000 + 20000 + 60000 = 85000", () => {
    const r = calculateIncomeTax({ income: 1_000_000 });
    expect(r.tax).toBe(85_000);
  });

  it("2M = 5000 + 20000 + 60000 + 300000 = 385000", () => {
    const r = calculateIncomeTax({ income: 2_000_000 });
    expect(r.tax).toBe(385_000);
  });

  it("returns per-bracket breakdown", () => {
    const r = calculateIncomeTax({ income: 1_000_000 });
    expect(r.perBracket).toHaveLength(3);
    expect(r.perBracket[0]?.tax).toBe(5_000);
    expect(r.perBracket[1]?.tax).toBe(20_000);
    expect(r.perBracket[2]?.tax).toBe(60_000);
  });
});

describe("calculateIncomeTax (couple, FY 2081/82)", () => {
  it("under 600k = 1%", () => {
    const r = calculateIncomeTax({ income: 500_000, status: "couple" });
    expect(r.tax).toBe(5_000);
  });

  it("800k = 6000 + 20000 = 26000", () => {
    const r = calculateIncomeTax({ income: 800_000, status: "couple" });
    expect(r.tax).toBe(26_000);
  });

  it("1.1M = 6000 + 20000 + 60000 = 86000", () => {
    const r = calculateIncomeTax({ income: 1_100_000, status: "couple" });
    expect(r.tax).toBe(86_000);
  });
});

describe("SSF member exemption", () => {
  it("first slab is 0% instead of 1%", () => {
    const r = calculateIncomeTax({
      income: 700_000,
      profile: { isSSFMember: true },
    });
    // 0 + 20000 = 20000 (vs 25000 without SSF)
    expect(r.tax).toBe(20_000);
  });
});

describe("non-resident", () => {
  it("flat 25%", () => {
    const r = calculateIncomeTax({
      income: 1_000_000,
      profile: { residency: "non-resident" },
    });
    expect(r.tax).toBe(250_000);
  });
});

describe("women rebate", () => {
  it("10% off computed tax", () => {
    const r = calculateIncomeTax({
      income: 1_000_000,
      profile: { isWomanRebate: true },
    });
    expect(r.tax).toBe(76_500);  // 85000 * 0.9
  });
});

describe("disabled", () => {
  it("deducts 50% of the basic exemption from income", () => {
    const r = calculateIncomeTax({
      income: 700_000,
      profile: { isDisabled: true },
    });
    // s.22: additional deduction of 50% of the first tax band (250,000).
    // Taxable = 700,000 - 250,000 = 450,000 → 450,000 × 1% = 4,500
    expect(r.taxableIncome).toBe(450_000);
    expect(r.tax).toBe(4_500);
  });

  it("deduction cannot exceed the actual income", () => {
    const r = calculateIncomeTax({
      income: 100_000,
      profile: { isDisabled: true },
    });
    // 100,000 - min(250,000, 100,000) = 0 → no tax
    expect(r.taxableIncome).toBe(0);
    expect(r.tax).toBe(0);
  });
});

describe("pensioner", () => {
  it("deducts 25% of the basic exemption from income", () => {
    const r = calculateIncomeTax({
      income: 700_000,
      profile: { isPensioner: true },
    });
    // s.22: lower of 25% of the first tax band (125,000) and the pension income.
    // Taxable = 700,000 - 125,000 = 575,000 → 500,000 @1% + 75,000 @10%
    expect(r.taxableIncome).toBe(575_000);
    expect(r.tax).toBe(12_500);
  });

  it("is capped by the actual pension income", () => {
    const r = calculateIncomeTax({
      income: 700_000,
      profile: { isPensioner: true, pensionIncome: 50_000 },
    });
    // Taxable = 700,000 - 50,000 = 650,000 → 500,000 @1% + 150,000 @10%
    expect(r.taxableIncome).toBe(650_000);
    expect(r.tax).toBe(20_000);
  });
});

describe("deductions", () => {
  it("subtracts pre-applied deductions from gross", () => {
    const r = calculateIncomeTax({
      income: 1_000_000,
      deductions: 100_000,
    });
    // Now taxing 900k: 5k (1%) + 20k (10%) + 40k (20% × 200k) = 65k
    expect(r.taxableIncome).toBe(900_000);
    expect(r.tax).toBe(65_000);
  });
});

describe("applySlabs", () => {
  it("returns empty perBracket for zero", () => {
    const r = applySlabs(0, getSlabs("single"));
    expect(r.tax).toBe(0);
    expect(r.perBracket).toEqual([]);
  });
});

describe("getEffectiveRate / getMarginalRate", () => {
  it("effective rate at 1M", () => {
    expect(getEffectiveRate(1_000_000)).toBeCloseTo(0.085);
  });

  it("marginal rate", () => {
    expect(getMarginalRate(400_000)).toBe(0.01);
    expect(getMarginalRate(600_000)).toBe(0.10);
    expect(getMarginalRate(900_000)).toBe(0.20);
    expect(getMarginalRate(1_500_000)).toBe(0.30);
    expect(getMarginalRate(3_000_000)).toBe(0.36);
    expect(getMarginalRate(10_000_000)).toBe(0.39);
  });
});
