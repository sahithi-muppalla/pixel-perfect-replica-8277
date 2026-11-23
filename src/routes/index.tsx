import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { CaptureStep } from "@/components/hemo/CaptureStep";
import { Header, Stepper } from "@/components/hemo/Header";
import { Hero } from "@/components/hemo/Hero";
import { Processing } from "@/components/hemo/Processing";
import { Results } from "@/components/hemo/Results";
import { StepTriage } from "@/components/hemo/StepTriage";
import { fuseEstimates } from "@/lib/hemo/analysis";
import { analyzeUrl } from "@/lib/hemo/image";
import { dietaryGuidance, micronutrientRisks } from "@/lib/hemo/risk";
import { SAMPLES, type SampleId } from "@/lib/hemo/samples";
import { type AppMode, type Capture, emptyIntake, type Intake } from "@/lib/hemo/types";
import { canBePregnant, classifyHb, whoThresholds } from "@/lib/hemo/who";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HemoLens — Needle-free Anemia & Micronutrient Screening" },
      {
        name: "description",
        content:
          "Every smartphone becomes a screening lab. Dual-site eyelid + nail-bed computer vision estimates hemoglobin with WHO-calibrated risk bands.",
      },
      { property: "og:title", content: "HemoLens — Every Smartphone Becomes a Screening Lab" },
      {
        property: "og:description",
        content: "Zero hardware. Zero needles. Dual-site computer vision screening for hemoglobin & micronutrient risk.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Stage = "hero" | "triage" | "conjunctiva" | "nail" | "processing" | "results";
const STEP_NUM: Record<Stage, number> = { hero: 0, triage: 1, conjunctiva: 2, nail: 3, processing: 4, results: 5 };

function Index() {
  const [stage, setStage] = useState<Stage>("hero");
  const [mode, setMode] = useState<AppMode>("self");
  const [intake, setIntake] = useState<Intake>(emptyIntake);
  const [conj, setConj] = useState<Capture | undefined>();
  const [nail, setNail] = useState<Capture | undefined>();
  const [screenedAt, setScreenedAt] = useState<Date | null>(null);
  const [loadingSample, setLoadingSample] = useState<SampleId | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [stage]);

  const profile = useMemo(
    () => ({ age: intake.age, sex: intake.sex, pregnant: canBePregnant(intake) && intake.pregnant }),
    [intake],
  );

  const result = useMemo(() => {
    if (!conj || !nail) return null;
    const fused = fuseEstimates(conj.analysis, nail.analysis);
    const band = classifyHb(fused.hb, profile);
    const pallor = conj.analysis.pallorIndex * 0.6 + nail.analysis.pallorIndex * 0.4;
    return {
      fused,
      band,
      thresholds: whoThresholds(profile),
      risks: micronutrientRisks(fused.hb, pallor, profile, intake.symptoms),
      guidance: dietaryGuidance(profile, intake.symptoms, band),
    };
  }, [conj, nail, profile, intake.symptoms]);

  const loadSample = async (id: SampleId) => {
    const s = SAMPLES[id];
    setLoadingSample(id);
    try {
      const [c, n] = await Promise.all([analyzeUrl(s.conjunctiva, "conjunctiva"), analyzeUrl(s.nail, "nail")]);
      setIntake(s.intake);
      setConj({ site: "conjunctiva", source: "sample", ...c });
      setNail({ site: "nail", source: "sample", ...n });
      setScreenedAt(new Date());
      setStage("processing");
    } catch {
      toast.error("Couldn't load the sample scans. Please try again.");
    } finally {
      setLoadingSample(null);
    }
  };

  const restart = () => {
    setConj(undefined);
    setNail(undefined);
    setIntake(emptyIntake());
    setStage("triage");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Header mode={mode} onModeChange={setMode} onHome={() => setStage("hero")} />
      <main className="flex-1">
        {stage !== "hero" && <Stepper current={STEP_NUM[stage]} />}
        {stage === "hero" && (
          <Hero onStart={() => setStage("triage")} onSample={(id) => void loadSample(id)} loadingSample={loadingSample} />
        )}
        {stage === "triage" && (
          <StepTriage
            mode={mode}
            intake={intake}
            onChange={setIntake}
            onBack={() => setStage("hero")}
            onNext={() => setStage("conjunctiva")}
          />
        )}
        {stage === "conjunctiva" && (
          <CaptureStep
            key="conjunctiva"
            site="conjunctiva"
            capture={conj}
            onCapture={setConj}
            onBack={() => setStage("triage")}
            onNext={() => setStage("nail")}
          />
        )}
        {stage === "nail" && (
          <CaptureStep
            key="nail"
            site="nail"
            capture={nail}
            onCapture={setNail}
            onBack={() => setStage("conjunctiva")}
            onNext={() => {
              setScreenedAt(new Date());
              setStage("processing");
            }}
          />
        )}
        {stage === "processing" && conj && nail && (
          <Processing conjunctiva={conj} nail={nail} onDone={() => setStage("results")} />
        )}
        {stage === "results" && conj && nail && result && screenedAt && (
          <Results
            mode={mode}
            intake={{ ...intake, pregnant: profile.pregnant }}
            conjunctiva={conj}
            nail={nail}
            screenedAt={screenedAt}
            onRestart={restart}
            {...result}
          />
        )}
      </main>
      <footer className="no-print border-t border-border bg-surface/60">
        <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-6 text-sm text-muted-foreground sm:px-6">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-risk-mild" />
          <p>
            <span className="font-medium text-foreground">Medical disclaimer: </span>
            HemoLens is a non-invasive triage and screening tool aligned with WHO guidelines, not a diagnostic
            replacement for a clinical Complete Blood Count (CBC).
          </p>
        </div>
      </footer>
    </div>
  );
}
