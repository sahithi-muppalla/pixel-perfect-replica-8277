import { ArrowLeft, ArrowRight, ClipboardList, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SYMPTOMS, type SymptomKey } from "@/lib/hemo/risk";
import type { AppMode, Intake } from "@/lib/hemo/types";
import { canBePregnant, whoThresholds } from "@/lib/hemo/who";
import { cn } from "@/lib/utils";

function Seg<T extends string | boolean>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-flow-col gap-2">
      {options.map((o) => (
        <Button
          key={String(o.v)}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          variant="chip"
          size="lg"
          data-active={value === o.v}
          onClick={() => onChange(o.v)}
          className="px-4"
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

export function StepTriage({
  mode,
  intake,
  onChange,
  onBack,
  onNext,
}: {
  mode: AppMode;
  intake: Intake;
  onChange: (i: Intake) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const set = <K extends keyof Intake>(k: K, v: Intake[K]) => onChange({ ...intake, [k]: v });
  const pregnancyApplies = canBePregnant(intake);
  const t = whoThresholds({ ...intake, pregnant: pregnancyApplies && intake.pregnant });
  const toggle = (k: SymptomKey) =>
    set("symptoms", intake.symptoms.includes(k) ? intake.symptoms.filter((s) => s !== k) : [...intake.symptoms, k]);
  const ageValid = Number.isFinite(intake.age) && intake.age >= 1 && intake.age <= 110;
  const ashaValid = mode === "self" || intake.patientName.trim().length > 0;

  return (
    <section className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">Step 1</p>
      <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">Clinical Context &amp; Triage</h2>
      <p className="mt-2 text-muted-foreground">
        Age, sex and pregnancy set the WHO haemoglobin cutoffs. Symptoms refine micronutrient risk.
      </p>

      {mode === "asha" && (
        <div className="panel mt-8 border-primary/40 p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-primary-glow">
            <ClipboardList className="size-4" /> Patient Registration · ASHA Mode
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pname">Patient name</Label>
              <Input id="pname" value={intake.patientName} placeholder="e.g. Sunita Devi" onChange={(e) => set("patientName", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pid">Patient ID</Label>
              <div className="flex gap-2">
                <Input id="pid" value={intake.patientId} placeholder="HL-0001" onChange={(e) => set("patientId", e.target.value)} className="font-mono" />
                <Button
                  type="button"
                  variant="glass"
                  size="icon"
                  aria-label="Generate patient ID"
                  onClick={() => set("patientId", `HL-${Date.now().toString(36).toUpperCase().slice(-6)}`)}
                >
                  <RefreshCw />
                </Button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="village">Village / Ward</Label>
              <Input id="village" value={intake.village} placeholder="e.g. Kondapalli" onChange={(e) => set("village", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="worker">Health worker</Label>
              <Input id="worker" value={intake.workerName} placeholder="Your name" onChange={(e) => set("workerName", e.target.value)} />
            </div>
          </div>
        </div>
      )}

      <div className="panel mt-6 space-y-7 p-5 sm:p-6">
        <div className="grid gap-6 sm:grid-cols-[10rem_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="age">Age (years)</Label>
            <Input
              id="age"
              type="number"
              inputMode="numeric"
              min={1}
              max={110}
              value={Number.isFinite(intake.age) ? intake.age : ""}
              onChange={(e) => set("age", e.target.value === "" ? NaN : Number(e.target.value))}
              className="h-10 font-mono text-lg"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Biological sex</Label>
            <Seg
              label="Biological sex"
              value={intake.sex}
              onChange={(v) => onChange({ ...intake, sex: v, pregnant: v === "male" ? false : intake.pregnant })}
              options={[
                { v: "female", label: "Female" },
                { v: "male", label: "Male" },
              ]}
            />
          </div>
        </div>

        {pregnancyApplies && (
          <div className="space-y-1.5">
            <Label>Pregnancy status</Label>
            <Seg
              label="Pregnancy status"
              value={intake.pregnant}
              onChange={(v) => set("pregnant", v)}
              options={[
                { v: false, label: "Not pregnant" },
                { v: true, label: "Pregnant" },
              ]}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label>Symptoms &amp; signs</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SYMPTOMS.map((s) => {
              const on = intake.symptoms.includes(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(s.key)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-all",
                    on ? "border-primary bg-primary/10 shadow-glow" : "border-border bg-surface hover:border-primary/50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border text-[11px] font-bold",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                    )}
                  >
                    {on ? "✓" : ""}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-muted-foreground">{s.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-dashed border-border bg-background/40 px-4 py-3 font-mono text-xs text-muted-foreground">
          <span className="text-primary">WHO group:</span> {t.group}
          <span>Normal ≥ {t.normal} g/dL</span>
          <span>Severe &lt; {t.moderate} g/dL</span>
        </div>
      </div>

      <div className="mt-8 flex justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <Button variant="hero" size="lg" onClick={onNext} disabled={!ageValid || !ashaValid}>
          Continue to Eyelid Scan <ArrowRight />
        </Button>
      </div>
    </section>
  );
}
