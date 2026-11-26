import type { SiteAnalysis } from "./analysis";
import type { ScenarioId } from "./scenarios";
import type { SiteTelemetry } from "./telemetry";
import type { Band, Cohort } from "./who";

export type AppMode = "self" | "asha";
export type InputSource = "demo" | "live";

export interface SiteReading {
  img: string;
  hb: number;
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
