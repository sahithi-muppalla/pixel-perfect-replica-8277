import eyeHealthy from "@/assets/sample-eye_healthy.jpg.asset.json";
import eyePale from "@/assets/sample-eye_pale.jpg.asset.json";
import nailHealthy from "@/assets/sample-nail_healthy.jpg.asset.json";
import nailPale from "@/assets/sample-nail_pale.jpg.asset.json";
import type { Intake } from "./types";

export type SampleId = "A" | "B";

export interface SamplePreset {
  id: SampleId;
  label: string;
  short: string;
  conjunctiva: string;
  nail: string;
  intake: Intake;
}

export const SAMPLES: Record<SampleId, SamplePreset> = {
  A: {
    id: "A",
    label: "Sample A: Healthy Adult (Hb ~13.6 g/dL)",
    short: "Healthy Adult",
    conjunctiva: eyeHealthy.url,
    nail: nailHealthy.url,
    intake: {
      age: 34,
      sex: "male",
      pregnant: false,
      symptoms: [],
      patientName: "Ravi Kumar",
      patientId: "HL-A-0413",
      village: "Ward 7, Guntur",
      workerName: "Lakshmi Devi (ASHA)",
    },
  },
  B: {
    id: "B",
    label: "Sample B: Pregnant Woman w/ Anemia Risk (Hb ~9.8 g/dL)",
    short: "Pregnant, Anemia Risk",
    conjunctiva: eyePale.url,
    nail: nailPale.url,
    intake: {
      age: 24,
      sex: "female",
      pregnant: true,
      symptoms: ["fatigue", "lowIronDiet", "dizziness"],
      patientName: "Sunita Devi",
      patientId: "HL-B-0927",
      village: "Kondapalli, Krishna Dist.",
      workerName: "Lakshmi Devi (ASHA)",
    },
  },
};
