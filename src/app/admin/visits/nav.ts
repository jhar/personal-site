// What the admin page shows, kept in its address: #token=<ADMIN_TOKEN>, ?view=,
// ?page=, ?bots=hide on the visits list and ?days= on the trends.

export type View = "visits" | "trends" | "keyboard" | "touch";

export const VIEWS: { id: View; label: string }[] = [
  { id: "visits", label: "Visits" },
  { id: "trends", label: "Trends" },
  { id: "keyboard", label: "Snek-VG keyboard" },
  { id: "touch", label: "Snek-VG touch" },
];

export const PERIODS = [7, 30, 90, 365];
const PER_PAGE = 100;

export interface Nav {
  token: string;
  view: View;
  page: number;
  hideBots: boolean;
  days: number;
}

// Old bookmarks have ?token=; move it after the # before anything can send it on.
export function moveTokenToHash() {
  const q = new URLSearchParams(location.search);
  const token = q.get("token");
  if (token === null) return;
  q.delete("token");
  const search = q.size ? `?${q}` : "";
  history.replaceState(null, "", `${location.pathname}${search}#${new URLSearchParams({ token })}`);
}

export function readUrl(): Nav {
  const q = new URLSearchParams(location.search);
  const days = Number(q.get("days"));
  return {
    token: new URLSearchParams(location.hash.slice(1)).get("token") ?? "",
    view: VIEWS.find((v) => v.id === q.get("view"))?.id ?? "visits",
    page: Math.max(1, parseInt(q.get("page") ?? "1", 10) || 1),
    hideBots: q.get("bots") === "hide",
    days: PERIODS.includes(days) ? days : 30,
  };
}

export function pageUrl({ view, page, hideBots, days }: Nav): string {
  const q = new URLSearchParams({ view });
  if (view === "trends") q.set("days", String(days));
  else q.set("page", String(page));
  if (hideBots) q.set("bots", "hide");
  return `?${q}${location.hash}`;
}

export function apiUrl({ view, page, hideBots, days }: Nav): string {
  if (view === "trends") {
    // Days start at midnight where the page is open.
    const q = new URLSearchParams({ days: String(days), tz: String(-new Date().getTimezoneOffset()) });
    return `/api/admin/trends?${q}`;
  }
  const q = new URLSearchParams({ page: String(page), per: String(PER_PAGE) });
  if (view === "visits") {
    if (hideBots) q.set("bots", "hide");
    return `/api/admin/visits?${q}`;
  }
  q.set("input", view);
  return `/api/admin/snek?${q}`;
}
