"use client";
import { money } from "./format";

export default function Chart({ points, code, unit }: { points: { t: number; value: number }[]; code: string; unit: string }) {
  if (points.length < 2) return <p className="muted">Not enough price history to draw a chart yet.</p>;
  const W = 600, H = 170, P = 8;
  const vals = points.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (points.length - 1);
  const y = (v: number) => H - P - ((v - min) / span) * (H - 2 * P);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const area = `${x(0)},${H - P} ${line} ${x(points.length - 1)},${H - P}`;
  const up = vals[vals.length - 1] >= vals[0];
  const day = (t: number) => new Date(t * 1000).toLocaleDateString(undefined, { weekday: "short" });
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Wallet value over the last days">
        <polygon points={area} className={up ? "area up" : "area down"} />
        <polyline points={line} className={up ? "line up" : "line down"} fill="none" />
        {points.map((p, i) => (
          <circle key={p.t} cx={x(i)} cy={y(p.value)} r={3} className={up ? "dot up" : "dot down"}>
            <title>{`${day(p.t)}: ${money(p.value, code, unit)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="chart-axis">
        {points.map((p) => (
          <span key={p.t}>{day(p.t)}</span>
        ))}
      </div>
      <figcaption className="muted">
        High {money(max, code, unit)} · Low {money(min, code, unit)} · Uses today&apos;s balances of your biggest tokens.
      </figcaption>
    </figure>
  );
}
