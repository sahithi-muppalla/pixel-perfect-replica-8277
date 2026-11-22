import { Check, Loader2, X } from "lucide-react";
import type { QualityGate as Q } from "@/lib/hemo/analysis";
import { cn } from "@/lib/utils";

export function QualityGate({ quality, live = false }: { quality: Q | null; live?: boolean }) {
  const items = [
    { label: "Lighting Balanced", ok: quality?.lighting, detail: quality ? `luma ${quality.meanLuma.toFixed(0)}` : "" },
    { label: "Low Glare", ok: quality?.lowGlare, detail: quality ? `${(quality.glareRatio * 100).toFixed(1)}% specular` : "" },
    { label: "Region of Interest Locked", ok: quality?.roiLocked, detail: quality ? `${(quality.coverage * 100).toFixed(0)}% tissue` : "" },
  ];
  const allOk = quality && items.every((i) => i.ok);
  return (
    <div className="panel p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
          Automated Quality Gate
        </p>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest",
            !quality && "bg-muted text-muted-foreground",
            quality && allOk && "bg-risk-normal/15 text-risk-normal",
            quality && !allOk && "bg-risk-mild/15 text-risk-mild",
          )}
        >
          {!quality ? (live ? "Scanning" : "Awaiting image") : allOk ? "Passed" : "Adjust"}
        </span>
      </div>
      <ul className="space-y-2.5">
        {items.map((i) => (
          <li key={i.label} className="flex items-center gap-3 text-sm">
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full",
                i.ok === undefined && "bg-muted text-muted-foreground",
                i.ok === true && "bg-risk-normal/20 text-risk-normal",
                i.ok === false && "bg-risk-mild/20 text-risk-mild",
              )}
            >
              {i.ok === undefined ? (
                live ? <Loader2 className="size-3.5 animate-spin" /> : <span className="size-1.5 rounded-full bg-current" />
              ) : i.ok ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : (
                <X className="size-3.5" strokeWidth={3} />
              )}
            </span>
            <span className="flex-1">{i.label}</span>
            <span className="font-mono text-xs text-muted-foreground">{i.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
