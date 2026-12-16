import type { SiteAnalysis } from "./analysis";
import type { CVAnalysis } from './cvEngine';
import type { ScenarioId } from "./scenarios";
import type { SiteTelemetry } from "./telemetry";
import type { Band, Cohort } from "./who";

export type AppMode = "self" | "asha";
export type InputSource = "demo" | "live";

export interface SiteReading {
  img: string;
  hb: number;
  /** Independent site interval half-width at the same illustrative confidence level. */
  ci?: number;
  cv?: CVAnalysis;
  roiImg?: string;
  tele: SiteTelemetry;
  /** Pixel analysis (segmentation mask); loaded async for demo images. */
  analysis?: SiteAnalysis;
}

export interface ScanReading {
  source: InputSource;
  scenarioId?: ScenarioId;
  conjunctiva: SiteReading;
  nail: SiteReading;
  ci: number;
  confidence: number;
  artefact?: "glare";
}

export interface LogEntry {
  id: string;
  patientId: string;
  cohort: Cohort;
  hb: number | null;
  band: Band | "rejected";
  at: Date;
}

// Legacy step-flow types (still used by the current screening flow until the workbench UI lands).
import type { Site } from "./analysis";
import type { SymptomKey } from "./risk";
import type { Sex } from "./who";
export type CaptureSource = "camera" | "upload" | "sample";
export interface Capture {
  site: Site;
  dataUrl: string;
  source: CaptureSource;
  analysis: SiteAnalysis;
}
export interface Intake {
  age: number;
  sex: Sex;
  pregnant: boolean;
  symptoms: SymptomKey[];
  patientName: string;
  patientId: string;
  village: string;
  workerName: string;
}
export const emptyIntake = (): Intake => ({
  age: 28, sex: "female", pregnant: false, symptoms: [],
  patientName: "", patientId: "", village: "", workerName: "",
});
