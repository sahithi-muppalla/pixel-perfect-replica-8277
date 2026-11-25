import { ChevronDown, FlaskConical, Play, ShieldCheck, Smartphone, Syringe, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SAMPLES, type SampleId } from "@/lib/hemo/samples";
import { Reticle } from "./Reticle";

export function Hero({
  onStart,
  onSample,
  loadingSample,
}: {
  onStart: () => void;
  onSample: (id: SampleId) => void;
  loadingSample: SampleId | null;
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-hero" />
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 px-3 py-1 font-mono text-xs uppercase tracking-widest text-pill-foreground bg-pill">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" />
            WHO-calibrated · Dual-site CV
          </span>
          <h1 className="mt-6 text-balance break-words text-[2.5rem] sm:text-6xl lg:text-6xl xl:text-7xl font-semibold leading-[1.05] sm:text-6xl lg:text-7xl">
            Every Smartphone Becomes a <span className="text-gradient-primary">Screening Lab.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
            Zero hardware. Zero needles. Dual-site computer vision screening for hemoglobin &amp;
            micronutrient risk.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Button variant="hero" size="xl" onClick={onStart}>
              <Play className="fill-current" /> Start Live Screening
            </Button>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="glass" size="xl" className="h-auto min-h-12 whitespace-normal border-primary/50 py-2.5 text-left">
                  <FlaskConical className="text-primary" />
                  {loadingSample ? "Loading sample scans…" : "Judge Quick-Demo (Load Sample Scans)"}
                  <ChevronDown className="opacity-60" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="start" sideOffset={8} avoidCollisions={false} className="z-[60] w-[min(22rem,calc(100vw-2rem))] border-border bg-card p-1.5 shadow-card">
                <DropdownMenuLabel className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  Preloaded eyelid + nail scans
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(Object.keys(SAMPLES) as SampleId[]).map((id) => {
                  const s = SAMPLES[id];
                  return (
                    <DropdownMenuItem
                      key={id}
                      onSelect={() => onSample(id)}
                      className="flex cursor-pointer items-center gap-3 rounded-lg p-2"
                    >
                      <img src={s.conjunctiva} alt="" className="size-11 rounded-md object-cover" />
                      <span className="text-sm leading-snug">{s.label}</span>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <dl className="mt-12 grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { icon: Smartphone, k: "0", v: "extra hardware" },
              { icon: Syringe, k: "0", v: "needles" },
              { icon: Timer, k: "<60s", v: "per screening" },
              { icon: ShieldCheck, k: "On-device", v: "image analysis" },
            ].map((s) => (
              <div key={s.v} className="border-l border-border pl-3">
                <s.icon className="mb-2 size-4 text-primary" />
                <dt className="font-display text-xl font-semibold">{s.k}</dt>
                <dd className="text-xs text-muted-foreground">{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroDevice />
      </div>
    </section>
  );
}

function HeroDevice() {
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <div className="absolute -inset-10 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative rounded-[2.5rem] border border-border bg-device p-3 shadow-card ring-1 ring-card">
        <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] bg-background">
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 pt-4 font-mono text-[10px] uppercase tracking-widest text-primary">
            <span>● Live · Conjunctiva</span>
            <span>ROI 98%</span>
          </div>
          <div className="absolute inset-x-0 top-[18%] aspect-square">
            <img
              src={SAMPLES.A.conjunctiva}
              alt="Lower eyelid being scanned"
              className="size-full object-cover"
            />
            <Reticle site="conjunctiva" locked />
          </div>
          <div className="absolute inset-x-4 bottom-4 space-y-2 rounded-2xl border border-border bg-card/95 p-3 backdrop-blur">
            {["Lighting Balanced", "Low Glare", "Region of Interest Locked"].map((l) => (
              <div key={l} className="flex items-center gap-2 text-xs">
                <span className="grid size-4 place-items-center rounded-full bg-pill text-[10px] text-primary">✓</span>
                {l}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="absolute -right-4 top-1/3 hidden rounded-xl border border-border bg-popover px-3 py-2 shadow-card sm:block">
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Est. Hb</p>
        <p className="font-display text-2xl font-semibold">
          13.6 <span className="text-xs font-normal text-muted-foreground">g/dL</span>
        </p>
      </div>
    </div>
  );
}
