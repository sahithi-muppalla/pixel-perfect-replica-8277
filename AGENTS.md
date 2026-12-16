<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## HemoLens architecture

- All screening logic is pure TypeScript in `src/lib/hemo/` (WHO cutoffs, pixel analysis, risk rules); UI in `src/components/hemo/` only renders it. Why: the same functions run in the browser and in vitest.
- Image analysis runs client-side on a 200×200 center-cropped canvas; the analysis ROI constants also drive the on-screen reticle. Why: what the user aligns is exactly what gets measured, and no images leave the device.
- Hb calibration constants in `analysis.ts` are fitted so the bundled judge samples read their labelled values; refit them whenever ROI, masking or sample images change. Why: changing segmentation shifts every index.
- The single `/` route renders a client-side workbench with cohort, scenario and dual-site live capture state. Why: calibration and triage must stay visible together in one screening workspace.
- Demo segmentation/IoU, uncertainty and fairness outputs are explicitly illustrative; live segmentation uses the pixel heuristic, not a deployed U-Net. Why: no trained model or clinical validation dataset has been supplied.
- ASHA tallies remain in session memory and referral PDFs/QR codes are generated locally; lab search opens external Maps only on explicit action. Why: screening media and beneficiary data stay on-device without a backend.
- Referral PDFs use jsPDF loaded via dynamic import inside the click handler, and only Latin-1 glyphs (no ≥). Why: keeps it out of SSR and the core helvetica font lacks those glyphs.
- Offline support uses vite-plugin-pwa (generateSW, /sw.js) registered only from `src/lib/pwa.ts`, which refuses dev/preview/iframe hosts. Why: service workers must never cache Lovable previews.
- Workbench evaluations fuse individual site intervals, with explicitly simulated triage interval adjustments relative to each demo's preset answers; optical Hb never changes with symptoms. Why: demo calibration stays stable while inputs remain interactive without implying clinical validation.
- Timed capture and fairness reference constants live in pure `simulation.ts`; mock facilities remain local and labelled fictional. Why: demonstrative interactions are testable and cannot be mistaken for measured performance or real location results.
- Live camera and uploaded photos use `cvEngine.ts` with shared live-only ROI geometry, per-pixel CIE Lab, an external reference box, Laplacian variance and optical-noise intervals; legacy demo calibration is unchanged. Why: real measurements stay separate from illustrative fixed scenarios and unvalidated regression coefficients cannot imply clinical accuracy.
