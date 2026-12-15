import type { TriageAnswers } from './risk';

/** Demonstration controls only; these values are not clinically validated. */
export const QUALITY_CHECK_SECONDS = 5;

export function fairnessReference(tone: number) {
  const type = Math.max(1, Math.min(6, Math.round(tone)));
  return { lightness: Math.round(76 - (type - 1) * 42 / 5), aStar: 31.4 };
}

const burden = (a: TriageAnswers) =>
  Number(a.feeling !== 'none') + Number(a.diet === 'veg') + Number(a.nails === 'spoon');

/** Simulated triage uncertainty; never changes the optical Hb estimate. */
export function triageIntervalAdjustment(answers: TriageAnswers, reference: TriageAnswers) {
  return (burden(answers) - burden(reference)) * 0.1;
}