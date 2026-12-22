import type { InputMethod, Score } from "./scores";

interface ScoreTableProps {
  input: InputMethod;
  scores: Score[];
  // The id of a score to pick out in the accent colour.
  highlight?: string | null;
  accent?: string;
}

function place({ city, country }: Score) {
  return [city, country].filter(Boolean).join(", ") || "—";
}

export default function ScoreTable({ input, scores, highlight = null, accent }: ScoreTableProps) {
  return (
    <table className="font-mono text-sm tabular-nums w-full">
      <caption className="sr-only">{input === "touch" ? "Touch" : "Keyboard"} high scores</caption>
      <thead className="opacity-60 text-xs">
        <tr>
          <th className="font-normal pr-2 text-right">#</th>
          <th className="font-normal px-2 text-left">Who</th>
          <th className="font-normal px-2 text-right">Score</th>
          <th className="font-normal pl-2 text-left">From</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((s, i) => (
          <tr
            key={s.id}
            className={s.id === highlight ? "font-bold" : undefined}
            style={s.id === highlight ? { color: accent } : undefined}
          >
            <td className="pr-2 py-0.5 text-right">{i + 1}</td>
            <td className="px-2 text-left tracking-widest">{s.initials}</td>
            <td className="px-2 text-right">{s.score}</td>
            <td className="max-w-[12rem] pl-2 text-left truncate" title={place(s)}>{place(s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
