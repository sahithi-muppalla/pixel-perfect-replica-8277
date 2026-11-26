import { fuseSiteHb } from "./analysis";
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
}

export function evaluate(r: ScanReading, cohort: Cohort, answers: TriageAnswers): Evaluation {
  const rejection = qualityRejection(r.conjunctiva.tele) ?? qualityRejection(r.nail.tele);
  const hb = fuseSiteHb(r.conjunctiva.hb, r.nail.hb);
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
    ci: r.ci,
    confidence: r.confidence,
    band,
    thresholds: cohortThresholds(cohort),
    risks,
    guidance: dietaryGuidance(profile, symptoms, band),
    referral: referralAdvice(band, profile.pregnant),
    silent: !rejection && isSilentAnemia(band, answers),
    flagged: !rejection && band !== "normal",
    tests,
  };
}
