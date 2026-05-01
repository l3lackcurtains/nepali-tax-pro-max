import { describe, expect, it } from "vitest";
import {
  addVAT,
  calculateBill,
  calculateSalaryTDS,
  calculateTDS,
  calculateVAT,
  extractVAT,
  getTDSRate,
  getVATRate,
  getVATThreshold,
  isAboveVATThreshold,
} from "../src/index.js";

describe("calculateTDS", () => {
  it("rent 10%", () => {
    const r = calculateTDS({ amount: 100_000, type: "rent" });
    expect(r.tds).toBe(10_000);
    expect(r.netToVendor).toBe(90_000);
  });

  it("service to VAT-registered = 1.5%", () => {
    const r = calculateTDS({ amount: 100_000, type: "service-vat-registered" });
    expect(r.tds).toBe(1_500);
  });

  it("service to non-VAT = 15%", () => {
    expect(calculateTDS({ amount: 1000, type: "service-non-vat" }).tds).toBe(150);
  });

  it("dividend 5%", () => {
    expect(calculateTDS({ amount: 10_000, type: "dividend-resident" }).tds).toBe(500);
  });

  it("lottery 25%", () => {
    expect(calculateTDS({ amount: 100_000, type: "lottery" }).tds).toBe(25_000);
  });

  it("rejects salary (use calculateSalaryTDS)", () => {
    expect(() => calculateTDS({ amount: 100, type: "salary" })).toThrow();
  });
});

describe("calculateSalaryTDS", () => {
  it("monthly TDS = annual tax / 12", () => {
    const r = calculateSalaryTDS({ annualIncome: 1_000_000 });
    expect(r.annualTax).toBe(85_000);
    expect(r.monthlyTds).toBeCloseTo(7083.33, 2);
  });

  it("accepts a pre-computed deductions number", () => {
    const r = calculateSalaryTDS({
      annualIncome: 1_000_000,
      deductions: 100_000,
    });
    // Now taxing 900k: 5k + 20k + 40k = 65k
    expect(r.annualTax).toBe(65_000);
  });

  it("accepts a SalaryDeductions block and applies caps", () => {
    const r = calculateSalaryTDS({
      annualIncome: 1_000_000,
      deductions: { lifeInsurance: 100_000 }, // capped at 40k
    });
    // taxing 960k: 5k + 20k + 52k (20% × 260k) = 77k
    expect(r.annualTax).toBe(77_000);
  });

  it("SalaryDeductions block respects SSF retirement cap", () => {
    const r = calculateSalaryTDS({
      annualIncome: 2_000_000,
      profile: { isSSFMember: true },
      deductions: { retirement: 600_000 }, // capped at 500k for SSF
    });
    const noDed = calculateSalaryTDS({
      annualIncome: 2_000_000,
      profile: { isSSFMember: true },
    });
    expect(r.annualTax).toBeLessThan(noDed.annualTax);
  });
});

describe("getTDSRate", () => {
  it("returns rates by category", () => {
    expect(getTDSRate("rent")).toBe(0.10);
    expect(getTDSRate("commission")).toBe(0.15);
    expect(getTDSRate("interest-bank-individual")).toBe(0.05);
  });
});

describe("calculateVAT", () => {
  it("exclusive — adds 13%", () => {
    const r = calculateVAT(1000);
    expect(r.base).toBe(1000);
    expect(r.vat).toBe(130);
    expect(r.total).toBe(1130);
    expect(r.inclusive).toBe(false);
  });

  it("inclusive — backs out 13%", () => {
    const r = calculateVAT(1130, { inclusive: true });
    expect(r.base).toBe(1000);
    expect(r.vat).toBe(130);
    expect(r.total).toBe(1130);
    expect(r.inclusive).toBe(true);
  });

  it("custom rate", () => {
    const r = calculateVAT(1000, { rate: 0 });
    expect(r.vat).toBe(0);
  });
});

describe("VAT helpers", () => {
  it("extractVAT", () => {
    expect(extractVAT(1130)).toBe(130);
  });

  it("addVAT", () => {
    expect(addVAT(1000)).toBe(130);
  });

  it("getVATRate / getVATThreshold", () => {
    expect(getVATRate()).toBe(0.13);
    expect(getVATThreshold("goods")).toBe(5_000_000);
    expect(getVATThreshold("service")).toBe(3_000_000);
  });

  it("isAboveVATThreshold", () => {
    expect(isAboveVATThreshold(60_00_000, "goods")).toBe(true);
    expect(isAboveVATThreshold(40_00_000, "goods")).toBe(false);
    expect(isAboveVATThreshold(40_00_000, "service")).toBe(true);
  });
});

describe("calculateBill", () => {
  it("VAT + TDS service", () => {
    const r = calculateBill({
      serviceAmount: 100_000,
      applyVAT: true,
      tdsType: "service-vat-registered",
    });
    expect(r.serviceAmount).toBe(100_000);
    expect(r.vat).toBe(13_000);
    expect(r.tds).toBe(1_500);
    expect(r.grossInvoice).toBe(113_000);
    expect(r.payableToVendor).toBe(111_500);  // gross − TDS
    expect(r.payableToGovtVAT).toBe(13_000);
    expect(r.payableToGovtTDS).toBe(1_500);
  });

  it("no VAT, just TDS", () => {
    const r = calculateBill({
      serviceAmount: 100_000,
      tdsType: "rent",
    });
    expect(r.vat).toBe(0);
    expect(r.tds).toBe(10_000);
    expect(r.payableToVendor).toBe(90_000);
  });

  it("plain — no VAT, no TDS", () => {
    const r = calculateBill({ serviceAmount: 100 });
    expect(r.vat).toBe(0);
    expect(r.tds).toBe(0);
    expect(r.grossInvoice).toBe(100);
    expect(r.payableToVendor).toBe(100);
  });
});
