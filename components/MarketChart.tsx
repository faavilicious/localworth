"use client";
import { useRef, useState } from "react";
import { money } from "./format";

export type Line = {
  label: string;
  points: { t: number; v: number }[];
  className: string;
};

function timeLabel(t: number, days: number) {
  const d = new Date(t);
  return days <= 1
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

// A price chart with one or more lines. Hover or touch it to read the price at any moment.
export default function MarketChart({
  lines,
  days,
  code,
  unit,
  height = 200,
  label,
}: {
  lines: Line[];
  days: number;
  code: string;
  unit: string;
  height?: number;
  label: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const main = lines[0]?.points ?? [];
  if (main.length < 2)
    return <p className="muted">No price history to draw yet.</p>;

  const W = 600,
    H = height,
    P = 6;
  const all = lines.flatMap((l) => l.points.map((p) => p.v));
  let min = Math.min(...all),
    max = Math.max(...all);
  const pad = (max - min) * 0.08 || max * 0.002 || 1;
  min -= pad;
  max += pad;
  const t0 = main[0].t,
    t1 = main[main.length - 1].t;
  const x = (t: number) => P + ((t - t0) / (t1 - t0 || 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const path = (pts: { t: number; v: number }[]) =>
    pts
      .map(
        (p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`,
      )
      .join("");

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const frac = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
    setHover(Math.round(frac * (main.length - 1)));
  }

  const hp = hover === null ? null : main[hover];
  const hx = hp ? x(hp.t) : 0;
  const mid = main[Math.floor(main.length / 2)];

  return (
    <figure className="mchart">
      <div className="mchart-box">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          style={{ height }}
          role="img"
          aria-label={label}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {lines.length === 1 && (
            <>
              <defs>
                <linearGradient
                  id={`g-${lines[0].className}`}
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="1"
                >
                  <stop offset="0%" className="mstop-top" />
                  <stop offset="100%" className="mstop-bottom" />
                </linearGradient>
              </defs>
              <path
                d={`${path(main)}L${x(t1)},${H - P}L${x(t0)},${H - P}Z`}
                fill={`url(#g-${lines[0].className})`}
              />
            </>
          )}
          {lines.map((l) => (
            <path
              key={l.label}
              d={path(l.points)}
              className={`mline ${l.className}`}
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {hp && (
            <line
              x1={hx}
              x2={hx}
              y1={0}
              y2={H}
              className="mcross"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {hp && (
          <div className="mtip" style={{ left: `${(hx / W) * 100}%` }}>
            <div className="muted">{timeLabel(hp.t, days)}</div>
            {lines.map((l) => {
              const p = l.points[Math.min(hover!, l.points.length - 1)];
              return (
                <div key={l.label}>
                  {lines.length > 1 && (
                    <span className={`mkey ${l.className}`} />
                  )}
                  {lines.length > 1 ? `${l.label} ` : ""}
                  <strong>{money(p?.v, code, unit, { small: true })}</strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="chart-axis">
        <span>{timeLabel(t0, days)}</span>
        <span>{timeLabel(mid.t, days)}</span>
        <span>{days <= 1 ? "Now" : "Today"}</span>
      </div>
    </figure>
  );
}
