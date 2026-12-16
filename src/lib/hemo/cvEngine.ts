import { ANALYSIS_SIZE, HB_MAX, HB_MIN, rgbToLab, type Site } from './analysis';
import type { SiteTelemetry } from './telemetry';

/** Live-only geometry; demo sample calibration and segmentation remain unchanged. */
export const CV_ROI = {
  conjunctiva: { x0: 0.25, x1: 0.75, y0: 0.45, y1: 0.72 },
  nail: { x0: 0.36, x1: 0.64, y0: 0.25, y1: 0.60 },
} satisfies Record<Site, { x0: number; x1: number; y0: number; y1: number }>;
export const CV_REFERENCE = { x0: 0.05, x1: 0.20, y0: 0.60, y1: 0.75 };
export const MIN_LAPLACIAN_VARIANCE = 40;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export interface CVMetrics {
  lab: { L: number; a: number; b: number };
  normalizedA: number;
  referenceL: number;
  referencePixels: number;
  roiPixels: number;
  glare: number;
  laplacianVariance: number;
  sharpnessPercent: number;
  pixelVariance: number;
  rejection: string | null;
}
export interface CVAnalysis extends CVMetrics {
  site: Site;
  width: number;
  height: number;
  mask: Uint8Array;
  hb: number;
  ci: number;
  tele: SiteTelemetry;
}

export function inLiveROI(x: number, y: number, site: Site) {
  const r = CV_ROI[site];
  if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) return false;
  return site === 'nail' || ((x - (r.x0 + r.x1) / 2) / ((r.x1 - r.x0) / 2)) ** 2 + ((y - (r.y0 + r.y1) / 2) / ((r.y1 - r.y0) / 2)) ** 2 <= 1;
}

export function cvQualityRejection(glare: number, lightness: number, laplacianVariance: number): string | null {
  if (glare > 8) return 'Blocked Retake: Specular glare detected — tilt slightly away from light';
  if (lightness < 25) return 'Blocked Retake: Too dark — use diffuse daylight';
  if (lightness > 90) return 'Blocked Retake: Overexposed — move away from bright light';
  if (laplacianVariance < MIN_LAPLACIAN_VARIANCE) return 'Blocked Retake: Motion blur detected — hold steady';
  return null;
}

/** Heuristic optical noise interval, not a fitted clinical confidence interval. */
export function opticalInterval(pixelVariance: number, glare: number, laplacianVariance: number) {
  const precision = 1 / (1 + Math.max(0, pixelVariance) / 100 + glare / 8 + MIN_LAPLACIAN_VARIANCE / Math.max(1, laplacianVariance));
  return clamp(0.45 / Math.sqrt(precision), 0.45, 3);
}

/** Illustrative Lab regression anchored to demo reference values, not patient-trained coefficients. */
export function regressLab(site: Site, normalizedA: number, lightness: number) {
  const anchor = site === 'conjunctiva' ? { a: 31.4, hb: 13.6, slope: 0.19 } : { a: 18.2, hb: 13.45, slope: 0.25 };
  return clamp(anchor.hb + anchor.slope * (normalizedA - anchor.a) - 0.015 * (lightness - 60), HB_MIN, HB_MAX);
}

