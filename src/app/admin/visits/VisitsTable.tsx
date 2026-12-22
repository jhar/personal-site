import type { Visit } from "@/lib/visits";
import { CopyRow, dash, place, Th } from "./table";

export default function VisitsTable({ visits }: { visits: Visit[] }) {
  return (
    <table className="w-full text-sm font-mono border-collapse">
      <thead>
        <tr className="text-left border-b border-rule">
          <th className="pb-2 pr-3 w-0">
            <span className="sr-only">Copy</span>
          </th>
          <Th>Time</Th>
          <th className="pb-2 pr-4 w-0">
            <span className="sr-only">Bot</span>
          </th>
          <Th>Path</Th>
          <Th>IP</Th>
          <Th>Location</Th>
          <Th>Referrer</Th>
          <th className="pb-2">User Agent</th>
        </tr>
      </thead>
      <tbody>
        {visits.map((v, i) => {
          const cells = [
            new Date(v.ts).toLocaleString(),
            v.path,
            v.ip,
            place(v.city, v.region, v.country),
            dash(v.referrer),
            dash(v.userAgent),
          ];
          // The copied row also says what tripped the bot tag and which network it came from.
          const copied = [...cells, v.bot ? `bot: ${v.bot}` : "", dash(v.network)];
          return (
            <tr key={i} className="border-b border-rule hover:bg-rule align-top">
              <CopyRow cells={copied} />
              <td className="py-1.5 pr-4 whitespace-nowrap opacity-85">{cells[0]}</td>
              <td className="py-1.5 pr-4">
                {v.bot && (
                  <span
                    className="inline-block align-middle max-w-[8rem] truncate rounded border border-star/60 px-1.5 text-xs leading-5 text-star"
                    title={`Likely bot: ${v.bot}${v.network ? ` · ${v.network}` : ""}`}
                  >
                    {v.bot}
                  </span>
                )}
              </td>
              <td className={`py-1.5 pr-4 whitespace-nowrap ${v.bot ? "opacity-85" : ""}`}>{cells[1]}</td>
              <td className="py-1.5 pr-4 opacity-85" title={v.network || undefined}>
                {cells[2]}
              </td>
              <td className="py-1.5 pr-4 whitespace-nowrap">{cells[3]}</td>
              <td className="py-1.5 pr-4 opacity-85">
                {/* One line; the full referrer is in the tooltip and the copied row. */}
                <div className="max-w-[12rem] truncate" title={cells[4]}>
                  {cells[4]}
                </div>
              </td>
              <td className="py-1.5 w-full min-w-[12rem] opacity-85 text-xs">
                {/* Fills the rest of the row on one line; the copy button has the full text. */}
                <div className="w-0 min-w-full truncate" title={cells[5]}>
                  {cells[5]}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
