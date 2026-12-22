// The site's look, kept as attributes on <html> that globals.css reads:
// data-theme ("classic", or nothing for Dekalog) and data-mode ("light" or "dark").

export type SiteTheme = "dekalog" | "classic";
export type Mode = "light" | "dark";

const THEME_KEY = "site-theme";
// Only there while the visitor's choice differs from their system's setting.
const MODE_KEY = "site-mode";

// Runs in <head> before first paint, so neither choice flashes, and keeps
// following the system's setting while the visitor hasn't picked one.
export const THEME_INIT_SCRIPT = `(function(){var r=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function get(k){try{return localStorage.getItem(k)}catch(e){return null}}if(get("${THEME_KEY}")==="classic")r.dataset.theme="classic";function mode(){var m=get("${MODE_KEY}");r.dataset.mode=m==="light"||m==="dark"?m:q.matches?"dark":"light"}mode();q.addEventListener("change",mode)})()`;

export function readTheme(): SiteTheme {
  return document.documentElement.dataset.theme === "classic" ? "classic" : "dekalog";
}

export function readMode(): Mode {
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

// Calls back when either changes; for useSyncExternalStore.
export function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-mode"] });
  return () => observer.disconnect();
}

function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice just won't persist.
  }
}

export function setTheme(theme: SiteTheme) {
  if (theme === "classic") document.documentElement.dataset.theme = "classic";
  else delete document.documentElement.dataset.theme;
  save(THEME_KEY, theme);
}

export function setMode(mode: Mode) {
  document.documentElement.dataset.mode = mode;
  // Back to what the system says: go on following it.
  const system: Mode = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  save(MODE_KEY, mode === system ? null : mode);
}
