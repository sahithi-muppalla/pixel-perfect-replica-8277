import type { FusedEstimate } from "./analysis";
import { BAND_LABEL, type Band, whoThresholds } from "./who";
import { type MicronutrientRisk, SYMPTOMS, referralAdvice } from "./risk";
import type { AppMode, Capture, Intake } from "./types";

export interface ReferralInput {
  mode: AppMode;
  intake: Intake;
  fused: FusedEstimate;
  band: Band;
  risks: MicronutrientRisk[];
  conjunctiva: Capture;
  nail: Capture;
  guidance: string[];
  screenedAt: Date;
}

const BAND_RGB: Record<Band, [number, number, number]> = {
  normal: [16, 185, 129],
  mild: [245, 158, 11],
  moderate: [249, 115, 22],
  severe: [239, 68, 68],
};

export async function downloadReferralPdf(r: ReferralInput) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 16;
  let y = 0;

  // Header band
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, W, 34, "F");
  doc.setFillColor(20, 184, 166);
  doc.rect(0, 34, W, 1.4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("HemoLens", M, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(94, 234, 212);
  doc.text(r.mode === "asha" ? "CLINICAL REFERRAL SLIP" : "SCREENING REFERRAL SUMMARY", M, 24);
  doc.setTextColor(200, 210, 225);
  doc.setFontSize(8.5);
  const stamp = r.screenedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  doc.text(`Screened: ${stamp}`, W - M, 16, { align: "right" });
  doc.text("Non-invasive dual-site CV triage", W - M, 24, { align: "right" });

  y = 46;
  const label = (t: string, x: number, yy: number) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(110, 120, 140);
    doc.text(t.toUpperCase(), x, yy);
  };
  const value = (t: string, x: number, yy: number, size = 10.5) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    doc.setTextColor(15, 23, 42);
    doc.text(t, x, yy);
  };

  const t = whoThresholds(r.intake);
  const sexLabel = r.intake.sex === "female" ? "Female" : "Male";
  const preg = r.intake.pregnant && r.intake.sex === "female" ? " · Pregnant" : "";

  // Patient block
  const cols = [M, M + 62, M + 124];
  if (r.mode === "asha") {
    label("Patient name", cols[0]!, y); value(r.intake.patientName || "—", cols[0]!, y + 5.5);
    label("Patient ID", cols[1]!, y); value(r.intake.patientId || "—", cols[1]!, y + 5.5);
    label("Village / Ward", cols[2]!, y); value(r.intake.village || "—", cols[2]!, y + 5.5);
    y += 14;
  }
  label("Age / Sex", cols[0]!, y); value(`${r.intake.age} yrs · ${sexLabel}${preg}`, cols[0]!, y + 5.5);
  label("WHO reference group", cols[1]!, y); value(t.group, cols[1]!, y + 5.5);
  if (r.mode === "asha") { label("Screened by", cols[2]!, y); value(r.intake.workerName || "—", cols[2]!, y + 5.5); }
  y += 16;

  // Result card
  const [br, bg, bb] = BAND_RGB[r.band];
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(M, y, W - 2 * M, 40, 3, 3, "FD");
  doc.setFillColor(br, bg, bb);
  doc.rect(M, y, 2.5, 40, "F");
  label("Estimated haemoglobin", M + 8, y + 9);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(15, 23, 42);
  doc.text(`${r.fused.hb.toFixed(1)}`, M + 8, y + 25);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`g/dL  ±${r.fused.ci.toFixed(1)}`, M + 8 + doc.getTextWidth(r.fused.hb.toFixed(1)) * 2.75 + 2, y + 25);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Fused confidence ${r.fused.confidence}%  ·  Conjunctiva ${r.fused.conjunctivaHb.toFixed(1)}  ·  Nail bed ${r.fused.nailHb.toFixed(1)} g/dL`, M + 8, y + 33);

  doc.setFillColor(br, bg, bb);
  doc.roundedRect(W - M - 62, y + 8, 54, 10, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(BAND_LABEL[r.band].toUpperCase(), W - M - 35, y + 14.6, { align: "center" });
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(`WHO: normal >=${t.normal} · mild ${t.mild}–${(t.normal - 0.1).toFixed(1)} · moderate ${t.moderate}–${(t.mild - 0.1).toFixed(1)}`, W - M - 8, y + 26, { align: "right" });
  y += 48;

  // Referral action
  const adv = referralAdvice(r.band, r.intake.pregnant);
  label("Referral recommendation", M, y);
  value(adv.urgency, M, y + 6, 12);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const actLines = doc.splitTextToSize(adv.action, W - 2 * M);
  doc.text(actLines, M, y + 12);
  y += 14 + actLines.length * 4.6;

  // Images + micronutrients
  const imgSize = 38;
  label("Eyelid conjunctiva", M, y + 2);
  doc.addImage(r.conjunctiva.dataUrl, "JPEG", M, y + 4, imgSize, imgSize);
  label("Nail bed", M + imgSize + 4, y + 2);
  doc.addImage(r.nail.dataUrl, "JPEG", M + imgSize + 4, y + 4, imgSize, imgSize);

  const mx = M + 2 * imgSize + 14;
  label("Tier 2 micronutrient risk flags", mx, y + 2);
  r.risks.forEach((risk, i) => {
    const yy = y + 10 + i * 11;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(risk.label, mx, yy);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`${risk.level.toUpperCase()} · ${risk.score}/100`, W - M, yy, { align: "right" });
    const barW = W - M - mx;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(mx, yy + 2, barW, 2.2, 1, 1, "F");
    const c = risk.level === "high" ? BAND_RGB.severe : risk.level === "moderate" ? BAND_RGB.mild : BAND_RGB.normal;
    doc.setFillColor(c[0], c[1], c[2]);
    doc.roundedRect(mx, yy + 2, (barW * risk.score) / 100, 2.2, 1, 1, "F");
  });
  y += imgSize + 12;

  // Symptoms
  const sx = SYMPTOMS.filter((s) => r.intake.symptoms.includes(s.key)).map((s) => s.label);
  label("Reported signs & symptoms", M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(sx.length ? sx.join(", ") : "None reported", M, y + 5.5);
  y += 13;

  // Guidance
  label("Dietary & supplement guidance", M, y);
  y += 5;
  doc.setFontSize(9);
  r.guidance.forEach((g) => {
    const lines = doc.splitTextToSize(`•  ${g}`, W - 2 * M);
    doc.text(lines, M, y);
    y += lines.length * 4.3 + 1;
  });

  // Signature lines (ASHA)
  if (r.mode === "asha") {
    y = Math.max(y + 8, 252);
    doc.setDrawColor(148, 163, 184);
    doc.line(M, y, M + 70, y);
    doc.line(W - M - 70, y, W - M, y);
    label("Health worker signature", M, y + 4);
    label("Receiving facility / Medical officer", W - M - 70, y + 4);
  }

  // Disclaimer
  doc.setFillColor(241, 245, 249);
  doc.rect(0, 274, W, 23, "F");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    doc.splitTextToSize(
      "HemoLens is a non-invasive triage and screening tool aligned with WHO guidelines, not a diagnostic replacement for a clinical Complete Blood Count (CBC). Confirm all results with a laboratory CBC before treatment decisions.",
      W - 2 * M,
    ),
    M,
    282,
  );

  const who = (r.intake.patientId || r.intake.patientName || "screening").replace(/[^a-z0-9-]+/gi, "_");
  doc.save(`HemoLens_Referral_${who}.pdf`);
}
