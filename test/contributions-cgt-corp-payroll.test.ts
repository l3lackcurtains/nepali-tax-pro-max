import { describe, expect, it } from "vitest";
import {
  calculateCIT,
  calculateCapitalGains,
  calculateCorporateTax,
  calculatePF,
  calculatePayroll,
  calculateSSF,
  getCapitalGainsRate,
  getCorporateRate,
} from "../src/index.js";

describe("SSF", () => {
  it("11% + 20% on basic", () => {
    const r = calculateSSF(50_000);
    expect(r.employee).toBe(5_500);
    expect(r.employer).toBe(10_000);
    expect(r.total).toBe(15_500);
    expect(r.breakdown.retirement).toBeCloseTo(50_000 * 0.2611, 2);
  });
});

describe("PF", () => {
  it("default 10% + 10%", () => {
    const r = calculatePF(50_000);
    expect(r.employee).toBe(5_000);
    expect(r.employer).toBe(5_000);
    expect(r.total).toBe(10_000);
  });

  it("custom rates", () => {
    const r = calculatePF(50_000, { employeeRate: 0.15, employerRate: 0.05 });
    expect(r.employee).toBe(7_500);
    expect(r.employer).toBe(2_500);
  });
});

describe("CIT", () => {
  it("caps at 500k for non-SSF", () => {
    const r = calculateCIT(500_000);
    expect(r.cap).toBe(500_000);
    expect(r.cappedContribution).toBe(500_000);
    expect(r.excess).toBe(0);
  });

  it("caps at 500k for SSF members", () => {
    const r = calculateCIT(600_000, { isSSFMember: true });
    expect(r.cap).toBe(500_000);
    expect(r.cappedContribution).toBe(500_000);
    expect(r.excess).toBe(100_000);
  });
});

describe("Capital gains", () => {
  it("listed shares individual long-term = 5%", () => {
    const r = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 400,
    });
    expect(r.rate).toBe(0.05);
    expect(r.tax).toBe(5_000);
    expect(r.netProceeds).toBe(95_000);
  });

  it("listed shares individual short-term = 7.5%", () => {
    const r = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 100,
    });
    expect(r.rate).toBe(0.075);
    expect(r.tax).toBe(7_500);
  });

  it("listed shares entity = 10%", () => {
    const r = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed",
      ownerType: "entity",
    });
    expect(r.rate).toBe(0.10);
  });

  it("land long-term individual = 5%", () => {
    const r = calculateCapitalGains({
      gain: 1_000_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 10 * 365,
    });
    expect(r.rate).toBe(0.05);
    expect(r.tax).toBe(50_000);
  });

  it("land short-term = 7.5%", () => {
    const r = calculateCapitalGains({
      gain: 1_000_000,
      asset: "land",
      ownerType: "individual",
      holdingDays: 365,
    });
    expect(r.rate).toBe(0.075);
  });

  it("getCapitalGainsRate by canonical key", () => {
    expect(getCapitalGainsRate("land-entity")).toBe(0.015);
  });

  it("listed promoter shares = 10% flat (any holding)", () => {
    const short = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed-promoter",
      ownerType: "individual",
      holdingDays: 100,
    });
    const long = calculateCapitalGains({
      gain: 100_000,
      asset: "shares-listed-promoter",
      ownerType: "individual",
      holdingDays: 1000,
    });
    expect(short.rate).toBe(0.10);
    expect(short.tax).toBe(10_000);
    expect(long.rate).toBe(0.10);
  });

  it("bonus share workflow (cost basis = 0) — pass full proceeds as gain", () => {
    const r = calculateCapitalGains({
      gain: 50_000, // sellPrice * qty when cost = 0
      asset: "shares-listed",
      ownerType: "individual",
      holdingDays: 400,
    });
    expect(r.rate).toBe(0.05);
    expect(r.tax).toBe(2_500);
  });
});

describe("Corporate tax", () => {
  it("standard 25%", () => {
    const r = calculateCorporateTax({ profit: 10_000_000, category: "standard" });
    expect(r.rate).toBe(0.25);
    expect(r.tax).toBe(2_500_000);
  });

  it("bank 30%", () => {
    expect(calculateCorporateTax({ profit: 1_000_000, category: "bank-financial" }).tax).toBe(300_000);
  });

  it("special industry 20%", () => {
    expect(calculateCorporateTax({ profit: 1_000_000, category: "special-industry" }).tax).toBe(200_000);
  });

  it("getCorporateRate", () => {
    expect(getCorporateRate("standard")).toBe(0.25);
    expect(getCorporateRate("export")).toBe(0.20);
  });
});

describe("Payroll", () => {
  it("computes annual gross with festival bonus", () => {
    const r = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 20_000,
      festivalBonus: true,
      profile: { status: "single" },
    });
    // 12 × 70k + 1 bonus × 70k = 13 × 70k = 910k
    expect(r.annualGross).toBe(910_000);
  });

  it("subtracts SSF for SSF member", () => {
    const r = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 0,
      profile: { status: "single", isSSFMember: true },
    });
    // Annual basic = 50k × 13 = 650k. SSF employee = 11% × 650k = 71500.
    expect(r.ssfEmployee).toBe(71_500);
    expect(r.ssfEmployer).toBe(130_000);
    expect(r.annualNet).toBe(r.annualGross - r.ssfEmployee - r.annualTax);
  });

  it("uses PF when not SSF member", () => {
    const r = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 0,
      profile: { status: "single" },
    });
    expect(r.pfEmployee).toBe(65_000);    // 10% × 650k
    expect(r.pfEmployer).toBe(65_000);
    expect(r.ssfEmployee).toBe(0);
  });

  it("monthlyNet = annualNet / 12", () => {
    const r = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 0,
    });
    expect(r.monthlyNet).toBeCloseTo(r.annualNet / 12, 2);
  });

  it("monthlyTds = annualTax / 12", () => {
    const r = calculatePayroll({
      monthlyBasic: 50_000,
      monthlyAllowances: 0,
    });
    expect(r.monthlyTds).toBeCloseTo(r.annualTax / 12, 2);
  });

  it("respects deductions", () => {
    const noDeduction = calculatePayroll({
      monthlyBasic: 100_000,
      monthlyAllowances: 0,
    });
    const withDeduction = calculatePayroll({
      monthlyBasic: 100_000,
      monthlyAllowances: 0,
      deductions: { lifeInsurance: 40_000 },
    });
    expect(withDeduction.annualTax).toBeLessThan(noDeduction.annualTax);
  });
});
