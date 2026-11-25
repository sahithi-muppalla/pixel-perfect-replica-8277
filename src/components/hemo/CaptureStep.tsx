import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, FlaskConical, ImageUp, Loader2, RotateCcw, SwitchCamera, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { QualityGate as Q, Site } from "@/lib/hemo/analysis";
import { analyzeSource, analyzeUrl, readFileAsDataUrl } from "@/lib/hemo/image";
import { SAMPLES, type SampleId } from "@/lib/hemo/samples";
import type { Capture, CaptureSource } from "@/lib/hemo/types";
import { QualityGate } from "./QualityGate";
import { Reticle } from "./Reticle";

const COPY: Record<Site, { step: string; title: string; body: string; tips: string[] }> = {
  conjunctiva: {
    step: "Step 2",
    title: "Lower Eyelid Conjunctiva",
    body: "Gently pull the lower eyelid down and look up. The inner pink lining is the most reliable visible marker of blood haemoglobin.",
    tips: ["Face a window or diffuse light", "Avoid flash — it causes glare", "Fill the crescent with inner eyelid"],
  },
  nail: {
    step: "Step 3",
    title: "Fingernail Beds",
    body: "Place four fingertips flat, nails facing the camera, against a plain background. Nail-bed colour adds an independent second signal.",
    tips: ["No nail polish or henna", "Relax fingers — don't press", "Keep nails inside the guides"],
  },
};

