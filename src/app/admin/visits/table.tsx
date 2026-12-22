"use client";

// Pieces the admin tables share.

import { ReactNode, useEffect, useState } from "react";

export function Th({ children, right }: { children: ReactNode; right?: boolean }) {
  return <th className={`pb-2 pr-4 ${right ? "text-right" : ""}`}>{children}</th>;
}

export function place(...parts: string[]) {
  return parts.filter((x) => x && x !== "unknown").join(", ") || "—";
}

// Missing values read "—" everywhere, including old rows logged as "undefined".
export function dash(value: string | null | undefined) {
  const v = (value ?? "").trim();
  return v && v !== "undefined" && v !== "null" ? v : "—";
}

// Copies a whole row as tab-separated text, so it pastes like a selected row.
export function CopyRow({ cells }: { cells: string[] }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 1500);
    return () => clearTimeout(t);
  }, [state]);

  const copy = () =>
    navigator.clipboard
      .writeText(cells.join("\t"))
      .then(() => setState("copied"))
      .catch(() => setState("failed"));

  const label = state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy row";
  return (
    <td className="py-1.5 pr-3 align-top w-0">
      <button
        type="button"
        onClick={copy}
        aria-label={label}
        title={label}
        className={`block p-0.5 rounded transition-opacity ${
          state === "copied" ? "text-green-700 dark:text-green-400" : state === "failed" ? "text-red-700 dark:text-red-400" : "opacity-40 hover:opacity-100"
        }`}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          {state === "copied" ? (
            <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <>
              <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
              <path d="M10.5 5.5V3.5a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 3.5V9A1.5 1.5 0 0 0 4 10.5h1.5" />
            </>
          )}
        </svg>
      </button>
    </td>
  );
}
