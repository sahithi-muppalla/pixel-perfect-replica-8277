import eyeHealthy from "@/assets/sample-eye_healthy.jpg.asset.json";
import eyePale from "@/assets/sample-eye_pale.jpg.asset.json";
import nailHealthy from "@/assets/sample-nail_healthy.jpg.asset.json";
import nailPale from "@/assets/sample-nail_pale.jpg.asset.json";
import type { TriageAnswers } from "./risk";
import type { SiteTelemetry } from "./telemetry";
import type { Cohort } from "./who";

export type ScenarioId = "A" | "B" | "C" | "D";

export interface ScenarioSite {
  img: string;
  hb: number;
  tele: SiteTelemetry;
}

export interface Scenario {
  id: ScenarioId;
  title: string;
  tagline: string;
  cohort: Cohort;
  answers: TriageAnswers;
  conjunctiva: ScenarioSite;
  nail: ScenarioSite;
  ci: number;
  confidence: number;
  /** Simulated capture artefact (Scenario D). */
  artefact?: "glare";
}

const tele = (p: Partial<SiteTelemetry> & Pick<SiteTelemetry, "aStar" | "erythema" | "pallor">): SiteTelemetry => ({
  exposure: 96,
  glare: 2,
  focus: "Sharp",
  wbCompensated: true,
  gains: [0.97, 1.0, 1.04],
  raw: [196, 128, 118],
  balanced: [190, 128, 123],
  coverage: 78,
  ...p,
});

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  A: {
    id: "A",
    title: "General Healthy Baseline",
    tagline: "13.6 ± 0.6 g/dL · Normal · No symptoms",
    cohort: "general",
    answers: { feeling: "none", diet: "mixed", nails: "normal" },
    conjunctiva: { img: eyeHealthy.url, hb: 13.7, tele: tele({ aStar: 31.4, erythema: 0.392, pallor: 8, raw: [204, 112, 110], balanced: [198, 112, 114] }) },
    nail: { img: nailHealthy.url, hb: 13.45, tele: tele({ aStar: 18.2, erythema: 0.081, pallor: 22, raw: [222, 170, 160], balanced: [216, 170, 166], coverage: 64 }) },
    ci: 0.6,
    confidence: 94,
  },
  B: {
    id: "B",
    title: "Pregnant ANC — Mild Anaemia",
    tagline: "10.4 ± 0.7 g/dL · WHO flagged · Iron/Folate",
    cohort: "pregnant",
    answers: { feeling: "fatigue", diet: "veg", nails: "normal" },
    conjunctiva: { img: eyePale.url, hb: 10.6, tele: tele({ aStar: 17.9, erythema: 0.168, pallor: 66, raw: [214, 160, 150], balanced: [208, 160, 155] }) },
    nail: { img: nailPale.url, hb: 10.2, tele: tele({ aStar: 9.6, erythema: 0.044, pallor: 70, raw: [228, 196, 186], balanced: [222, 196, 192], coverage: 61 }) },
    ci: 0.7,
    confidence: 89,
  },
  C: {
    id: "C",
    title: "Paediatric — Moderate + Spoon Nails",
    tagline: "8.9 ± 0.8 g/dL · Urgent referral · Iron & B12",
    cohort: "child",
    answers: { feeling: "fatigue", diet: "veg", nails: "spoon" },
    conjunctiva: { img: eyePale.url, hb: 9.0, tele: tele({ aStar: 13.1, erythema: 0.121, pallor: 79, exposure: 92, raw: [220, 172, 164], balanced: [214, 172, 168] }) },
    nail: { img: nailPale.url, hb: 8.75, tele: tele({ aStar: 6.8, erythema: 0.031, pallor: 84, exposure: 93, raw: [230, 204, 196], balanced: [224, 204, 200], coverage: 58 }) },
    ci: 0.8,
    confidence: 84,
  },
  D: {
    id: "D",
    title: "Quality Gate Rejection",
    tagline: "Flash glare + motion blur → output blocked",
    cohort: "general",
    answers: { feeling: "none", diet: "mixed", nails: "normal" },
    conjunctiva: { img: eyeHealthy.url, hb: 0, tele: tele({ aStar: 4.2, erythema: 0.052, pallor: 0, exposure: 99, glare: 18.4, focus: "Blurred", coverage: 31, raw: [252, 246, 240], balanced: [250, 246, 244] }) },
    nail: { img: nailHealthy.url, hb: 0, tele: tele({ aStar: 3.1, erythema: 0.02, pallor: 0, exposure: 99, glare: 12.7, focus: "Blurred", coverage: 22, raw: [250, 244, 238], balanced: [248, 244, 242] }) },
    ci: 0,
    confidence: 31,
    artefact: "glare",
  },
};
