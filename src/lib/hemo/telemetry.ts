import { type SiteAnalysis, rgbToLab } from "./analysis";
import type { CVMetrics } from './cvEngine';

export type Focus = "Sharp" | "Soft" | "Blurred";

/** Per-site optical & chromatic telemetry shown in the CV X-Ray view. */
export interface SiteTelemetry {
  optical?: CVMetrics;
  exposure: number; // %
  glare: number; // %
  focus: Focus;
  aStar: number; // CIE a* redness
  erythema: number; // (R-G)/(R+G)
  wbCompensated: boolean;
  gains: [number, number, number];
  raw: [number, number, number];
  balanced: [number, number, number];
  coverage: number; // % of ROI that is tissue
  pallor: number; // 0-100
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function focusLabel(sharpness: number): Focus {
  return sharpness >= 4 ? "Sharp" : sharpness >= 2 ? "Soft" : "Blurred";
}

export function siteTelemetry(a: SiteAnalysis): SiteTelemetry {
  const q = a.quality;
  const balanced: [number, number, number] = [a.meanR, a.meanG, a.meanB];
  const raw = balanced.map((v, i) => clamp(v / (a.wbGains[i] ?? 1), 0, 255)) as [number, number, number];
  return {
    exposure: Math.round(clamp(100 - (Math.abs(q.meanLuma - 138) / 138) * 100, 0, 100)),
    glare: Math.round(q.glareRatio * 1000) / 10,
    focus: focusLabel(q.sharpness),
    aStar: Math.round(rgbToLab(...balanced).a * 10) / 10,
    erythema: Math.round(a.erythemaIndex * 1000) / 1000,
    wbCompensated: a.wbGains.some((g) => Math.abs(g - 1) > 0.01),
    gains: a.wbGains,
    raw,
    balanced,
    coverage: Math.round(q.coverage * 100),
    pallor: Math.round(a.pallorIndex),
  };
}

/** Quality gate: returns a rejection reason, or null when the scan is safe to report. */
export function qualityRejection(t: SiteTelemetry): string | null {
  if (t.optical) return t.optical.rejection;
  if (t.glare >= 3) return "Excessive Glare";
  if (t.focus === "Blurred") return "Motion Blur";
  if (t.exposure < 45) return "Poor Lighting";
  if (t.coverage < 25) return "Tissue Not Aligned in Reticle";
  return null;
}

/** Confidence from glare, focus, exposure, ROI stability and cross-site agreement. */
export function scanConfidence(c: SiteTelemetry, n: SiteTelemetry, siteDiff: number): number {
  if(c.optical&&n.optical){
    const noise=(t:SiteTelemetry)=>t.optical ? t.optical.pixelVariance/100+t.optical.glare/8+40/Math.max(1,t.optical.laplacianVariance) : 0;
    return Math.round(clamp(98-(noise(c)+noise(n))*8-siteDiff*6,20,98));
  }
  const pen = (t: SiteTelemetry) =>
    t.glare * 2 + (t.focus === "Sharp" ? 0 : t.focus === "Soft" ? 6 : 20) + Math.max(0, 80 - t.exposure) * 0.3 + Math.max(0, 50 - t.coverage) * 0.2;
  return Math.round(clamp(98 - pen(c) - pen(n) - siteDiff * 6, 20, 98));
}
