import { createFileRoute } from "@tanstack/react-router";
import { Workbench } from "@/components/hemo/Workbench";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HemoLens — Clinical AI Screening Workbench" },
      {
        name: "description",
        content:
          "Explore on-device dual-site screening, WHO cohort calibration, simulated hemoglobin estimates and clinician referral summaries. Research prototype; confirm with CBC.",
      },
      { property: "og:title", content: "HemoLens — Clinical AI Screening Workbench" },
      {
        property: "og:description",
        content: "An interactive research prototype for on-device anemia triage, dual-site inspection and WHO-calibrated referral summaries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Workbench,
});

