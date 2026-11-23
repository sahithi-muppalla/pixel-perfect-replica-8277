import { useEffect, useRef, useState } from "react";
import { Apple, Download, Eye, Hand, Loader2, MapPin, Printer, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import type { FusedEstimate } from "@/lib/hemo/analysis";
import { drawMask } from "@/lib/hemo/image";
import { downloadReferralPdf } from "@/lib/hemo/referral";
import { type MicronutrientRisk, type RiskLevel, SYMPTOMS, referralAdvice } from "@/lib/hemo/risk";
import type { AppMode, Capture, Intake } from "@/lib/hemo/types";
import { BAND_LABEL, type Band, type Thresholds } from "@/lib/hemo/who";
import { cn } from "@/lib/utils";

const BAND_TEXT: Record<Band, string> = {
  normal: "text-risk-normal",
  mild: "text-risk-mild",
  moderate: "text-risk-moderate",
  severe: "text-risk-severe",
};
const BAND_BADGE: Record<Band, string> = {
  normal: "border-risk-normal/50 bg-risk-normal/15 text-risk-normal",
  mild: "border-risk-mild/50 bg-risk-mild/15 text-risk-mild",
  moderate: "border-risk-moderate/50 bg-risk-moderate/15 text-risk-moderate",
  severe: "border-risk-severe/50 bg-risk-severe/15 text-risk-severe",
};
const LEVEL_BAR: Record<RiskLevel, string> = {
  low: "bg-risk-normal",
  moderate: "bg-risk-mild",
  high: "bg-risk-severe",
};
const LEVEL_TEXT: Record<RiskLevel, string> = {
  low: "text-risk-normal",
  moderate: "text-risk-mild",
  high: "text-risk-severe",
};

const G_MIN = 5, G_MAX = 17;

function Gauge({ hb, ci, t }: { hb: number; ci: number; t: Thresholds }) {
  const cx = 150, cy = 150, R = 120;
  const pt = (v: number, r = R) => {
    const f = (Math.min(G_MAX, Math.max(G_MIN, v)) - G_MIN) / (G_MAX - G_MIN);
    const a = Math.PI * (1 - f);
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)] as const;
  };
  const arc = (a: number, b: number, r = R) => {
    const [x1, y1] = pt(a, r);
    const [x2, y2] = pt(b, r);
    return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`;
  };
  const segs: [number, number, string][] = [
    [G_MIN, t.moderate, "var(--risk-severe)"],
    [t.moderate, t.mild, "var(--risk-moderate)"],
    [t.mild, t.normal, "var(--risk-mild)"],
    [t.normal, G_MAX, "var(--risk-normal)"],
  ];
  const [nx0, ny0] = pt(hb, R - 44);
  const [nx, ny] = pt(hb, R + 4);
  const [dx, dy] = pt(hb);
  const [lx, ly] = pt(hb - ci, R + 14);
  const [hx, hy] = pt(hb + ci, R + 14);

  return (
    <svg viewBox="0 0 300 175" className="w-full max-w-md" role="img" aria-label={`Estimated haemoglobin ${hb.toFixed(1)} g/dL`}>
      <path d={arc(G_MIN, G_MAX)} stroke="var(--muted)" strokeWidth="22" fill="none" strokeLinecap="round" />
      {segs.map(([a, b, c]) => (
        <path key={a} d={arc(a + 0.05, b - 0.05)} stroke={c} strokeWidth="14" fill="none" opacity="0.9" />
      ))}
      <path d={`M ${lx} ${ly} A ${R + 14} ${R + 14} 0 0 1 ${hx} ${hy}`} stroke="var(--foreground)" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
      {[G_MIN, t.moderate, t.mild, t.normal, G_MAX].map((v) => {
        const [x, y] = pt(v, R - 22);
        return (
          <text key={v} x={x} y={y} fontSize="9" textAnchor="middle" dominantBaseline="middle" fill="var(--muted-foreground)" className="font-mono">
            {v}
          </text>
        );
      })}
      <line x1={nx0} y1={ny0} x2={nx} y2={ny} stroke="var(--foreground)" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx={dx} cy={dy} r="9" fill="var(--background)" stroke="var(--foreground)" strokeWidth="3" />
    </svg>
  );
}

function SiteCard({ capture, title, icon: Icon, hb, showMask }: { capture: Capture; title: string; icon: typeof Eye; hb: number; showMask: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawMask(ref.current, capture.analysis);
  }, [capture]);
  const a = capture.analysis;
  return (
    <div className="rounded-xl border border-border bg-background/40 p-3">
      <div className="relative aspect-square overflow-hidden rounded-lg">
        <img src={capture.dataUrl} alt={`${title} scan`} className="absolute inset-0 size-full object-cover" />
        <canvas ref={ref} width={400} height={400} className={cn("absolute inset-0 size-full transition-opacity duration-500", showMask ? "opacity-100" : "opacity-0")} />
        <span className="absolute left-2 top-2 rounded-md bg-background/80 px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest backdrop-blur">
          {capture.source}
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Icon className="size-4 text-primary" /> {title}
        </span>
        <span className="font-display text-lg font-semibold">
          {hb.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">g/dL</span>
        </span>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono text-[10px] text-muted-foreground">
        <span className="rounded bg-muted/60 px-1.5 py-1">EI {a.erythemaIndex.toFixed(3)}</span>
        <span className="rounded bg-muted/60 px-1.5 py-1">Pallor {a.pallorIndex.toFixed(0)}</span>
        <span className="rounded bg-muted/60 px-1.5 py-1">ROI {(a.quality.coverage * 100).toFixed(0)}%</span>
      </div>
    </div>
  );
}

export interface ResultsProps {
  mode: AppMode;
  intake: Intake;
  fused: FusedEstimate;
  band: Band;
  thresholds: Thresholds;
  risks: MicronutrientRisk[];
  guidance: string[];
  conjunctiva: Capture;
  nail: Capture;
  screenedAt: Date;
  onRestart: () => void;
}

export function Results(p: ResultsProps) {
  const [showMask, setShowMask] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const adv = referralAdvice(p.band, p.intake.pregnant);

  const findLab = () => {
    const q = "CBC blood test pathology lab OR primary health centre near me";
    window.open(`https://www.google.com/maps/search/${encodeURIComponent(q)}`, "_blank", "noopener,noreferrer");
  };
  const download = async () => {
    setPdfBusy(true);
    try {
      await downloadReferralPdf({ ...p });
      toast.success("Referral summary downloaded");
    } catch {
      toast.error("Couldn't create the PDF. Please try again.");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-primary">Step 5 · Results</p>
          <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">
            {p.mode === "asha" && p.intake.patientName ? `${p.intake.patientName} — ` : ""}Screening Results
          </h2>
        </div>
        <Button variant="ghost" onClick={p.onRestart}>
          <RotateCcw /> New screening
        </Button>
      </div>

      <div className="no-print mt-8 grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* Primary gauge */}
        <div className="panel relative overflow-hidden p-6">
          <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/15 blur-3xl" />
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Estimated haemoglobin</p>
          <div className="mt-2 flex flex-col items-center">
            <Gauge hb={p.fused.hb} ci={p.fused.ci} t={p.thresholds} />
            <div className="-mt-24 text-center">
              <p className="font-display text-6xl font-semibold tracking-tight">
                {p.fused.hb.toFixed(1)}
                <span className="ml-1 text-xl font-normal text-muted-foreground">g/dL</span>
              </p>
              <p className="mt-1 font-mono text-sm text-muted-foreground">±{p.fused.ci.toFixed(1)} g/dL · 95% CI</p>
              <span className={cn("mt-4 inline-flex items-center rounded-full border px-4 py-1.5 font-display text-sm font-semibold", BAND_BADGE[p.band])}>
                {BAND_LABEL[p.band]}
              </span>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
            {(["severe", "moderate", "mild", "normal"] as Band[]).map((b) => (
              <div key={b} className={cn("rounded-md border px-1 py-1.5", p.band === b ? BAND_BADGE[b] : "border-border text-muted-foreground")}>
                {b === "normal" ? `≥${p.thresholds.normal}` : b === "mild" ? `${p.thresholds.mild}–${p.thresholds.normal}` : b === "moderate" ? `${p.thresholds.moderate}–${p.thresholds.mild}` : `<${p.thresholds.moderate}`}
                <span className="block uppercase tracking-wider">{b}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-muted-foreground">WHO cutoffs · {p.thresholds.group}</p>
        </div>

        {/* Dual-site */}
        <div className="panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Dual-site signal breakdown</p>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Switch checked={showMask} onCheckedChange={setShowMask} aria-label="Show AI Segmentation Mask" />
              Show AI Segmentation Mask
            </label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <SiteCard capture={p.conjunctiva} title="Conjunctiva" icon={Eye} hb={p.fused.conjunctivaHb} showMask={showMask} />
            <SiteCard capture={p.nail} title="Nail Bed" icon={Hand} hb={p.fused.nailHb} showMask={showMask} />
          </div>
          <div className="mt-4 flex items-center justify-between rounded-xl border border-primary/40 bg-primary/10 px-4 py-3">
            <span className="flex items-center gap-2 text-sm">
              <Sparkles className="size-4 text-primary" /> Fused Confidence
            </span>
            <span className="font-display text-2xl font-semibold text-primary-glow">{p.fused.confidence}%</span>
          </div>
        </div>
      </div>

      <div className="no-print mt-6 grid gap-6 lg:grid-cols-[1fr_1.05fr]">
        {/* Micronutrients */}
        <div className="panel p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Tier 2 · Micronutrient risk flags</p>
          <ul className="mt-5 space-y-5">
            {p.risks.map((r) => (
              <li key={r.key}>
                <div className="flex items-baseline justify-between">
                  <span className="font-display font-semibold">{r.label}</span>
                  <span className={cn("font-mono text-xs uppercase tracking-widest", LEVEL_TEXT[r.level])}>
                    {r.level} · {r.score}
                  </span>
                </div>
                <div className="mt-2 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
                  <div className={cn("h-full rounded-full transition-[width] duration-1000", LEVEL_BAR[r.level])} style={{ width: `${r.score}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">{r.drivers.join(" · ")}</p>
              </li>
            ))}
          </ul>
        </div>

        {/* Next steps */}
        <div className="panel p-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Actionable next steps</p>
          <div className={cn("mt-4 rounded-xl border p-4", BAND_BADGE[p.band])}>
            <p className="font-display font-semibold">{adv.urgency}</p>
            <p className="mt-1 text-sm text-foreground/85">{adv.action}</p>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button variant="hero" size="lg" onClick={findLab}>
              <MapPin /> Find Nearest CBC Lab / PHC
            </Button>
            <Button variant="glass" size="lg" onClick={download} disabled={pdfBusy}>
              {pdfBusy ? <Loader2 className="animate-spin" /> : <Download />} Download Referral Summary
            </Button>
          </div>
          <p className="mt-6 flex items-center gap-2 text-sm font-medium">
            <Apple className="size-4 text-primary" /> Personalised iron &amp; folic-acid guidance
          </p>
          <ul className="mt-3 space-y-2">
            {p.guidance.map((g) => (
              <li key={g} className="flex gap-2.5 text-sm text-muted-foreground">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                {g}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {p.mode === "asha" && <ReferralSlip {...p} />}
    </section>
  );
}

function ReferralSlip(p: ResultsProps) {
  const adv = referralAdvice(p.band, p.intake.pregnant);
  const sx = SYMPTOMS.filter((s) => p.intake.symptoms.includes(s.key)).map((s) => s.label);
  const Field = ({ k, v }: { k: string; v: string }) => (
    <div>
      <p className="text-[10px] uppercase tracking-widest text-paper-muted">{k}</p>
      <p className="font-semibold">{v || "—"}</p>
    </div>
  );
  return (
    <div className="mt-10">
      <div className="no-print mb-3 flex items-center justify-between">
        <h3 className="text-xl font-semibold">Clinical Referral Slip</h3>
        <Button variant="glass" onClick={() => window.print()}>
          <Printer /> Print slip
        </Button>
      </div>
      <article className="print-slip mx-auto max-w-3xl overflow-hidden rounded-xl bg-paper text-paper-foreground shadow-card">
        <header className="flex items-center justify-between bg-background px-6 py-4 text-foreground">
          <div>
            <p className="font-display text-lg font-semibold">
              Hemo<span className="text-primary">Lens</span>
            </p>
            <p className="font-mono text-[10px] uppercase tracking-widest text-primary-glow">Clinical Referral Slip</p>
          </div>
          <p className="text-right font-mono text-[11px] text-muted-foreground">
            {p.screenedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            <br />ID {p.intake.patientId || "—"}
          </p>
        </header>
        <div className="space-y-5 p-6 text-sm">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Field k="Patient" v={p.intake.patientName} />
            <Field k="Age / Sex" v={`${p.intake.age} · ${p.intake.sex === "female" ? "F" : "M"}${p.intake.pregnant ? " · Pregnant" : ""}`} />
            <Field k="Village / Ward" v={p.intake.village} />
            <Field k="Screened by" v={p.intake.workerName} />
          </div>
          <div className="flex flex-wrap items-center gap-6 rounded-lg border border-paper-border p-4">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-paper-muted">Est. Hb</p>
              <p className="font-display text-3xl font-semibold">
                {p.fused.hb.toFixed(1)} <span className="text-sm font-normal">g/dL ±{p.fused.ci.toFixed(1)}</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-paper-muted">WHO band</p>
              <p className={cn("font-display text-lg font-semibold", BAND_TEXT[p.band])}>{BAND_LABEL[p.band]}</p>
            </div>
            <div className="text-xs text-paper-muted">
              Conjunctiva {p.fused.conjunctivaHb.toFixed(1)} · Nail {p.fused.nailHb.toFixed(1)} · Confidence {p.fused.confidence}%
            </div>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-paper-muted">Referral</p>
            <p className="font-semibold">{adv.urgency}</p>
            <p className="text-paper-muted">{adv.action}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-paper-muted">Micronutrient flags</p>
              {p.risks.map((r) => (
                <p key={r.key}>
                  {r.label}: <span className={cn("font-semibold uppercase", LEVEL_TEXT[r.level])}>{r.level}</span>
                </p>
              ))}
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-paper-muted">Signs &amp; symptoms</p>
              <p>{sx.length ? sx.join(", ") : "None reported"}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 pt-6">
            <div className="border-t border-paper-border pt-1 text-[10px] uppercase tracking-widest text-paper-muted">Health worker signature</div>
            <div className="border-t border-paper-border pt-1 text-[10px] uppercase tracking-widest text-paper-muted">Medical officer / facility</div>
          </div>
          <p className="border-t border-paper-border pt-3 text-[11px] text-paper-muted">
            HemoLens is a non-invasive triage and screening tool aligned with WHO guidelines, not a diagnostic replacement for a clinical Complete Blood Count (CBC).
          </p>
        </div>
      </article>
    </div>
  );
}
