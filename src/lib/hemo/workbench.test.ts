import { describe, expect, it } from "vitest";
import { DEFAULT_ANSWERS } from "./risk";
import { SCENARIOS } from "./scenarios";
import { evaluate } from "./workbench";
import { classifyCohort } from "./who";
import { fuseInverseVariance } from "./analysis";

const run = (id: keyof typeof SCENARIOS) => {
  const s = SCENARIOS[id];
  return evaluate({ source: "demo", ...s }, s.cohort, s.answers);
};

describe("workbench scenarios", () => {
  it("inverse-variance fusion yields a narrower interval than either site", () => {
    const fused = fuseInverseVariance(10.6, 10.2, 0.7 / Math.sqrt(0.6), 0.7 / Math.sqrt(0.4));
    expect(fused.hb).toBe(10.4);
    expect(fused.ci).toBeCloseTo(0.7);
    expect(fused.ci).toBeLessThan(0.7 / Math.sqrt(0.6));
  });
  it("A reads 13.6 Normal", () => {
    const e = run("A");
    expect(e.hb).toBe(13.6);
    expect(e.band).toBe("normal");
    expect(e.ci).toBe(0.6);
    expect(e.flagged).toBe(false);
  });
  it("B pregnant reads 10.4 Mild and is flagged", () => {
    const e = run("B");
    expect(e.hb).toBe(10.4);
    expect(e.band).toBe("mild");
    expect(e.ci).toBe(0.7);
    expect(e.tests).toContain("Vitamin B12 & Folate");
    expect(e.flagged).toBe(true);
  });
  it("C child reads 8.9 Moderate with iron and B12 risk", () => {
    const e = run("C");
    expect(e.hb).toBe(8.9);
    expect(e.band).toBe("moderate");
    expect(e.ci).toBe(0.8);
    expect(e.risks.find((r) => r.key === "iron")?.level).toBe("high");
    expect(e.risks.find((r) => r.key === "b12")?.level).not.toBe("low");
  });
  it("D is rejected for glare and never flagged", () => {
    const e = run("D");
    expect(e.rejection).toBe("Excessive Glare");
    expect(e.flagged).toBe(false);
  });
});

describe("cohort cutoffs", () => {
  it("pregnant: <11 mild, <10 moderate, <7 severe", () => {
    expect(classifyCohort(10.9, "pregnant")).toBe("mild");
    expect(classifyCohort(9.9, "pregnant")).toBe("moderate");
    expect(classifyCohort(6.9, "pregnant")).toBe("severe");
  });
  it("same Hb changes band by cohort", () => {
    expect(classifyCohort(12.5, "adultMale")).toBe("mild");
    expect(classifyCohort(12.5, "adultFemale")).toBe("normal");
  });
});

describe("silent anaemia", () => {
  it("low Hb with 'None — feeling fine' still raises the silent alert", () => {
    const s = SCENARIOS.B;
    const e = evaluate({ source: "demo", ...s }, "pregnant", DEFAULT_ANSWERS);
    expect(e.silent).toBe(true);
  });
  it("normal Hb with no symptoms does not", () => {
    const s = SCENARIOS.A;
    expect(evaluate({ source: "demo", ...s }, "general", DEFAULT_ANSWERS).silent).toBe(false);
  });
});
