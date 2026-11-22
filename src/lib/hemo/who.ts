/** WHO haemoglobin cutoffs (g/dL) for anaemia severity, by population group. */
export type Sex = "female" | "male";
export type Band = "normal" | "mild" | "moderate" | "severe";

export interface Profile {
  age: number;
  sex: Sex;
  pregnant: boolean;
}

export interface Thresholds {
  group: string;
  /** Hb at or above this is Normal. */
  normal: number;
  /** Hb at or above this (and below normal) is Mild. */
  mild: number;
  /** Hb at or above this (and below mild) is Moderate; below is Severe. */
  moderate: number;
}

export function canBePregnant(p: Pick<Profile, "age" | "sex">) {
  return p.sex === "female" && p.age >= 10 && p.age <= 55;
}

export function whoThresholds(p: Profile): Thresholds {
  if (p.pregnant && canBePregnant(p)) {
    return { group: "Pregnant women", normal: 11, mild: 10, moderate: 7 };
  }
  if (p.age < 5) return { group: "Children 6–59 months", normal: 11, mild: 10, moderate: 7 };
  if (p.age < 12) return { group: "Children 5–11 years", normal: 11.5, mild: 11, moderate: 8 };
  if (p.age < 15) return { group: "Children 12–14 years", normal: 12, mild: 11, moderate: 8 };
  if (p.sex === "female") return { group: "Non-pregnant women (15+ yrs)", normal: 12, mild: 11, moderate: 8 };
  return { group: "Men (15+ yrs)", normal: 13, mild: 11, moderate: 8 };
}

export function classifyHb(hb: number, p: Profile): Band {
  const t = whoThresholds(p);
  if (hb >= t.normal) return "normal";
  if (hb >= t.mild) return "mild";
  if (hb >= t.moderate) return "moderate";
  return "severe";
}

export const BAND_LABEL: Record<Band, string> = {
  normal: "Normal",
  mild: "Mild Anaemia",
  moderate: "Moderate Anaemia",
  severe: "Severe Anaemia",
};
