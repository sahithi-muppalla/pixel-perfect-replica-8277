import { ScanEye, Stethoscope, UserRound } from "lucide-react";
import type { AppMode } from "@/lib/hemo/types";
import { cn } from "@/lib/utils";
import { InstallButton } from "./InstallButton";

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="relative grid size-8 sm:size-9 place-items-center rounded-xl bg-gradient-primary shadow-glow">
        <ScanEye className="size-5 text-primary-foreground" strokeWidth={2.2} />
      </span>
      <span className="font-display text-base font-semibold sm:text-lg tracking-tight">
        Hemo<span className="text-primary">Lens</span>
      </span>
    </span>
  );
}

export function Header({
  mode,
  onModeChange,
  onHome,
}: {
  mode: AppMode;
  onModeChange: (m: AppMode) => void;
  onHome: () => void;
}) {
  const opts: { id: AppMode; label: string; short: string; icon: typeof UserRound }[] = [
    { id: "self", label: "Self-Check Mode", short: "Self-Check", icon: UserRound },
    { id: "asha", label: "ASHA / Frontline Worker Mode", short: "ASHA Worker", icon: Stethoscope },
  ];
  return (
    <header className="no-print sticky top-0 z-40 border-b border-border/70 bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <button onClick={onHome} aria-label="HemoLens home" className="mr-auto shrink-0">
          <Logo />
        </button>
        <div
          role="radiogroup"
          aria-label="Screening mode"
          className="flex items-center rounded-full border border-border bg-surface p-1"
        >
          {opts.map((o) => (
            <button
              key={o.id}
              role="radio"
              aria-checked={mode === o.id}
              onClick={() => onModeChange(o.id)}
              className={cn(
                "flex items-center gap-1.5 whitespace-nowrap rounded-full min-h-11 px-2.5 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-sm",
                mode === o.id
                  ? "bg-primary text-primary-foreground shadow-glow"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <o.icon className="hidden size-4 sm:block" />
              <span className="hidden md:inline">{o.label}</span>
              <span className="md:hidden">{o.short}</span>
            </button>
          ))}
        </div>
        <InstallButton />
      </div>
    </header>
  );
}

const STEPS = ["Triage", "Eyelid", "Nail Bed", "AI Analysis", "Results"];

export function Stepper({ current }: { current: number }) {
  return (
    <ol className="no-print mx-auto flex max-w-3xl items-center gap-2 px-4 pt-8 sm:px-6">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs transition-colors",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary shadow-glow",
                !done && !active && "border-border text-muted-foreground",
              )}
            >
              {n}
            </span>
            <span
              className={cn(
                "hidden text-xs font-medium sm:inline",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s}
            </span>
            {n < STEPS.length && (
              <span className={cn("h-px flex-1", done ? "bg-primary" : "bg-border")} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
