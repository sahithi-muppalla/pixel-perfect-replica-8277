/**
 * HemoLens pixel analysis. Pure functions over RGBA pixel buffers so they run
 * identically in the browser (canvas ImageData) and in tests.
 */

export type Site = "conjunctiva" | "nail";

export const ANALYSIS_SIZE = 200;

/** Region of interest in normalized coordinates, matching the on-screen reticle. */
export const ROI: Record<Site, { x0: number; x1: number; y0: number; y1: number }> = {
  conjunctiva: { x0: 0.25, x1: 0.75, y0: 0.45, y1: 0.72 },
  nail: { x0: 0.08, x1: 0.92, y0: 0.08, y1: 0.55 },
};

/**
 * Linear calibration from the site's pallor index to Hb (g/dL).
 * Fitted on the bundled reference scans; clamped to a physiological range.
 */
export const CALIBRATION: Record<Site, { slope: number; intercept: number }> = {
  conjunctiva: { slope: 14.105, intercept: 8.12 },
  nail: { slope: 94.29, intercept: 6.59 },
};

export const HB_MIN = 5;
export const HB_MAX = 17.5;

export interface QualityGate {
  lighting: boolean;
  lowGlare: boolean;
  roiLocked: boolean;
  meanLuma: number;
  glareRatio: number;
  coverage: number;
  /** Mean absolute luma gradient inside the ROI; low = motion blur / defocus. */
  sharpness: number;
}

export interface SiteAnalysis {
  site: Site;
  meanR: number;
  meanG: number;
  meanB: number;
  /** Erythema index (R-G)/(R+G) on white-balanced tissue pixels. */
  erythemaIndex: number;
  /** 0-100, higher = paler tissue. */
  pallorIndex: number;
  /** Raw site index the calibration is applied to. */
  siteIndex: number;
  hb: number;
  quality: QualityGate;
  /** 1 = tissue pixel inside ROI, length width*height. */
  mask: Uint8Array;
  width: number;
  height: number;
  wbGains: [number, number, number];
}

/**
 * Conjunctiva target is a crescent bounded by two quadratic curves (same shape as the reticle).
 * Control points sit at the horizontal midpoint, so x maps linearly to the curve parameter t.
 */
export function inCrescent(nx: number, ny: number): boolean {
  const r = ROI.conjunctiva;
  if (nx < r.x0 || nx > r.x1) return false;
  const t = (nx - r.x0) / (r.x1 - r.x0);
  const end = r.y0 + 0.02;
  const q = (ctrl: number) => (1 - t) * (1 - t) * end + 2 * t * (1 - t) * ctrl + t * t * end;
  return ny >= q(r.y0 + 0.12) && ny <= q(r.y1 + 0.1);
}

const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** White-patch normalization on bright neutral pixels (sclera / background). */
export function whiteBalanceGains(data: Uint8ClampedArray | Uint8Array): [number, number, number] {
  const lumas: number[] = [];
  const neutral: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] ?? 0, g = data[i + 1] ?? 0, b = data[i + 2] ?? 0;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx > 40 && (mx - mn) / (mx + 1) < 0.12) {
      neutral.push(i);
      lumas.push(luma(r, g, b));
    }
  }
  if (neutral.length < data.length / 4 / 100) return [1, 1, 1];
  const sorted = [...lumas].sort((a, b) => a - b);
  const thr = sorted[Math.floor(sorted.length * 0.6)] ?? 0;
  let sr = 0, sg = 0, sb = 0, n = 0;
  neutral.forEach((i, k) => {
    if ((lumas[k] ?? 0) >= thr) {
      sr += data[i] ?? 0; sg += data[i + 1] ?? 0; sb += data[i + 2] ?? 0; n++;
    }
  });
  if (!n) return [1, 1, 1];
  const mr = sr / n, mg = sg / n, mb = sb / n;
  const gray = (mr + mg + mb) / 3;
  return [clamp(gray / mr, 0.85, 1.15), clamp(gray / mg, 0.85, 1.15), clamp(gray / mb, 0.85, 1.15)];
}

