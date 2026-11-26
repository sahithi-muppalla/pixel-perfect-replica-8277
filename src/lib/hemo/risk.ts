import { type Band, type Profile, whoThresholds } from "./who";

export type SymptomKey = "fatigue" | "lowIronDiet" | "koilonychia" | "dizziness";

export const SYMPTOMS: { key: SymptomKey; label: string; hint: string }[] = [
  { key: "fatigue", label: "Chronic Fatigue", hint: "Tired most days, low stamina" },
  { key: "lowIronDiet", label: "Vegetarian / Low-Iron Diet", hint: "Little meat, fish or eggs" },
  { key: "koilonychia", label: "Koilonychia / Spoon Nails", hint: "Thin, scooped-out nails" },
  { key: "dizziness", label: "Dizziness", hint: "Light-headed on standing" },
];

export type RiskLevel = "low" | "moderate" | "high";

export interface MicronutrientRisk {
  key: "iron" | "b12" | "folate";
  label: string;
  score: number;
  level: RiskLevel;
  drivers: string[];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const level = (s: number): RiskLevel => (s >= 67 ? "high" : s >= 34 ? "moderate" : "low");

export function micronutrientRisks(
  hb: number,
  pallor: number,
  profile: Profile,
  symptoms: SymptomKey[],
): MicronutrientRisk[] {
  const has = (k: SymptomKey) => symptoms.includes(k);
  const t = whoThresholds(profile);
  const deficit = Math.max(0, t.normal - hb);
  const anaemia = Math.min(50, deficit * 18);
  const pregnant = profile.pregnant && profile.sex === "female";

  const iron: string[] = [];
  let si = 4 + anaemia + pallor * 0.1;
  if (deficit > 0) iron.push(`Hb ${deficit.toFixed(1)} g/dL below WHO cutoff`);
  if (has("koilonychia")) { si += 25; iron.push("Spoon nails (classic iron sign)"); }
  if (has("lowIronDiet")) { si += 15; iron.push("Low haem-iron diet"); }
  if (has("fatigue")) { si += 10; iron.push("Chronic fatigue"); }
  if (pregnant) { si += 10; iron.push("Pregnancy raises iron demand"); }
  else if (profile.sex === "female" && profile.age >= 12 && profile.age <= 49) { si += 5; iron.push("Menstrual iron loss"); }

  const b12: string[] = [];
  let sb = 3 + anaemia * 0.5;
  if (has("lowIronDiet")) { sb += 35; b12.push("Vegetarian diet (B12 mainly from animal foods)"); }
  if (has("dizziness")) { sb += 15; b12.push("Dizziness / neuro symptoms"); }
  if (has("fatigue")) { sb += 10; b12.push("Chronic fatigue"); }
  if (profile.age >= 60) { sb += 10; b12.push("Reduced absorption after 60"); }
  if (deficit > 0) b12.push("Pallor-linked anaemia signal");

  const fol: string[] = [];
  let sf = 3 + anaemia * 0.6;
  if (pregnant) { sf += 30; fol.push("Pregnancy (neural-tube protection)"); }
  if (has("lowIronDiet")) { sf += 10; fol.push("Restricted diet"); }
  if (has("fatigue")) { sf += 8; fol.push("Chronic fatigue"); }
  if (has("dizziness")) { sf += 5; fol.push("Dizziness"); }
  if (deficit > 0) fol.push("Pallor-linked anaemia signal");

  const mk = (key: MicronutrientRisk["key"], label: string, s: number, d: string[]): MicronutrientRisk => {
    const score = Math.round(clamp(s, 3, 97));
    return { key, label, score, level: level(score), drivers: d.length ? d : ["No major risk factors reported"] };
  };
  return [
    mk("iron", "Iron Deficiency", si, iron),
    mk("b12", "Vitamin B12", sb, b12),
    mk("folate", "Folate (B9)", sf, fol),
  ];
}

export interface ReferralAdvice {
  urgency: string;
  action: string;
}

export function referralAdvice(band: Band, pregnant: boolean): ReferralAdvice {
  switch (band) {
    case "severe":
      return {
        urgency: "URGENT — same day",
        action: "Refer immediately to the PHC / First Referral Unit for confirmatory CBC and clinical management.",
      };
    case "moderate":
      return {
        urgency: "Priority — within 48–72 hours",
        action: pregnant
          ? "Refer to ANC clinic / PHC for CBC; therapeutic IFA as per Anemia Mukt Bharat protocol."
          : "Refer to PHC or pathology lab for CBC and iron studies; start therapeutic IFA on clinician advice.",
      };
    case "mild":
      return {
        urgency: "Routine — within 2 weeks",
        action: "Confirm with a CBC. Begin prophylactic IFA and iron-rich diet; re-screen in 4–6 weeks.",
      };
    default:
      return {
        urgency: "No referral needed",
        action: "Maintain diet; re-screen in 3–6 months or sooner if symptoms appear.",
      };
  }
}

export function dietaryGuidance(profile: Profile, symptoms: SymptomKey[], band: Band): string[] {
  const veg = symptoms.includes("lowIronDiet");
  const pregnant = profile.pregnant && profile.sex === "female";
  const tips: string[] = [];
  tips.push(
    veg
      ? "Daily iron sources: rajma, chana, masoor dal, ragi, jaggery, and green leafy vegetables (palak, methi, amaranth)."
      : "Include haem iron 3–4×/week: eggs, fish, chicken or lean meat — absorbed 2–3× better than plant iron.",
  );
  tips.push("Pair iron-rich meals with vitamin C — amla, lemon, guava or oranges — to boost absorption.");
  tips.push("Keep tea, coffee and calcium supplements at least 1 hour away from iron-rich meals and IFA tablets.");
  if (pregnant) tips.push("Take 1 IFA tablet (60 mg iron + 400 µg folic acid) daily through pregnancy, as advised at ANC.");
  else if (band !== "normal") tips.push("Ask your clinician about weekly or daily IFA supplementation after CBC confirmation.");
  if (veg) tips.push("B12 is scarce in plant foods: add milk, curd, paneer, or fortified foods; ask about a B12 supplement.");
  tips.push("Folate: sprouts, peanuts, beetroot and dark leafy greens; avoid over-boiling vegetables.");
  return tips;
}

/** 3-question symptom / diet / nail check. "none" is the default routine-wellness answer. */
export interface TriageAnswers {
  feeling: "none" | "fatigue" | "dizziness";
  diet: "mixed" | "veg";
  nails: "normal" | "spoon";
}

export const DEFAULT_ANSWERS: TriageAnswers = { feeling: "none", diet: "mixed", nails: "normal" };

export function answersToSymptoms(a: TriageAnswers): SymptomKey[] {
  const s: SymptomKey[] = [];
  if (a.feeling !== "none") s.push(a.feeling);
  if (a.diet === "veg") s.push("lowIronDiet");
  if (a.nails === "spoon") s.push("koilonychia");
  return s;
}

/** Anaemia is often silent: a flagged scan with no reported symptoms still warrants a routine CBC. */
export function isSilentAnemia(band: Band, a: TriageAnswers): boolean {
  return band !== "normal" && a.feeling === "none";
}
