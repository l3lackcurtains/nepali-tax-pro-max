# Changelog

## [2.1.0](https://github.com/l3lackcurtains/nepali-tax-pro-max/compare/v2.0.0...v2.1.0) (2026-11-28)


### Features

* modernize toolchain and fix correctness issues for 2026-2027 ([89c5efe](https://github.com/l3lackcurtains/nepali-tax-pro-max/commit/89c5efe3fa7070241dcd2c81622b3f66918f6dcf))
* update capital gains and salary TDS calculations, add support for promoter shares and bonus shares ([3bbbf99](https://github.com/l3lackcurtains/nepali-tax-pro-max/commit/3bbbf99412b687a50e7034945d715d7726e89996))

## [2.0.0] - 2026-11-28

> **Major release.** Computed tax amounts change for several cases (retirement deduction cap, disability/pension relief, payroll net pay, capital-gains day boundaries, donation base). Read the *Changed (BREAKING)* list below before upgrading.

### Added
- **FY 2082/83** (`RATES_FY_2082_83`) — the FY 2081/82 tables verbatim, except deposit-interest
  TDS (`interest-bank-individual`) rises from 5% to 6%.
- **FY 2083/84** (`RATES_FY_2083_84`) — the current fiscal year. Slabs become
  0–10,00,000 @1% (SST), 10–15 lakh @10%, 15–25 lakh @20%, 25–40 lakh @27%, above 40 lakh @29%.
  The **couple ladder was deleted** — single and couple now share one table. Deposit-interest TDS
  6%, exam-fee TDS 15% → 5%, consumer-committee withholding removed (0%), donation cap
  Rs 1,00,000 → Rs 3,00,000, and listed-share capital gains for an individual become
  **3.75%** (held more than 365 days) / **5%** (365 days or less).
- **`TdsCategory` gained `"insurance-agent"`** — 20% from FY 2083/84 (final withholding);
  15% in FY 2081/82 and 2082/83 (the general commission rate that applied before).
- **`VatOptions.reduced`** — FY 2083/84 introduced a 5% VAT tier.
  `calculateVAT(1000, { fiscalYear: "2083/84", reduced: true })` → `{ base: 1000, vat: 50, total: 1050 }`.
- **`getVATRate(fiscalYear?, tier?)`** — an optional second parameter selects the tier:
  `getVATRate("2083/84", "reduced")` → `0.05`. The standard rate is unchanged.
- **`RatesSnapshot.vat.rateReduced?`** — optional; when absent the reduced rate falls back to
  `vat.rate`. The `vat` object of FY 2081/82 and 2082/83 is unchanged by this addition (other parts
  of the FY 2081/82 snapshot did change — see the retirement cap and `insurance-agent` entries).
- **`CapitalGainsOptions.capitalGains`** — a per-key rate override (validated, 0–1), so a filing
  position that follows the original Finance Act 2083 can be expressed explicitly.
- **`TaxProfile.pensionIncome`** — the actual pension income, used when it is lower than the
  standard 25%-of-first-slab deduction.
- **`PayrollResult.annualWithheld`** — every deduction actually withheld from pay. The payroll
  identity `annualGross − annualWithheld − annualTax === annualNet` now always holds.
- `getSupportedFiscalYears()` now returns `["2081/82", "2082/83", "2083/84"]`.

### Fixed
- **The retirement-contribution deduction cap was Rs 300,000 for non-SSF funds** (PF / CIT). From
  FY 2081/82 the Rs 500,000 ceiling applies to *every* approved retirement fund. PF/CIT
  contributors above 300k now get the correct deduction.
- **Disability and pension relief was modelled as a widened first tax band**, which levied the
  1% SST on 250k more than allowed and gave a low-income disabled taxpayer no benefit at all.
  Both are now **deductions from total income** (s.22): 50% of the first slab for disability
  (Rs 2.5 lakh single / 3 lakh couple) and 25% for pension (Rs 1.25 lakh / 1.5 lakh), capped at
  actual income.
- **The payroll net-pay identity was broken** — `gross − deductions − tax ≠ net` in 2 331 of
  3 000 random configurations, because life insurance, health insurance and donations were
  deducted for *tax* but never withheld from *pay*. `annualNet` now subtracts every withheld
  deduction.
- **The donation deduction was capped at 5% of gross income**, contradicting its own documented
  contract ("taxable income before the donation"). Both call sites now pass taxable income.
- **Long-term capital gains were taxed at the short-term rate at exactly the boundary** —
  the Act says "held for *more than* 365 days" (and *more than* 5 years for land), so exactly
  365 days / 1 825 days is still short-term.
- **The capital-gains `@example` used an invalid `asset` value** (`"shares-listed-individual"`,
  which silently fell through to the *land* branch) and an invalid `listed: true` property, and
  claimed a tax amount the code did not produce. The example now type-checks and produces the
  documented numbers.
- `applySlabs` silently dropped income above the top slab (under-taxing). It now throws.
- `getMarginalRate(0)` returned the top rate (0.39) instead of the first band (0.01), and
  `getMarginalRate(-5)` / `getEffectiveRate(-5)` returned values instead of throwing.
- `getTDSRate("salary")` returned 0 instead of throwing like `calculateTDS` does.
- `getVATThreshold("Goods")` (wrong case) silently returned the *service* threshold.
- `calculatePayroll({ months: 0 })` threw `RangeError: r2: non-finite Infinity`.
- VAT rate and PF contribution rates were accepted unvalidated (e.g. `rate: 2`).
- `totalDeductions({ retirement: -1 })` produced a negative total.
- `calculateCapitalGains({ holdingDays: -1 })` was accepted.
- `calculateIncomeTax({ status, ...profile })` let a stray `profile.status` override the
  documented top-level `status` option. The spread order is now `{ ...profile, status }`.
- Removed dead code: the unread `employerRetirement` in `payroll.ts` and the unused
  `ensureFinite` / `clamp` in `util.ts`.

### Changed (BREAKING — computed tax amounts change)
- The retirement deduction cap is Rs 500,000 for **all** approved retirement funds (SSF, CIT, PF,
  pension), not just SSF.
- Disability and pension relief are now deductions from total income rather than a widened band.
  For most taxpayers this **lowers** the tax.
- `PayrollResult.annualNet` now subtracts every withheld deduction, not just employee
  retirement contributions. `annualDeductions` keeps its previous meaning (tax-deductible
  deductions, capped).
- Long-term capital gains now require *more than* 365 days (shares) / *more than* 1 825 days
  (land). Exactly at the boundary the **short-term** rate applies, so the tax is higher there.
- The donation cap is now 5% of taxable income before the donation (not gross income).
- Error behaviour tightened: invalid inputs now throw `RangeError` / `TypeError` where they
  previously returned a value (`getMarginalRate`, `getEffectiveRate`, `getTDSRate`,
  `getVATThreshold`, `applySlabs`, `totalDeductions`, `calculateCapitalGains`).

### Not changed (deliberately)
- **`DEFAULT_FISCAL_YEAR` is still `"2081/82"`.** It is pinned on purpose: an upgrade must never
  silently change a computed tax amount for a consumer who never asked for a newer FY. Opt in
  explicitly with `{ fiscalYear: "2083/84" }`.

### Post-release review
- CI, release and `prepublishOnly` now run `npm run build` **before** `npm run lint`. `dist/` is gitignored, so publint on a fresh checkout previously failed with seven missing-file errors.

### Tooling
- Toolchain upgraded to the 2026 stack: **tsup 9**, **TypeScript 6**, **Vitest 5**, Node **≥ 22**,
  ES2022 target.
- `exports` map restructured to per-condition types (`import` → `.d.ts`, `require` → `.d.cts`) —
  CommonJS consumers on `moduleResolution: node16` no longer receive ESM type declarations.
- `tsconfig.json`: ES2022 target/lib, `moduleDetection: force`, `verbatimModuleSyntax: true`.
- Added a GitHub Actions CI workflow: typecheck → test → **publint** → build, on Node 22 and 24.
- Added `publint` as a devDependency and a `npm run lint` script — it catches packaging mistakes
  (bad `exports` maps, missing files, wrong `main`/`types`) before they reach a registry.

## [1.1.0]

- Initial feature release.