export function analyzePixels(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  site: Site,
): SiteAnalysis {
  const roi = ROI[site];
  const gains = whiteBalanceGains(data);
  const x0 = Math.floor(roi.x0 * width), x1 = Math.floor(roi.x1 * width);
  const y0 = Math.floor(roi.y0 * height), y1 = Math.floor(roi.y1 * height);
  const mask = new Uint8Array(width * height);

  let frameLuma = 0;
  for (let i = 0; i < data.length; i += 4) frameLuma += luma(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
  const meanLuma = frameLuma / (width * height);

  type Px = { r: number; g: number; b: number; l: number; idx: number };
  const tissue: Px[] = [];
  let roiCount = 0, glare = 0, grad = 0, gradN = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (site === "conjunctiva" && !inCrescent((x + 0.5) / width, (y + 0.5) / height)) continue;
      const idx = y * width + x;
      const i = idx * 4;
      roiCount++;
      const rawL = luma(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      if (rawL > 245) glare++;
      if (x + 1 < x1) {
        const j = i + 4;
        grad += Math.abs(rawL - luma(data[j] ?? 0, data[j + 1] ?? 0, data[j + 2] ?? 0));
        gradN++;
      }
      const r = clamp((data[i] ?? 0) * gains[0], 0, 255);
      const g = clamp((data[i + 1] ?? 0) * gains[1], 0, 255);
      const b = clamp((data[i + 2] ?? 0) * gains[2], 0, 255);
      const l = luma(r, g, b);
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (l > 60 && l < 245 && sat > 12 && r > g && r >= b) tissue.push({ r, g, b, l, idx });
    }
  }

  // Nail beds are the brightest tissue in frame; keep the top 30% to reject finger skin.
  let selected = tissue;
  if (site === "nail" && tissue.length > 10) {
    const ls = tissue.map((p) => p.l).sort((a, b) => a - b);
    const thr = ls[Math.floor(ls.length * 0.7)] ?? 0;
    selected = tissue.filter((p) => p.l >= thr);
  }

  let sr = 0, sg = 0, sb = 0, sei = 0, spink = 0;
  for (const p of selected) {
    mask[p.idx] = 1;
    sr += p.r; sg += p.g; sb += p.b;
    sei += (p.r - p.g) / (p.r + p.g + 1);
    spink += (p.b - p.g) / (p.r + 1);
  }
  const n = Math.max(1, selected.length);
  const ei = sei / n;
  const siteIndex = site === "nail" ? ei + spink / n : ei;
  const cal = CALIBRATION[site];
  const hb = clamp(cal.intercept + cal.slope * siteIndex, HB_MIN, HB_MAX);

  const coverage = roiCount ? tissue.length / roiCount : 0;
  const glareRatio = roiCount ? glare / roiCount : 0;
  const quality: QualityGate = {
    lighting: meanLuma >= 70 && meanLuma <= 205,
    lowGlare: glareRatio < 0.03,
    roiLocked: coverage >= (site === "nail" ? 0.25 : 0.35),
    meanLuma,
    glareRatio,
    coverage,
    sharpness: gradN ? grad / gradN : 0,
  };

  // Pallor: 0 at a well-perfused reference index, 100 at a fully blanched index.
  const ref = site === "nail" ? { red: 0.1, pale: 0.02 } : { red: 0.42, pale: 0.06 };
  const pallorIndex = clamp(((ref.red - siteIndex) / (ref.red - ref.pale)) * 100, 0, 100);

  return {
    site,
    meanR: sr / n,
    meanG: sg / n,
    meanB: sb / n,
    erythemaIndex: ei,
    pallorIndex,
    siteIndex,
    hb,
    quality,
    mask,
    width,
    height,
    wbGains: gains,
  };
}

export interface FusedEstimate {
  hb: number;
  ci: number;
  confidence: number;
  conjunctivaHb: number;
  nailHb: number;
}

/** Dual-site fusion: conjunctiva weighted higher (stronger published correlation with Hb). */
export function fuseEstimates(conj: SiteAnalysis, nail: SiteAnalysis): FusedEstimate {
  const hb = fuseSiteHb(conj.hb, nail.hb);
  const diff = Math.abs(conj.hb - nail.hb);
  const qPenalty =
    [conj.quality, nail.quality].reduce(
      (acc, q) => acc + (q.lighting ? 0 : 1) + (q.lowGlare ? 0 : 1) + (q.roiLocked ? 0 : 1),
      0,
    );
  const confidence = clamp(Math.round(97 - diff * 6 - qPenalty * 5), 60, 98);
  const ci = Math.round((0.5 + diff * 0.25 + qPenalty * 0.15) * 10) / 10;
  return {
    hb: Math.round(hb * 10) / 10,
    ci: clamp(ci, 0.5, 2),
    confidence,
    conjunctivaHb: Math.round(conj.hb * 10) / 10,
    nailHb: Math.round(nail.hb * 10) / 10,
  };
}

/** Independent-site inverse-variance fusion; intervals use the same confidence level. */
export function fuseInverseVariance(conjHb: number, nailHb: number, conjCi: number, nailCi: number) {
  if (conjCi <= 0 || nailCi <= 0) return { hb: 0, ci: 0, reduction: 0 };
  const cWeight = 1 / (conjCi * conjCi);
  const nWeight = 1 / (nailCi * nailCi);
  const ci = Math.sqrt(1 / (cWeight + nWeight));
  return {
    hb: Math.round(((conjHb * cWeight + nailHb * nWeight) / (cWeight + nWeight)) * 10) / 10,
    ci,
    reduction: Math.round((1 - ci / Math.min(conjCi, nailCi)) * 100),
  };
}

/** Reference site uncertainty ratio gives conjunctiva 60 % / nail bed 40 %. */
export function fuseSiteHb(conjHb: number, nailHb: number): number {
  return fuseInverseVariance(conjHb, nailHb, 1 / Math.sqrt(0.6), 1 / Math.sqrt(0.4)).hb;
}

/** sRGB (0-255) to CIE L*a*b* (D65). a* is the red-green axis used as a redness index. */
export function rgbToLab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const Y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  const Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return { L: 116 * f(Y) - 16, a: 500 * (f(X) - f(Y)), b: 200 * (f(Y) - f(Z)) };
}
