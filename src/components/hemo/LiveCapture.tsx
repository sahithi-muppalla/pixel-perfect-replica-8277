import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, FlipHorizontal, ScanLine, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { analyzeCVSource, CV_REFERENCE, CV_ROI, drawCVMask, type CVAnalysis } from '@/lib/hemo/cvEngine';
import type { Site } from '@/lib/hemo/analysis';
import type { SiteTelemetry } from '@/lib/hemo/telemetry';
import type { SiteReading } from '@/lib/hemo/types';
import { QUALITY_CHECK_SECONDS } from '@/lib/hemo/simulation';

type Props = { onCapture: (site: Site, reading: SiteReading) => void; onInvalidate: (site: Site) => void; onTelemetry: (t: SiteTelemetry | null) => void; onFallback: () => void; xray: boolean };

export function LiveCapture({ onCapture, onInvalidate, onTelemetry, onFallback, xray }: Props) {
  const video=useRef<HTMLVideoElement>(null),mask=useRef<HTMLCanvasElement>(null),fileInput=useRef<HTMLInputElement>(null),stream=useRef<MediaStream|null>(null);
  const timer=useRef<ReturnType<typeof setInterval>|null>(null),uploadVersion=useRef(0);
  const [active,setActive]=useState(true),[ready,setReady]=useState(false),[checking,setChecking]=useState<number|null>(null);
  const [error,setError]=useState(''),[site,setSite]=useState<Site>('conjunctiva'),[facing,setFacing]=useState<'environment'|'user'>('environment');
  const [cv,setCV]=useState<CVAnalysis|null>(null),[captured,setCaptured]=useState<Site[]>([]),[photo,setPhoto]=useState(''),[uploading,setUploading]=useState(false);
  const cancelCheck=()=>{if(timer.current!==null)clearInterval(timer.current);timer.current=null;setChecking(null);};
  const stop=()=>{cancelCheck();stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;if(video.current)video.current.srcObject=null;setActive(false);setReady(false);};
  useEffect(()=>{
    let cancelled=false;setReady(false);
    if(!active)return;
    async function start(){try{
      if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera is unavailable. Upload a test photo instead.');
      const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:640},height:{ideal:640}},audio:false});
      if(cancelled){s.getTracks().forEach(t=>t.stop());return;}stream.current=s;
      if(video.current){video.current.srcObject=s;await video.current.play();}
      if(!cancelled)setReady(true);
    }catch(e){if(!cancelled){stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setError(e instanceof Error?e.message:'Camera permission was denied. Upload a test photo instead.');setActive(false);}}}
    void start();return()=>{cancelled=true;if(timer.current!==null)clearInterval(timer.current);timer.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;};
  },[active,facing]);
  useEffect(()=>()=>{uploadVersion.current++;},[]);
  useEffect(()=>{
    if(!active||!ready)return;
    const tick=setInterval(()=>{const v=video.current;if(!v||!v.videoWidth||v.readyState<2)return;
      try{const a=analyzeCVSource(v,v.videoWidth,v.videoHeight,site,false).analysis;setCV(a);onTelemetry(a.tele);}catch{setError('Camera frame cannot be read. Upload a photo instead.');}
    },350);return()=>clearInterval(tick);
  },[active,ready,site,onTelemetry]);
  useEffect(()=>{if(mask.current&&cv&&xray)drawCVMask(mask.current,cv);},[cv,xray]);
  const clearSiteTelemetry=()=>{setCV(null);onTelemetry(null);};
  const selectSite=(next:Site)=>{cancelCheck();uploadVersion.current++;setUploading(false);setSite(next);setPhoto('');setError('');clearSiteTelemetry();};
  const accept=(result:ReturnType<typeof analyzeCVSource>,target:Site)=>{
    setCV(result.analysis);onTelemetry(result.analysis.tele);setPhoto(result.img);
    if(result.analysis.rejection){setCaptured(prev=>prev.filter(s=>s!==target));setError(result.analysis.rejection);return;}
    onCapture(target,{img:result.img,roiImg:result.roiImg,hb:result.analysis.hb,ci:result.analysis.ci,tele:result.analysis.tele,cv:result.analysis});
    setCaptured(prev=>[...new Set([...prev,target])]);setError('');
    if(target==='conjunctiva'){setSite('nail');setPhoto('');clearSiteTelemetry();}else stop();
  };
  const finish=()=>{const v=video.current;if(!v||!v.videoWidth||v.readyState<2){setError('Camera frame unavailable. Upload a photo instead.');return;}try{accept(analyzeCVSource(v,v.videoWidth,v.videoHeight,site),site);}catch{setError('The frame could not be analyzed. Please retake.');}};
  const capture=()=>{if(!ready||timer.current!==null||uploading)return;onInvalidate(site);setCaptured(prev=>prev.filter(s=>s!==site));setError('');setChecking(QUALITY_CHECK_SECONDS);let remaining=QUALITY_CHECK_SECONDS;
    timer.current=setInterval(()=>{remaining--;if(remaining===0){cancelCheck();finish();}else setChecking(remaining);},1000);
  };
  const upload=async(file:File)=>{
    cancelCheck();stop();onInvalidate(site);setCaptured(prev=>prev.filter(s=>s!==site));setError('');clearSiteTelemetry();
    const version=++uploadVersion.current,target=site;setUploading(true);const url=URL.createObjectURL(file);
    try{const image=new Image();image.src=url;await image.decode();if(version!==uploadVersion.current)return;
      accept(analyzeCVSource(image,image.naturalWidth,image.naturalHeight,target),target);
    }catch{if(version===uploadVersion.current)setError('This photo could not be read. Choose a valid JPG, PNG or WebP image.');}
    finally{URL.revokeObjectURL(url);if(version===uploadVersion.current)setUploading(false);}
  };
  const r=CV_ROI[site],ref=CV_REFERENCE;
  return <div className="rounded-lg border border-obsidian-border bg-obsidian p-3 text-obsidian-foreground">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1">{(['conjunctiva','nail'] as const).map(s=><Button key={s} variant="ghost" size="sm" aria-pressed={s===site} className={s===site?'bg-obsidian-2 text-cyan':'text-obsidian-muted'} onClick={()=>selectSite(s)}>{s==='conjunctiva'?'01 · Eyelid':'02 · Nail bed'}{captured.includes(s)?' ✓':''}</Button>)}</div><Button variant="ghost" size="icon" title="Flip camera" aria-label="Flip camera" disabled={uploading} className="text-obsidian-muted" onClick={()=>{cancelCheck();clearSiteTelemetry();setFacing(f=>f==='user'?'environment':'user');}}><FlipHorizontal/></Button></div>
    <p className="mb-2 text-center font-mono text-xs text-cyan">Step {site==='conjunctiva'?'1 of 2 · Lower-eyelid conjunctiva':'2 of 2 · Inner nail plate'}</p>
    <div className="relative mx-auto aspect-square max-h-64 max-w-64 overflow-hidden rounded-md bg-obsidian-2">
      <video ref={video} autoPlay muted playsInline className="size-full object-cover"/>
      {!active&&(photo?<img src={photo} alt={`Uploaded ${site} frame`} className="absolute inset-0 size-full object-cover"/>:<div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-obsidian-muted"><Camera className="size-9"/><span className="text-xs">{captured.length===2?'Both sites captured':'Camera off · Upload available'}</span></div>)}
      {(active||photo)&&<><svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" fill="none" stroke="var(--cyan)" strokeWidth=".6">{site==='conjunctiva'?<ellipse cx={(r.x0+r.x1)*50} cy={(r.y0+r.y1)*50} rx={(r.x1-r.x0)*50} ry={(r.y1-r.y0)*50}/>:<><path d="M34 62V24Q50 15 66 24V62" strokeDasharray="2 2"/><rect x={r.x0*100} y={r.y0*100} width={(r.x1-r.x0)*100} height={(r.y1-r.y0)*100}/></>}<rect x={ref.x0*100} y={ref.y0*100} width={(ref.x1-ref.x0)*100} height={(ref.y1-ref.y0)*100} stroke="var(--warning)" strokeDasharray="2 2"/></svg><canvas ref={mask} className={xray?'absolute inset-0 size-full pointer-events-none':'hidden'}/></>}
    </div>
    <p className="mt-2 text-center text-xs text-obsidian-muted">{site==='conjunctiva'?'Gently lower eyelid; align pink tissue within the oval.':'Align one bare nail; keep white tip and lunula outside the inner box.'}</p>
    <p className="mt-1 text-center text-[10px] text-obsidian-muted">Amber box · surrounding reference tissue</p>
    {cv&&<div aria-label="Live pixel quality" className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-[10px]"><div className={cv.laplacianVariance<40?'text-alert':'text-cyan'}>Sharpness {cv.sharpnessPercent.toFixed(0)}%<p className="text-obsidian-muted">Lap σ² {cv.laplacianVariance.toFixed(1)}</p></div><div className={cv.glare>8?'text-alert':'text-cyan'}>Glare {cv.glare.toFixed(1)}%<p className="text-obsidian-muted">Gate &gt;8%</p></div><div className={cv.lab.L<25||cv.lab.L>90?'text-alert':'text-cyan'}>Lighting {cv.lab.L>=25&&cv.lab.L<=90?'OK':'Blocked'}<p className="text-obsidian-muted">L* {cv.lab.L.toFixed(1)}</p></div><p className="col-span-3 text-obsidian-muted">Raw a* {cv.lab.a.toFixed(1)} · b* {cv.lab.b.toFixed(1)} · Normalized a* {cv.normalizedA.toFixed(1)} · Ref L* {cv.referenceL.toFixed(1)}</p></div>}
    {(error||cv?.rejection)&&<p role="alert" className="mt-3 rounded border border-alert/40 bg-alert/10 p-2 text-xs text-alert">{error||cv?.rejection}</p>}
    {checking!==null&&<p role="status" className="mt-3 text-center font-mono text-xs text-cyan">Quality check · {checking}s remaining · Glare / blur / alignment</p>}
    <input ref={fileInput} type="file" accept="image/*" aria-label={`Upload ${site} test photo`} className="hidden" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value='';if(f)void upload(f);}}/>
    <div className="mt-3 flex flex-wrap justify-center gap-2">{active?<><Button size="sm" disabled={!ready||checking!==null||uploading} onClick={capture}><ScanLine/>{!ready?'Opening camera…':`Capture ${site==='conjunctiva'?'eyelid':'nail bed'}`}</Button><Button variant="outline" size="sm" onClick={stop}><CameraOff/>Stop</Button></>:<Button size="sm" onClick={()=>{setError('');setPhoto('');clearSiteTelemetry();setActive(true);}}><Camera/>Enable camera</Button>}<Button variant="outline" size="sm" disabled={uploading||checking!==null} onClick={()=>fileInput.current?.click()}><Upload/>{uploading?'Analyzing photo…':'Upload Test Photo'}</Button>{(!active||error)&&<Button variant="ghost" size="sm" onClick={onFallback}>Use sample images</Button>}</div>
    <p className="mt-3 text-[10px] text-obsidian-muted">On-device L*a*b* pixel regression prototype — requires clinical CBC validation.</p>
  </div>;
}