export function CaptureStep({
  site,
  capture,
  onCapture,
  onBack,
  onNext,
}: {
  site: Site;
  capture: Capture | undefined;
  onCapture: (c: Capture | undefined) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const copy = COPY[site];
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camOn, setCamOn] = useState(false);
  const [camStarting, setCamStarting] = useState(false);
  const [live, setLive] = useState<Q | null>(null);
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<"environment" | "user">("environment");

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
    setLive(null);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  // Live quality gate while the camera runs.
  useEffect(() => {
    if (!camOn) return;
    const id = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || v.readyState < 2 || !v.videoWidth) return;
      setLive(analyzeSource(v, v.videoWidth, v.videoHeight, site, false).analysis.quality);
    }, 450);
    return () => window.clearInterval(id);
  }, [camOn, site]);

  const startCamera = async (mode: "environment" | "user" = facing) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Camera not available in this browser — upload a photo instead.");
      return;
    }
    setCamStarting(true);
    try {
      onCapture(undefined);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      setFacing(mode);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setCamOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      toast.error("Camera permission was blocked. You can upload a photo or use a sample scan.");
    } finally {
      setCamStarting(false);
    }
  };

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const { dataUrl, analysis } = analyzeSource(v, v.videoWidth, v.videoHeight, site);
    stopCamera();
    onCapture({ site, dataUrl, analysis, source: "camera" });
  };

  const fromUrl = async (url: string, source: CaptureSource) => {
    setBusy(true);
    try {
      const { dataUrl, analysis } = await analyzeUrl(url, site);
      onCapture({ site, dataUrl, analysis, source });
    } catch {
      toast.error("That image couldn't be read. Try a JPG or PNG photo.");
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    stopCamera();
    await fromUrl(await readFileAsDataUrl(f), "upload");
  };

  const useSample = (id: SampleId) => {
    stopCamera();
    void fromUrl(SAMPLES[id][site], "sample");
  };

  const a = capture?.analysis;
  const quality = a?.quality ?? live;
  const locked = !!quality && quality.lighting && quality.lowGlare && quality.roiLocked;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-primary">{copy.step} · Guided capture</p>
      <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">{copy.title}</h2>
      <p className="mt-2 max-w-2xl text-muted-foreground">{copy.body}</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="panel overflow-hidden p-3">
          <div className="relative mx-auto aspect-square w-full max-w-[38rem] overflow-hidden rounded-xl bg-background">
            {camOn && (
              <video ref={videoRef} playsInline muted className="absolute inset-0 size-full object-cover" />
            )}
            {!camOn && capture && (
              <img src={capture.dataUrl} alt={`${copy.title} capture`} className="absolute inset-0 size-full object-cover" />
            )}
            {!camOn && !capture && (
              <div className="absolute inset-0 grid place-items-center bg-grid">
                <div className="text-center">
                  {busy ? (
                    <Loader2 className="mx-auto size-8 animate-spin text-primary" />
                  ) : (
                    <Camera className="mx-auto size-10 text-muted-foreground" />
                  )}
                  <p className="mt-3 text-sm text-muted-foreground">
                    {busy ? "Reading pixels…" : "Start the camera, upload a photo, or load a sample"}
                  </p>
                </div>
              </div>
            )}
            <Reticle site={site} locked={locked} scanning={camOn || !capture} />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {camOn ? (
              <>
                <Button variant="hero" size="lg" onClick={snap}>
                  <Camera /> Capture frame
                </Button>
                <Button variant="glass" size="lg" onClick={() => void startCamera(facing === "environment" ? "user" : "environment")} disabled={camStarting}>
                  <SwitchCamera /> Flip Camera
                </Button>
                <Button variant="ghost" size="lg" onClick={stopCamera}>Cancel</Button>
              </>
            ) : (
              <>
                <Button variant={capture ? "glass" : "hero"} size="lg" onClick={() => void startCamera()} disabled={camStarting}>
                  {camStarting ? <Loader2 className="animate-spin" /> : capture ? <RotateCcw /> : <Video />}
                  {capture ? "Retake with camera" : "Use camera"}
                </Button>
                <Button variant="glass" size="lg" onClick={() => fileRef.current?.click()}>
                  <ImageUp /> Upload photo
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  aria-label="Upload photo"
                  onChange={(e) => {
                    void onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <QualityGate quality={quality} live={camOn} />

          {a && (
            <div className="panel p-4">
              <p className="mb-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Pixel readout · ROI
              </p>
              <div className="flex items-center gap-3">
                <span
                  className="size-12 shrink-0 rounded-lg border border-border"
                  style={{ backgroundColor: `rgb(${a.meanR.toFixed(0)} ${a.meanG.toFixed(0)} ${a.meanB.toFixed(0)})` }}
                  aria-label="Mean tissue colour"
                />
                <div className="grid flex-1 grid-cols-3 gap-2 font-mono text-xs">
                  {[
                    ["R", a.meanR],
                    ["G", a.meanG],
                    ["B", a.meanB],
                  ].map(([k, v]) => (
                    <div key={k as string} className="rounded-md bg-muted px-2 py-1.5">
                      <span className="text-muted-foreground">{k}</span> {(v as number).toFixed(0)}
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="rounded-md bg-muted px-2 py-1.5">
                  <span className="text-muted-foreground">Erythema</span> {a.erythemaIndex.toFixed(3)}
                </div>
                <div className="rounded-md bg-muted px-2 py-1.5">
                  <span className="text-muted-foreground">Pallor</span> {a.pallorIndex.toFixed(0)}/100
                </div>
              </div>
            </div>
          )}

          <div className="panel p-4">
            <p className="mb-3 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              <FlaskConical className="size-3.5 text-primary" /> Judge sample scans
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(SAMPLES) as SampleId[]).map((id) => (
                <button
                  key={id}
                  onClick={() => useSample(id)}
                  className="group overflow-hidden rounded-lg border border-border text-left transition-colors hover:border-primary"
                >
                  <img src={SAMPLES[id][site]} alt="" className="aspect-[4/3] w-full object-cover" />
                  <span className="block px-2 py-1.5 text-xs">
                    <span className="font-semibold text-primary">Sample {id}</span>
                    <span className="block text-muted-foreground">{SAMPLES[id].short}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <ul className="space-y-1.5 px-1 text-sm text-muted-foreground">
            {copy.tips.map((t) => (
              <li key={t} className="flex gap-2">
                <span className="text-primary">›</span> {t}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <div className="mt-8 flex justify-between">
        <Button variant="ghost" onClick={() => { stopCamera(); onBack(); }}>
          <ArrowLeft /> Back
        </Button>
        <Button variant="hero" size="lg" onClick={onNext} disabled={!capture}>
          {site === "conjunctiva" ? "Continue to Nail Scan" : "Run AI Analysis"} <ArrowRight />
        </Button>
      </div>
    </section>
  );
}
