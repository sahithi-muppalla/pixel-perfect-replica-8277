import { useEffect, useRef, useState } from "react";
import { Check, Cpu, Layers, SunMedium } from "lucide-react";
import { drawMask } from "@/lib/hemo/image";
import type { Capture } from "@/lib/hemo/types";
import { cn } from "@/lib/utils";

const STAGES = [
  { icon: Layers, title: "U-Net Tissue Segmentation", sub: "Isolating conjunctiva & nail-bed pixels" },
  { icon: SunMedium, title: "Ambient White-Balance Normalization", sub: "White-patch reference on sclera / background" },
  { icon: Cpu, title: "Dual-Site CNN Fusion (Eyelid + Nail)", sub: "Weighted regression → haemoglobin estimate" },
];
const STAGE_MS = 1000;

function MaskedThumb({ capture, show }: { capture: Capture; show: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawMask(ref.current, capture.analysis);
  }, [capture]);
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-border">
      <img src={capture.dataUrl} alt="" className="absolute inset-0 size-full object-cover" />
      <canvas
        ref={ref}
        width={400}
        height={400}
        className={cn("absolute inset-0 size-full transition-opacity duration-700", show ? "opacity-100" : "opacity-0")}
      />
      <div className="absolute inset-x-0 top-0 h-[12%] animate-scan bg-gradient-to-b from-transparent via-primary/30 to-transparent" />
    </div>
  );
}

export function Processing({
  conjunctiva,
  nail,
  onDone,
}: {
  conjunctiva: Capture;
  nail: Capture;
  onDone: () => void;
}) {
  const [elapsed, setElapsed] = useState(0);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = () => {
      const e = performance.now() - start;
      setElapsed(e);
      if (e < STAGE_MS * STAGES.length + 350) raf = requestAnimationFrame(tick);
      else doneRef.current();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const stage = Math.min(STAGES.length, Math.floor(elapsed / STAGE_MS));
  const pct = Math.min(100, (elapsed / (STAGE_MS * STAGES.length)) * 100);
  const c = conjunctiva.analysis, n = nail.analysis;
  const logs = [
    `seg.conjunctiva  ${c.mask.reduce((s, v) => s + v, 0)} px tissue  · coverage ${(c.quality.coverage * 100).toFixed(0)}%`,
    `seg.nail_bed     ${n.mask.reduce((s, v) => s + v, 0)} px tissue  · coverage ${(n.quality.coverage * 100).toFixed(0)}%`,
    `wb.gains  eyelid R${c.wbGains[0].toFixed(3)} G${c.wbGains[1].toFixed(3)} B${c.wbGains[2].toFixed(3)}`,
    `wb.gains  nail   R${n.wbGains[0].toFixed(3)} G${n.wbGains[1].toFixed(3)} B${n.wbGains[2].toFixed(3)}`,
    `rgb.mean  eyelid (${c.meanR.toFixed(0)}, ${c.meanG.toFixed(0)}, ${c.meanB.toFixed(0)})  EI ${c.erythemaIndex.toFixed(3)}`,
    `rgb.mean  nail   (${n.meanR.toFixed(0)}, ${n.meanG.toFixed(0)}, ${n.meanB.toFixed(0)})  EI ${n.erythemaIndex.toFixed(3)}`,
    `fusion    w=[0.60, 0.40]  Hb_c=${c.hb.toFixed(2)}  Hb_n=${n.hb.toFixed(2)}`,
  ];
  const visibleLogs = logs.slice(0, Math.min(logs.length, Math.floor(elapsed / 420) + 1));

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">Step 4 · Under the hood</p>
      <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Analysing your scans</h2>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="panel p-4">
          <div className="grid grid-cols-2 gap-3">
            <MaskedThumb capture={conjunctiva} show={stage >= 1 || elapsed > 500} />
            <MaskedThumb capture={nail} show={stage >= 1 || elapsed > 700} />
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-gradient-primary transition-[width] duration-100" style={{ width: `${pct}%` }} />
          </div>
          <pre className="mt-4 h-44 overflow-hidden rounded-lg bg-background/70 p-3 font-mono text-[11px] leading-relaxed text-primary-glow">
            {visibleLogs.map((l) => `› ${l}`).join("\n")}
            <span className="animate-pulse">▌</span>
          </pre>
        </div>

        <ol className="space-y-3">
          {STAGES.map((s, i) => {
            const done = stage > i;
            const active = stage === i;
            return (
              <li
                key={s.title}
                className={cn(
                  "panel flex items-center gap-4 p-5 transition-all duration-500",
                  active && "border-primary shadow-glow",
                  !done && !active && "opacity-45",
                )}
              >
                <span
                  className={cn(
                    "grid size-12 shrink-0 place-items-center rounded-xl border",
                    done ? "border-risk-normal/50 bg-risk-normal/15 text-risk-normal" : "border-primary/40 bg-primary/10 text-primary",
                  )}
                >
                  {done ? <Check className="size-5" strokeWidth={3} /> : <s.icon className={cn("size-5", active && "animate-pulse")} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] text-muted-foreground">0{i + 1}</p>
                  <p className="font-display font-semibold">{s.title}</p>
                  <p className="text-sm text-muted-foreground">{s.sub}</p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {done ? "done" : active ? `${Math.round(((elapsed % STAGE_MS) / STAGE_MS) * 100)}%` : "queued"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
