import type { SiteAnalysis, Site } from "./analysis";
import type { Sex } from "./who";
import type { SymptomKey } from "./risk";

export type AppMode = "self" | "asha";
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
  age: 28,
  sex: "female",
  pregnant: false,
  symptoms: [],
  patientName: "",
  patientId: "",
  village: "",
  workerName: "",
});
