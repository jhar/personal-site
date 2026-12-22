"use client";

import { useSyncExternalStore } from "react";
import { Mode, readMode, setMode, subscribe } from "@/lib/theme";

// Switches between light and dark colours, in either theme.
export default function ModeToggle({ className }: { className?: string }) {
  // null while rendering on the server, where the visitor's mode isn't known.
  const mode = useSyncExternalStore(subscribe, readMode, () => null);
  const other: Mode = mode === "dark" ? "light" : "dark";
  const label = `Switch to ${other} mode`;

  return (
    <button type="button" className={className} onClick={() => setMode(other)} aria-label={label} title={label}>
      {/* A half-filled circle. */}
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="8" cy="8" r="6.5" />
        <path d="M8 1.5a6.5 6.5 0 0 1 0 13z" fill="currentColor" />
      </svg>
    </button>
  );
}
