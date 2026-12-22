"use client";

import { useState } from "react";
import { PERIODS } from "./nav";

interface Count {
  name: string;
  visits: number;
}

// From /api/admin/trends. Bots are only counted, never listed.
export interface TrendsData {
  // One per day, oldest first, days without visits included. day is YYYY-MM-DD.
  days: { day: string; visits: number }[];
  visits: number;
  visitors: number;
  bots: number;
  pages: Count[];
  referrers: Count[];
  countries: Count[];
}

const shortDate = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export default function Trends({ data, days, onDays }: { data: TrendsData; days: number; onDays: (days: number) => void }) {
  return (
    <>
      <div role="group" aria-label="Period" className="flex flex-wrap gap-2 mb-6 text-sm">
        {PERIODS.map((d) => (
          <button
            key={d}
            aria-pressed={d === days}
            onClick={() => onDays(d)}
            className={`border px-2 py-0.5 rounded ${d === days ? "border-current font-bold" : "border-rule opacity-85 hover:opacity-100"}`}
          >
            {d === 365 ? "1 year" : `${d} days`}
          </button>
        ))}
      </div>

      <dl className="flex flex-wrap gap-x-10 gap-y-4 mb-8">
        <Stat label="Visits" value={data.visits} />
        <Stat label="Different IPs" value={data.visitors} />
        <Stat label="Bot visits, left out" value={data.bots} />
      </dl>

      <DayChart days={data.days} />

      <div className="grid gap-x-10 gap-y-8 mt-10 md:grid-cols-3">
        <Ranking title="Top pages" rows={data.pages} />
        <Ranking title="Top referrers" rows={data.referrers} empty="No visits came from other sites." />
        <Ranking title="Top countries" rows={data.countries} />
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs opacity-85">{label}</dt>
      <dd className="text-3xl">{value.toLocaleString()}</dd>
    </div>
  );
}

// The next round number up, so the axis label is easy to read.
function niceMax(max: number) {
  const unit = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return Math.max(4, [1, 2, 4, 5, 10].map((n) => n * unit).find((n) => n >= max)!);
}

const HEIGHT = 180;

function DayChart({ days }: { days: TrendsData["days"] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(...days.map((d) => d.visits)));
  const shown = active === null ? null : days[active];
  const count = (n: number) => `${n.toLocaleString()} ${n === 1 ? "visit" : "visits"}`;
  // Wide bars get a gap between them; a year's are too thin for one.
  const gap = days.length > 120 ? 0 : 0.2;

  return (
    <figure>
      <figcaption className="flex flex-wrap justify-between gap-x-4 mb-3 text-sm">
        <span>Visits per day</span>
        <span aria-live="polite">{shown && `${shortDate(shown.day)}: ${count(shown.visits)}`}</span>
      </figcaption>
      <div className="flex gap-2 text-xs">
        <div className="flex flex-col justify-between text-right tabular-nums" style={{ height: HEIGHT }} aria-hidden="true">
          <span className="-mt-2">{top.toLocaleString()}</span>
          <span>{(top / 2).toLocaleString()}</span>
          <span className="-mb-2">0</span>
        </div>
        <div className="grow min-w-0">
          <svg
            role="img"
            aria-label={`Visits per day, ${shortDate(days[0].day)} to ${shortDate(days[days.length - 1].day)}. The numbers are in the table below.`}
            className="block w-full"
            height={HEIGHT}
            viewBox={`0 0 ${days.length} ${top}`}
            preserveAspectRatio="none"
            onPointerLeave={() => setActive(null)}
          >
            {[0, top / 2, top].map((y) => (
              <line key={y} x1={0} x2={days.length} y1={y} y2={y} className="stroke-rule" vectorEffect="non-scaling-stroke" />
            ))}
            {days.map((d, i) => (
              <g key={d.day} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
                {/* The whole column reacts, not just the bar. */}
                <rect x={i} y={0} width={1} height={top} fill="transparent" />
                <rect
                  x={i + gap / 2}
                  y={top - d.visits}
                  width={1 - gap}
                  height={d.visits}
                  className={active === i ? "fill-ink-strong" : "fill-link"}
                />
              </g>
            ))}
          </svg>
          <div className="flex justify-between mt-1" aria-hidden="true">
            <span>{shortDate(days[0].day)}</span>
            <span>{shortDate(days[days.length - 1].day)}</span>
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer w-fit">Show as a table</summary>
        <table className="mt-2 font-mono tabular-nums">
          <thead>
            <tr className="text-left border-b border-rule">
              <th className="pr-8">Day</th>
              <th className="text-right">Visits</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map((d) => (
              <tr key={d.day}>
                <td className="pr-8">{d.day}</td>
                <td className="text-right">{d.visits.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Ranking({ title, rows, empty = "Nothing yet." }: { title: string; rows: Count[]; empty?: string }) {
  return (
    <section>
      <h2 className="border-b border-rule mb-2 pb-1">{title}</h2>
      {rows.length === 0 && <p className="text-sm opacity-85">{empty}</p>}
      <ol className="text-sm">
        {rows.map((r) => (
          <li key={r.name} className="flex justify-between gap-4 py-0.5">
            <span className="truncate" title={r.name}>{r.name}</span>
            <span className="tabular-nums">{r.visits.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
