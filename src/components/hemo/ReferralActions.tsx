import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Download, MapPin, Navigation, ShieldCheck, Printer, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import type { Evaluation } from '@/lib/hemo/workbench';
import { BAND_LABEL, COHORTS, type Cohort } from '@/lib/hemo/who';

export const DISCLAIMER = 'HemoLens is a non-invasive triage and screening tool aligned with WHO guidelines, not a diagnostic replacement for a clinical Complete Blood Count (CBC).';
export function ReferralActions({ evaluation:e, cohort, beneficiary, demo, open, onOpenChange, labOpen, onLabOpenChange }: { evaluation:Evaluation; cohort:Cohort; beneficiary:string; demo:boolean; open:boolean; onOpenChange:(v:boolean)=>void; labOpen:boolean; onLabOpenChange:(v:boolean)=>void }) {
  const qr=useRef<HTMLDivElement>(null);
  const [area,setArea]=useState(''); const [location,setLocation]=useState<[number,number]|null>(null); const [locating,setLocating]=useState(false); const [locationError,setLocationError]=useState(''); const [saving,setSaving]=useState(false);
  const group=COHORTS.find(c=>c.id===cohort)?.label ?? cohort;
  const payload=JSON.stringify({app:'HemoLens',prototype:true,simulation:demo,beneficiary:beneficiary||'Not provided',cohort:group,hb:e.hb,uncertainty:e.ci,band:e.band,tests:e.tests,confirm:'Laboratory CBC required'});
  const download=async()=>{
    setSaving(true);
    try {
      const {jsPDF}=await import('jspdf'); const doc=new jsPDF();
      const mono=(text:string)=>text.replace(/[^\x20-\x7E]/g,' ');
      doc.setFont('helvetica','bold'); doc.setFontSize(24); doc.text('HemoLens',18,23);
      doc.setFontSize(12);doc.text('PHC / LAB REFERRAL SLIP',18,34);
      doc.setFont('helvetica','normal');doc.setFontSize(10);doc.text(demo?'SIMULATED SCREENING - NOT A PATIENT RESULT':'EXPERIMENTAL SCREENING - CONFIRM WITH CBC',18,43);
      const lines=[`Beneficiary / ABHA / RCH ID: ${beneficiary||'Not provided'}`,`Cohort: ${group}`,`Estimated Hb: ${e.hb.toFixed(1)} +/- ${e.ci.toFixed(1)} g/dL`,`WHO band: ${BAND_LABEL[e.band]}`,`Normal cutoff: >= ${e.thresholds.normal.toFixed(1)} g/dL`,`Referral: ${e.referral.urgency}`];
      lines.forEach((t,i)=>doc.text(mono(t),18,59+i*9));
      doc.setFont('helvetica','bold');doc.text('Recommended confirmatory tests',18,122);doc.setFont('helvetica','normal');e.tests.forEach((t,i)=>doc.text(mono(`- ${t}`),18,132+i*8));
      let y=167;doc.text('Tier 2 heuristic risk indices (not clinical probabilities)',18,y);e.risks.forEach(r=>{y+=8;doc.text(`${r.label}: ${r.score}/100 (${r.level})`,18,y);});
      const canvas=qr.current?.querySelector('canvas');if(canvas) doc.addImage(canvas.toDataURL('image/png'),'PNG',147,55,43,43);
      doc.text('100% on-device generation / DPDP privacy design',18,210);
      doc.text('No image or beneficiary data uploaded or synced.',18,218);
      doc.text(doc.splitTextToSize(DISCLAIMER,174),18,235);doc.text('Clinician signature: ___________________________',18,270);
      doc.save('HemoLens_Referral.pdf');
    } catch {toast.error('The referral could not be downloaded. Please try again.');} finally {setSaving(false);}
  };
  const locate=()=>{setLocating(true);setLocationError(''); if(!navigator.geolocation){setLocationError('Location is unavailable. Enter your town or postcode.');setLocating(false);return;} navigator.geolocation.getCurrentPosition(p=>{setLocation([p.coords.latitude,p.coords.longitude]);setLocating(false);},()=>{setLocationError('Location permission was unavailable. Enter your town or postcode instead.');setLocating(false);},{timeout:10000});};
  const query=location?`pathology lab or primary health centre near ${location[0]},${location[1]}`:`pathology lab or primary health centre ${area}`;
  return <>
    <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto bg-card"><DialogHeader><DialogTitle>PHC / Lab Referral Slip</DialogTitle><DialogDescription>{demo?'Simulation only — not a real patient referral.':'Experimental estimate — laboratory confirmation required.'}</DialogDescription></DialogHeader><div className="print-slip">
      <div className="flex items-start justify-between gap-4 border-b border-border pb-4"><div><p className="text-xl font-bold">Hemo<span className="text-primary">Lens</span></p><p className="mt-1 text-xs text-muted-foreground">Dual-site screening summary</p><p className="mt-3 text-xs font-semibold text-primary">{e.referral.urgency}</p></div><div ref={qr} className="shrink-0 bg-paper p-2"><QRCodeCanvas value={payload} size={100} level="M" marginSize={2}/></div></div>
      <dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div className="col-span-2"><dt className="text-xs text-muted-foreground">ABHA / RCH beneficiary ID</dt><dd className="break-all font-mono">{beneficiary||'Not provided'}</dd></div><div><dt className="text-xs text-muted-foreground">Patient cohort</dt><dd>{group}</dd></div><div><dt className="text-xs text-muted-foreground">WHO classification</dt><dd className="font-semibold">{BAND_LABEL[e.band]}</dd></div><div className="col-span-2 bg-surface-2 p-3"><dt className="text-xs text-muted-foreground">Experimental Hb estimate</dt><dd className="font-mono text-2xl">{e.hb.toFixed(1)} <span className="text-sm">± {e.ci.toFixed(1)} g/dL</span></dd></div></dl>
      <h3 className="mt-4 text-sm font-semibold">Recommended confirmatory panel</h3><ul className="mt-2 space-y-1 text-sm text-muted-foreground">{e.tests.map(t=><li key={t}>• {t}</li>)}</ul>
      <p className="mt-4 text-xs text-muted-foreground">Heuristic triage indices, not deficiency diagnoses: {e.risks.map(r=>`${r.label} ${r.score}/100`).join(' · ')}.</p>
      <div className="mt-4 flex items-center gap-2 rounded-md bg-accent p-3 text-xs font-medium text-primary"><ShieldCheck className="size-4"/>100% On-Device · DPDP Privacy by Design</div><p className="mt-3 text-[10px] leading-relaxed text-muted-foreground">{DISCLAIMER} DPDP compliance is a design target, not a legal certification.</p>
    </div><div className="no-print flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={()=>window.print()}><Printer/>Print</Button><Button disabled={saving} onClick={()=>void download()}><Download/>{saving?'Preparing…':'Download PDF'}</Button></div></DialogContent></Dialog>
    <Sheet open={labOpen} onOpenChange={onLabOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-md"><SheetHeader><SheetTitle>Find Nearest Lab / PHC</SheetTitle><SheetDescription>Confirm your screening with a laboratory CBC.</SheetDescription></SheetHeader><div className="mt-8 grid size-16 place-content-center rounded-lg bg-accent text-primary"><MapPin className="size-8"/></div><h3 className="mt-5 font-semibold">Choose a search location</h3><label htmlFor="lab-area" className="mt-4 block text-xs text-muted-foreground">Town, district or postcode</label><input id="lab-area" value={area} onChange={ev=>{setArea(ev.target.value);setLocation(null);}} className="mt-2 h-11 w-full rounded-md border border-input bg-card px-3 text-sm" placeholder="e.g. Hyderabad, 500001"/><Button variant="outline" className="mt-3 w-full" disabled={locating} onClick={locate}><Navigation/>{locating?'Locating…':'Use my current location'}</Button>{location&&<p className="mt-2 text-xs text-primary">Current location selected.</p>}{locationError&&<p role="alert" className="mt-2 text-xs text-destructive">{locationError}</p>}<Button asChild className="mt-5 w-full" disabled={!area.trim()&&!location}><a aria-disabled={!area.trim()&&!location} onClick={ev=>{if(!area.trim()&&!location)ev.preventDefault();}} href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer"><ExternalLink/>Search on Google Maps</a></Button><p className="mt-3 text-xs leading-relaxed text-muted-foreground">Google Maps receives your search location only when opened. No screening result or beneficiary ID is shared.</p><div className="mt-8 border-t border-border pt-5"><h3 className="text-sm font-semibold">At the facility</h3><ul className="mt-3 space-y-3 text-sm text-muted-foreground"><li>Bring the referral slip and discuss your symptoms with a clinician.</li><li>Request CBC and the recommended confirmatory panel.</li><li>Severe breathlessness, fainting or chest pain: seek immediate medical care.</li></ul></div></SheetContent></Sheet>
  </>;
}
