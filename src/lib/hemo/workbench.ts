import { fuseInverseVariance } from "./analysis";
import { SCENARIOS } from "./scenarios";
import { DEFAULT_ANSWERS } from "./risk";
import { triageIntervalAdjustment } from "./simulation";
import {
  type MicronutrientRisk,
  type ReferralAdvice,
  type TriageAnswers,
  answersToSymptoms,
  dietaryGuidance,
  isSilentAnemia,
  micronutrientRisks,
  referralAdvice,
} from "./risk";
import { qualityRejection } from "./telemetry";
import type { ScanReading } from "./types";
import { type Band, type Cohort, type Thresholds, classifyCohort, cohortProfile, cohortThresholds } from "./who";

export interface Evaluation {
  rejection: string | null;
  hb: number;
  ci: number;
  confidence: number;
  band: Band;
  thresholds: Thresholds;
  risks: MicronutrientRisk[];
  guidance: string[];
  referral: ReferralAdvice;
  silent: boolean;
  flagged: boolean;
  tests: string[];
  siteIntervals: { conjunctiva: number; nail: number };
  intervalReduction: number;
}

export function evaluate(r: ScanReading, cohort: Cohort, answers: TriageAnswers): Evaluation {
  const rejection = qualityRejection(r.conjunctiva.tele) ?? qualityRejection(r.nail.tele);
  const siteIntervals = {
    conjunctiva: r.conjunctiva.ci ?? r.ci / Math.sqrt(0.6),
    nail: r.nail.ci ?? r.ci / Math.sqrt(0.4),
  };
  const fusion = fuseInverseVariance(r.conjunctiva.hb, r.nail.hb, siteIntervals.conjunctiva, siteIntervals.nail);
  const hb = fusion.hb;
  const reference = r.source === 'demo' && r.scenarioId ? SCENARIOS[r.scenarioId].answers : DEFAULT_ANSWERS;
  const adjustment = triageIntervalAdjustment(answers, reference);
  const profile = cohortProfile(cohort);
  const band = classifyCohort(hb, cohort);
  const symptoms = answersToSymptoms(answers);
  const pallor = r.conjunctiva.tele.pallor * 0.6 + r.nail.tele.pallor * 0.4;
  const risks = micronutrientRisks(hb, pallor, profile, symptoms);
  const tests = ["Complete Blood Count (CBC)", "Serum Ferritin"];
  if (risks.some((x) => x.key !== "iron" && x.level !== "low")) tests.push("Vitamin B12 & Folate");
  return {
    rejection,
    hb,
    ci: rejection ? 0 : Math.round(Math.max(0.1, fusion.ci + adjustment) * 10) / 10,
    confidence: r.confidence,
    band,
    thresholds: cohortThresholds(cohort),
    risks,
    guidance: dietaryGuidance(profile, symptoms, band),
    referral: referralAdvice(band, profile.pregnant),
    silent: !rejection && isSilentAnemia(band, answers),
    flagged: !rejection && band !== "normal",
    tests,
    siteIntervals,
    intervalReduction: fusion.reduction,
  };
}
