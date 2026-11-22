import { ROI, type Site } from "@/lib/hemo/analysis";
import { cn } from "@/lib/utils";

/** AR-style targeting overlay. Coordinates match the analysis ROI so what users align is what gets measured. */
export function Reticle({ site, locked = false, scanning = true }: { site: Site; locked?: boolean; scanning?: boolean }) {
  const r = ROI[site];
  const x0 = r.x0 * 100, x1 = r.x1 * 100, y0 = r.y0 * 100, y1 = r.y1 * 100;
  const stroke = locked ? "var(--risk-normal)" : "var(--primary-glow)";
  return (
    <div className="pointer-events-none absolute inset-0">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" preserveAspectRatio="none">
        <defs>
          <mask id={`dim-${site}`}>
            <rect width="100" height="100" fill="white" />
            {site === "conjunctiva" ? (
              <path d={`M ${x0} ${y0 + 2} Q 50 ${y0 + 12} ${x1} ${y0 + 2} Q 50 ${y1 + 10} ${x0} ${y0 + 2} Z`} fill="black" />
            ) : (
              <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx="4" fill="black" />
            )}
          </mask>
        </defs>
        <rect width="100" height="100" fill="var(--background)" opacity="0.38" mask={`url(#dim-${site})`} />

        {/* corner brackets */}
        {[
          [6, 6, 1, 1],
          [94, 6, -1, 1],
          [6, 94, 1, -1],
          [94, 94, -1, -1],
        ].map(([x, y, dx, dy], i) => (
          <path
            key={i}
            d={`M ${x} ${y! + 8 * dy!} L ${x} ${y} L ${x! + 8 * dx!} ${y}`}
            fill="none"
            stroke={stroke}
            strokeWidth="0.8"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: 2 }}
          />
        ))}

        {site === "conjunctiva" ? (
          <g fill="none" stroke={stroke} vectorEffect="non-scaling-stroke" className={cn(!locked && "animate-reticle")}>
            {/* eye outline */}
            <path d="M 14 44 Q 50 14 86 44" strokeDasharray="1.5 1.5" style={{ strokeWidth: 1.25 }} vectorEffect="non-scaling-stroke" opacity="0.7" />
            {/* conjunctiva crescent target */}
            <path
              d={`M ${x0} ${y0 + 2} Q 50 ${y0 + 12} ${x1} ${y0 + 2} Q 50 ${y1 + 10} ${x0} ${y0 + 2} Z`}
              style={{ strokeWidth: 2 }}
              vectorEffect="non-scaling-stroke"
            />
            <circle cx="50" cy="32" r="9" strokeDasharray="1 2" style={{ strokeWidth: 1 }} vectorEffect="non-scaling-stroke" opacity="0.6" />
          </g>
        ) : (
          <g fill="none" stroke={stroke} vectorEffect="non-scaling-stroke" className={cn(!locked && "animate-reticle")}>
            <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx="4" strokeDasharray="2 2" style={{ strokeWidth: 1.25 }} vectorEffect="non-scaling-stroke" opacity="0.7" />
            {[
              [14, 30, 14, 18],
              [35, 16, 15, 19],
              [57, 24, 14, 18],
              [78, 40, 12, 15],
            ].map(([x, y, w, h], i) => (
              <rect key={i} x={x} y={y} width={w} height={h} rx="6" style={{ strokeWidth: 2 }} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        )}

        {/* crosshair */}
        <g stroke={stroke} opacity="0.5" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 1 }}>
          <line x1="48" y1="50" x2="52" y2="50" vectorEffect="non-scaling-stroke" />
          <line x1="50" y1="48" x2="50" y2="52" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      {scanning && (
        <div className="absolute inset-x-0 top-0 h-[10%] animate-scan bg-gradient-to-b from-transparent via-primary/25 to-transparent">
          <div className="absolute inset-x-0 bottom-1/2 h-px bg-primary-glow/80" />
        </div>
      )}
      <span
        className={cn(
          "absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest backdrop-blur",
          locked ? "border-risk-normal/50 bg-risk-normal/15 text-risk-normal" : "border-primary/40 bg-background/60 text-primary-glow",
        )}
      >
        {locked ? "ROI locked" : site === "conjunctiva" ? "Align inner eyelid in crescent" : "Align nail beds in guides"}
      </span>
    </div>
  );
}
