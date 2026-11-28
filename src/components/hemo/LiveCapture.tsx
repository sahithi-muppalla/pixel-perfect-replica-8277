import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, FlipHorizontal, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { analyzeSource, drawMask } from '@/lib/hemo/image';
import { ROI, type Site } from '@/lib/hemo/analysis';
import { siteTelemetry, qualityRejection, type SiteTelemetry } from '@/lib/hemo/telemetry';
import type { SiteReading } from '@/lib/hemo/types';

export function LiveCapture({ onCapture, onTelemetry, xray }: { onCapture: (site: Site, reading: SiteReading) => void; onTelemetry: (t: SiteTelemetry | null) => void; xray: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const mask = useRef<HTMLCanvasElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const [site, setSite] = useState<Site>('conjunctiva');
  const [facing, setFacing] = useState<'environment'|'user'>('environment');
  const [tele, setTele] = useState<SiteTelemetry | null>(null);
  const [captured, setCaptured] = useState<Site[]>([]);
  const stop = () => { stream.current?.getTracks().forEach(t=>t.stop()); stream.current = null; setActive(false); onTelemetry(null); };
  useEffect(() => {
    let cancelled = false;
    if (!active) return;
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access is not available in this browser.');
        const s = await navigator.mediaDevices.getUserMedia({video:{ facingMode: {ideal:facing}, width:{ideal:640}, height:{ideal:640}},audio:false});
        if (cancelled) {s.getTracks().forEach(t=>t.stop()); return;}
        stream.current = s;
        if (video.current) {video.current.srcObject=s; await video.current.play();}
      } catch (e) {if (!cancelled) {setError(e instanceof Error ? e.message : 'Camera permission was denied.'); setActive(false);}}
    }
    void start();
    return () => { cancelled=true; stream.current?.getTracks().forEach(t=>t.stop()); stream.current=null; };
  },[active,facing]);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(()=> {
      const v=video.current;
      if (!v || !v.videoWidth || v.readyState<2) return;
      const a=analyzeSource(v,v.videoWidth,v.videoHeight,site,false).analysis;
      const t=siteTelemetry(a); setTele(t); onTelemetry(t);
      if (mask.current) drawMask(mask.current,a);
    },350);
    return ()=>window.clearInterval(timer);
  },[active,site,onTelemetry]);
  const capture = () => {
    const v=video.current;
    if (!v || !v.videoWidth) return;
    const {dataUrl,analysis}=analyzeSource(v,v.videoWidth,v.videoHeight,site);
    const t=siteTelemetry(analysis);
    const rejection=qualityRejection(t);
    if (rejection) {setError(`Scan rejected: ${rejection}. Retake in diffuse daylight.`); return;}
    onCapture(site,{img:dataUrl,hb:analysis.hb,tele:t,analysis});
    setCaptured(prev=>[...new Set([...prev,site])]); setError('');
    if (site==='conjunctiva') setSite('nail'); else stop();
  };
  const r=ROI[site];
  return <div className="rounded-lg border border-obsidian-border bg-obsidian p-3 text-obsidian-foreground">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1">{(['conjunctiva','nail'] as const).map(s=><Button key={s} variant="ghost" size="sm" className={s===site?'bg-obsidian-2 text-cyan':'text-obsidian-muted'} onClick={()=>{setSite(s);setError('');}}>{s==='conjunctiva'?'01 · Eyelid':'02 · Nail bed'}{captured.includes(s)?' ✓':''}</Button>)}</div><Button variant="ghost" size="icon" title="Flip camera" aria-label="Flip camera" className="text-obsidian-muted" onClick={()=>setFacing(f=>f==='user'?'environment':'user')}><FlipHorizontal/></Button></div>
    <div className="relative mx-auto aspect-square max-h-64 max-w-64 overflow-hidden rounded-md bg-obsidian-2">
      <video ref={video} autoPlay muted playsInline className="size-full object-cover"/>
      {!active && <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-obsidian-muted"><Camera className="size-9"/><span className="text-xs">{captured.length===2?'Both sites captured':'Camera is off'}</span></div>}
      {active && <><svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 size-full" fill="none" stroke="var(--cyan)" strokeWidth=".6">{site==='conjunctiva'?<path d={`M${r.x0*100} ${r.y0*100+2}Q50 ${r.y0*100+12} ${r.x1*100} ${r.y0*100+2}Q50 ${r.y1*100+10} ${r.x0*100} ${r.y0*100+2}Z`}/>:<rect x={r.x0*100} y={r.y0*100} width={(r.x1-r.x0)*100} height={(r.y1-r.y0)*100} rx="3"/>}</svg><canvas ref={mask} width="640" height="640" className={xray?'absolute inset-0 size-full pointer-events-none opacity-50':'hidden'}/></>}
    </div>
    <p className="mt-2 text-center text-xs text-obsidian-muted">{site==='conjunctiva'?'Gently lower eyelid; align inner pink tissue in the crescent.':'Align bare nail beds in the rectangle; remove nail polish.'}</p>
    {tele && <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono text-xs"><span>EXP {tele.exposure}%</span><span className={tele.glare>=3?'text-alert':'text-cyan'}>GLARE {tele.glare}%</span><span>a* {tele.aStar}</span></div>}
    {error && <p role="alert" className="mt-3 text-xs text-warning">{error}</p>}
    <div className="mt-3 flex justify-center gap-2">{active?<><Button size="sm" onClick={capture}><ScanLine/>Capture {site==='conjunctiva'?'eyelid':'nail bed'}</Button><Button variant="outline" size="sm" onClick={stop}><CameraOff/>Stop</Button></>:<Button size="sm" onClick={()=>{setError('');setActive(true);}}><Camera/>Enable camera</Button>}</div>
    <p className="mt-3 text-[10px] text-obsidian-muted">Experimental pixel model · no trained U-Net · confirm any estimate with CBC. Images never leave this device.</p>
  </div>;
}
