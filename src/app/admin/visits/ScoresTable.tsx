import { CopyRow, dash, place, Th } from "./table";

export interface AdminScore {
  rank: number;
  id: string;
  ts: string;
  initials: string;
  score: number;
  input: string;
  city: string;
  country: string;
  ip_hash: string;
}

// Every score on the board, not just the public top 10. The IP itself is never
// stored, only a keyed hash, so the same hash means the same IP.
export default function ScoresTable({ scores }: { scores: AdminScore[] }) {
  return (
    <table className="w-full text-sm font-mono border-collapse tabular-nums">
      <thead>
        <tr className="text-left border-b border-rule">
          <th className="pb-2 pr-3 w-0">
            <span className="sr-only">Copy</span>
          </th>
          <Th right>#</Th>
          <Th>Who</Th>
          <Th right>Score</Th>
          <Th>Time</Th>
          <Th>Location</Th>
          <th className="pb-2">IP hash</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((s) => (
          <tr key={s.id} className="border-b border-rule hover:bg-rule">
            <CopyRow
              cells={[
                String(s.rank),
                s.initials,
                String(s.score),
                new Date(s.ts).toLocaleString(),
                place(s.city, s.country),
                dash(s.ip_hash),
              ]}
            />
            <td className="py-1.5 pr-4 text-right opacity-85">{s.rank}</td>
            <td className="py-1.5 pr-4 font-bold">{s.initials}</td>
            <td className="py-1.5 pr-4 text-right">{s.score.toLocaleString()}</td>
            <td className="py-1.5 pr-4 whitespace-nowrap opacity-85">{new Date(s.ts).toLocaleString()}</td>
            <td className="py-1.5 pr-4 whitespace-nowrap">{place(s.city, s.country)}</td>
            <td className="py-1.5 opacity-85 text-xs" title={s.ip_hash}>
              {s.ip_hash ? s.ip_hash.slice(0, 12) : "—"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
