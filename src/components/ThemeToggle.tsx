"use client";

import { useSyncExternalStore } from "react";
import { readTheme, setTheme, SiteTheme, subscribe } from "@/lib/theme";

// Switches between the Dekalog theme (default) and the original "classic" one.
export default function ThemeToggle({ className }: { className?: string }) {
  // null while rendering on the server, where the saved choice isn't known.
  const theme = useSyncExternalStore(subscribe, readTheme, () => null);
  const other: SiteTheme = theme === "classic" ? "dekalog" : "classic";

  return (
    <button
      type="button"
      className={className}
      onClick={() => setTheme(other)}
      aria-label={`Switch to the ${other === "classic" ? "classic" : "Dekalog"} theme`}
    >
      {other}
    </button>
  );
}
