import { describe, expect, it } from "vitest";
import { classifyHb, whoThresholds } from "./who";
import { analyzePixels, fuseEstimates } from "./analysis";

describe("WHO anaemia bands", () => {
  it("pregnant woman at 9.8 g/dL is moderate (7–9.9)", () => {
    expect(classifyHb(9.8, { age: 24, sex: "female", pregnant: true })).toBe("moderate");
  });
  it("pregnant woman at 10.5 g/dL is mild (10–10.9)", () => {
    expect(classifyHb(10.5, { age: 24, sex: "female", pregnant: true })).toBe("mild");
  });
  it("pregnant woman below 7 g/dL is severe", () => {
    expect(classifyHb(6.9, { age: 24, sex: "female", pregnant: true })).toBe("severe");
  });
  it("non-pregnant woman needs ≥12 g/dL for normal", () => {
    expect(classifyHb(11.9, { age: 30, sex: "female", pregnant: false })).toBe("mild");
    expect(classifyHb(12, { age: 30, sex: "female", pregnant: false })).toBe("normal");
  });
  it("adult man needs ≥13 g/dL for normal; 11–12.9 is mild", () => {
    expect(classifyHb(13.6, { age: 34, sex: "male", pregnant: false })).toBe("normal");
    expect(classifyHb(12.5, { age: 34, sex: "male", pregnant: false })).toBe("mild");
    expect(classifyHb(7.9, { age: 34, sex: "male", pregnant: false })).toBe("severe");
  });
  it("children under 5 use the 11 g/dL cutoff", () => {
    expect(whoThresholds({ age: 3, sex: "male", pregnant: false }).normal).toBe(11);
  });
  it("children 5–11 use the 11.5 g/dL cutoff", () => {
    expect(classifyHb(11.2, { age: 8, sex: "female", pregnant: false })).toBe("mild");
  });
  it("ignores pregnancy for males", () => {
    expect(whoThresholds({ age: 30, sex: "male", pregnant: true }).normal).toBe(13);
  });
});

function solid(r: number, g: number, b: number, size = 50) {
  const d = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
  return d;
}

describe("pixel analysis", () => {
  it("redder conjunctiva gives a higher Hb than pale conjunctiva", () => {
    const red = analyzePixels(solid(190, 110, 108), 50, 50, "conjunctiva");
    const pale = analyzePixels(solid(180, 148, 138), 50, 50, "conjunctiva");
    expect(red.hb).toBeGreaterThan(pale.hb + 2);
  });
  it("fusion weights conjunctiva 60% and nail 40%", () => {
    const c = analyzePixels(solid(190, 110, 108), 50, 50, "conjunctiva");
    const n = analyzePixels(solid(180, 148, 138), 50, 50, "nail");
    const f = fuseEstimates(c, n);
    expect(f.hb).toBeCloseTo(Math.round((c.hb * 0.6 + n.hb * 0.4) * 10) / 10, 5);
  });
  it("flags glare when the ROI is blown out", () => {
    expect(analyzePixels(solid(255, 255, 255), 50, 50, "conjunctiva").quality.lowGlare).toBe(false);
  });
});
