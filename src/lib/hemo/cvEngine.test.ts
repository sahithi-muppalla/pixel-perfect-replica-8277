import { describe, expect, it } from 'vitest';
import { rgbToLab } from './analysis';
import { analyzeCVPixels, CV_REFERENCE, cvQualityRejection, inLiveROI, opticalInterval, regressLab } from './cvEngine';

function frame(roi: (x: number,y: number)=>[number,number,number], outside: [number,number,number]=[180,170,160]) {
  const size=100,data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const rgb=inLiveROI((x+.5)/size,(y+.5)/size,'conjunctiva')?roi(x,y):outside;
    const i=(y*size+x)*4;data[i]=rgb[0];data[i+1]=rgb[1];data[i+2]=rgb[2];data[i+3]=255;
  }
  return data;
}
const textured=(x:number,y:number):[number,number,number]=>{const d=(x+y)%2?12:-12;return [190+d,120+d,110+d];};

describe('real ROI pixel engine',()=>{
  it('averages Lab on individual ROI pixels instead of converting mean RGB',()=>{
    const r=analyzeCVPixels(frame(textured),100,100,'conjunctiva');
    const a=rgbToLab(202,132,122),b=rgbToLab(178,108,98);
    expect(r.lab.L).toBeCloseTo((a.L+b.L)/2,1);
    expect(r.lab.a).toBeCloseTo((a.a+b.a)/2,1);
    expect(r.lab.b).toBeCloseTo((a.b+b.b)/2,1);
    expect(r.laplacianVariance).toBeGreaterThan(40);
    expect(r.rejection).toBeNull();
  });
  it('pixels outside ROI cannot change extracted tissue Lab',()=>{
    const a=analyzeCVPixels(frame(textured,[240,240,240]),100,100,'conjunctiva');
    const b=analyzeCVPixels(frame(textured,[80,80,80]),100,100,'conjunctiva');
    expect(a.lab).toEqual(b.lab);
    expect(a.referenceL).toBeGreaterThan(b.referenceL);
    expect(a.normalizedA).toBeLessThan(b.normalizedA);
  });
  it('the reference border is outside both measurement guides',()=>{
    const x=(CV_REFERENCE.x0+CV_REFERENCE.x1)/2,y=(CV_REFERENCE.y0+CV_REFERENCE.y1)/2;
    expect(inLiveROI(x,y,'conjunctiva')).toBe(false);
    expect(inLiveROI(x,y,'nail')).toBe(false);
  });
  it('inner nail ROI excludes white tip and base/lunula',()=>{
    expect(inLiveROI(.5,.4,'nail')).toBe(true);
    expect(inLiveROI(.5,.12,'nail')).toBe(false);
    expect(inLiveROI(.5,.8,'nail')).toBe(false);
  });
  it('flat ROI blocks motion blur using zero Laplacian variance',()=>{
    const r=analyzeCVPixels(frame(()=>[190,120,110]),100,100,'conjunctiva');
    expect(r.laplacianVariance).toBe(0);
    expect(r.rejection).toContain('Motion blur');
  });
  it('saturated RGB highlights are counted inside ROI',()=>{
    const r=analyzeCVPixels(frame(()=>[255,255,255]),100,100,'conjunctiva');
    expect(r.glare).toBe(100);
    expect(r.rejection).toContain('Specular glare');
  });
  it('glare blocks above 8 percent, not at 8 percent',()=>{
    expect(cvQualityRejection(8,60,100)).toBeNull();
    expect(cvQualityRejection(8.01,60,100)).toContain('Specular glare');
  });
  it('exposure accepts 25 through 90 Lab lightness',()=>{
    expect(cvQualityRejection(0,25,100)).toBeNull();
    expect(cvQualityRejection(0,90,100)).toBeNull();
    expect(cvQualityRejection(0,24.9,100)).toContain('Too dark');
    expect(cvQualityRejection(0,90.1,100)).toContain('Overexposed');
  });
  it('variance and glare/blur noise widen optical uncertainty',()=>{
    const clean=opticalInterval(1,0,300);
    expect(opticalInterval(100,0,300)).toBeGreaterThan(clean);
    expect(opticalInterval(1,7,300)).toBeGreaterThan(clean);
    expect(opticalInterval(1,0,45)).toBeGreaterThan(clean);
  });
  it('illustrative Hb regression responds to normalized redness and lightness',()=>{
    expect(regressLab('conjunctiva',31.4,60)).toBe(13.6);
    expect(regressLab('conjunctiva',15,60)).toBeLessThan(13.6);
    expect(regressLab('conjunctiva',31.4,80)).toBeLessThan(13.6);
  });
});