/** Pure per-pixel extraction, with RGB/Lab statistics strictly inside the live ROI. */
export function analyzeCVPixels(data: Uint8ClampedArray, width: number, height: number, site: Site): CVAnalysis {
  if (width < 3 || height < 3 || data.length !== width * height * 4) throw new Error('Invalid image dimensions.');
  const mask = new Uint8Array(width * height);
  const gray = (idx: number) => (data[idx * 4] ?? 0) * 0.299 + (data[idx * 4 + 1] ?? 0) * 0.587 + (data[idx * 4 + 2] ?? 0) * 0.114;
  let n=0, highlights=0, L=0, a=0, b=0, a2=0, rSum=0, gSum=0, bSum=0, refL=0, refN=0;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const nx=(x+0.5)/width, ny=(y+0.5)/height, idx=y*width+x;
    const roi=inLiveROI(nx,ny,site);
    const reference=nx>=CV_REFERENCE.x0&&nx<=CV_REFERENCE.x1&&ny>=CV_REFERENCE.y0&&ny<=CV_REFERENCE.y1&&!roi;
    if(!roi&&!reference)continue;
    const r=data[idx*4]??0,g=data[idx*4+1]??0,bl=data[idx*4+2]??0;
    const lab=rgbToLab(r,g,bl);
    if(reference){refL+=lab.L;refN++;}
    if(!roi)continue;
    mask[idx]=1;n++;L+=lab.L;a+=lab.a;b+=lab.b;a2+=lab.a*lab.a;rSum+=r;gSum+=g;bSum+=bl;
    if(r>245&&g>245&&bl>245)highlights++;
  }
  if(!n)throw new Error('No pixels inside alignment guide.');
  let lap=0,lap2=0,lapN=0;
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++) {
    const i=y*width+x;
    if(!mask[i]||!mask[i-1]||!mask[i+1]||!mask[i-width]||!mask[i+width])continue;
    const v=gray(i-1)+gray(i+1)+gray(i-width)+gray(i+width)-4*gray(i);lap+=v;lap2+=v*v;lapN++;
  }
  const lab={L:L/n,a:a/n,b:b/n}, referenceL=refN?refL/refN:lab.L;
  const normalizedA=lab.a*clamp(70/Math.max(1,referenceL),0.8,1.2);
  const pixelVariance=Math.max(0,a2/n-lab.a*lab.a);
  const laplacianVariance=lapN?Math.max(0,lap2/lapN-(lap/lapN)**2):0;
  const glare=highlights/n*100;
  const rejection=cvQualityRejection(glare,lab.L,laplacianVariance);
  const sharpnessPercent=clamp(laplacianVariance/200*100,0,100);
  const metrics: CVMetrics={lab,normalizedA,referenceL,referencePixels:refN,roiPixels:n,glare,laplacianVariance,sharpnessPercent,pixelVariance,rejection};
  const raw: [number,number,number]=[rSum/n,gSum/n,bSum/n];
  const tele: SiteTelemetry={exposure:clamp(100-Math.abs(lab.L-60)*2,0,100),glare,focus:laplacianVariance<MIN_LAPLACIAN_VARIANCE?'Blurred':laplacianVariance<100?'Soft':'Sharp',aStar:normalizedA,erythema:(raw[0]-raw[1])/(raw[0]+raw[1]+1),wbCompensated:false,gains:[1,1,1],raw,balanced:raw,coverage:100,pallor:clamp((31.4-normalizedA)/31.4*100,0,100),optical:metrics};
  return {...metrics,site,width,height,mask,hb:regressLab(site,normalizedA,lab.L),ci:opticalInterval(pixelVariance,glare,laplacianVariance),tele};
}

/** Browser API access stays in call bodies; no photo/video data leaves this device. */
export function analyzeCVSource(source: CanvasImageSource, width: number, height: number, site: Site, preview=true) {
  const canvas=document.createElement('canvas');canvas.width=ANALYSIS_SIZE;canvas.height=ANALYSIS_SIZE;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('Canvas is unavailable.');
  const side=Math.min(width,height);ctx.drawImage(source,(width-side)/2,(height-side)/2,side,side,0,0,ANALYSIS_SIZE,ANALYSIS_SIZE);
  const pixels=ctx.getImageData(0,0,ANALYSIS_SIZE,ANALYSIS_SIZE);
  const analysis=analyzeCVPixels(pixels.data,ANALYSIS_SIZE,ANALYSIS_SIZE,site);
  let img='',roiImg='';
  if(preview){
    img=canvas.toDataURL('image/jpeg',0.9);
    const r=CV_ROI[site],crop=document.createElement('canvas');crop.width=Math.round((r.x1-r.x0)*ANALYSIS_SIZE);crop.height=Math.round((r.y1-r.y0)*ANALYSIS_SIZE);
    const c=crop.getContext('2d');if(!c)throw new Error('Canvas is unavailable.');
    if(site==='conjunctiva'){c.beginPath();c.ellipse(crop.width/2,crop.height/2,crop.width/2,crop.height/2,0,0,Math.PI*2);c.clip();}
    c.drawImage(canvas,r.x0*ANALYSIS_SIZE,r.y0*ANALYSIS_SIZE,crop.width,crop.height,0,0,crop.width,crop.height);roiImg=crop.toDataURL('image/png');
  }
  return {img,roiImg,analysis};
}

export function drawCVMask(canvas: HTMLCanvasElement, analysis: CVAnalysis) {
  canvas.width=analysis.width;canvas.height=analysis.height;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  const color=getComputedStyle(canvas).getPropertyValue('--cyan').trim();
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle=color;ctx.globalAlpha=0.45;
  for(let i=0;i<analysis.mask.length;i++)if(analysis.mask[i])ctx.fillRect(i%analysis.width,Math.floor(i/analysis.width),1,1);
  ctx.globalAlpha=1;
}