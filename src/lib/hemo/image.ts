import { ANALYSIS_SIZE, analyzePixels, type Site, type SiteAnalysis } from "./analysis";

const PREVIEW_SIZE = 640;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = src;
  });
}

/** Center-crops any drawable source to a square and returns preview + analysis. */
export function analyzeSource(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  site: Site,
  withPreview = true,
): { dataUrl: string; analysis: SiteAnalysis } {
  const side = Math.min(srcW, srcH);
  const sx = (srcW - side) / 2;
  const sy = (srcH - side) / 2;

  const preview = document.createElement("canvas");
  preview.width = PREVIEW_SIZE;
  preview.height = PREVIEW_SIZE;
  const previewCtx = preview.getContext("2d");
  if (!previewCtx) throw new Error("Canvas is unavailable");
  previewCtx.drawImage(source, sx, sy, side, side, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);

  const small = document.createElement("canvas");
  small.width = ANALYSIS_SIZE;
  small.height = ANALYSIS_SIZE;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas is unavailable");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(preview, 0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE);
  const { data } = ctx.getImageData(0, 0, ANALYSIS_SIZE, ANALYSIS_SIZE);

  return {
    dataUrl: withPreview ? preview.toDataURL("image/jpeg", 0.88) : "",
    analysis: analyzePixels(data, ANALYSIS_SIZE, ANALYSIS_SIZE, site),
  };
}

export async function analyzeUrl(src: string, site: Site) {
  const img = await loadImage(src);
  return analyzeSource(img, img.naturalWidth, img.naturalHeight, site);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

/** Paints the tissue segmentation mask onto a canvas sized to the preview. */
export function drawMask(canvas: HTMLCanvasElement, a: SiteAnalysis, rgb = [13, 148, 136]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const off = document.createElement("canvas");
  off.width = a.width;
  off.height = a.height;
  const octx = off.getContext("2d");
  if (!octx) return;
  const img = octx.createImageData(a.width, a.height);
  for (let i = 0; i < a.mask.length; i++) {
    if (a.mask[i]) {
      img.data[i * 4] = rgb[0] ?? 0;
      img.data[i * 4 + 1] = rgb[1] ?? 0;
      img.data[i * 4 + 2] = rgb[2] ?? 0;
      img.data[i * 4 + 3] = 150;
    }
  }
  octx.putImageData(img, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
}
