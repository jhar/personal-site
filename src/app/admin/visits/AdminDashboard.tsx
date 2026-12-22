"use client";

import { useEffect, useState } from "react";
import type { Visit } from "@/lib/visits";
import { apiUrl, moveTokenToHash, Nav, pageUrl, readUrl, View, VIEWS } from "./nav";
import Pager from "./Pager";
import ScoresTable, { AdminScore } from "./ScoresTable";
import Trends, { TrendsData } from "./Trends";
import { useAdminData } from "./useAdminData";
import VisitsTable from "./VisitsTable";

interface Page<T> {
  items: T[];
  total: number;
  page: number;
  per: number;
}

// Open as /admin/visits#token=<ADMIN_TOKEN>. Browsers never send what's after the
// #, so the token stays out of referrers and logs. The page is static; the API
// checks the token when data is fetched.
export default function AdminDashboard() {
  // null until the URL has been read on the client (the page is static).
  const [nav, setNav] = useState<Nav | null>(null);

  useEffect(() => {
    const read = () => setNav(readUrl());
    moveTokenToHash();
    read();
    addEventListener("popstate", read);
    return () => removeEventListener("popstate", read);
  }, []);

  const state = useAdminData(nav && apiUrl(nav), nav?.token ?? "");

  if (!nav) return null;
  if (state.status === "unauthorized") {
    return <p className="max-w-7xl mx-auto w-[92%]">Unauthorized</p>;
  }

  const go = (change: Partial<Nav>) => {
    const next = { ...nav, page: 1, ...change };
    history.pushState(null, "", pageUrl(next));
    setNav(next);
    scrollTo({ top: 0 });
  };
  const label = VIEWS.find((v) => v.id === nav.view)!.label;
  const list = state.status === "ok" && nav.view !== "trends" ? (state.data as Page<unknown>) : null;

  return (
    <div className="max-w-7xl mx-auto w-[92%] pb-20">
      <Tabs view={nav.view} onView={(view) => go({ view })} />

      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-6">
        <h1 className="text-2xl">
          {label}
          {list && ` (${list.total.toLocaleString()}${nav.view === "visits" && nav.hideBots ? " without bots" : ""})`}
        </h1>
        {nav.view === "visits" && (
          <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
            <input
              type="checkbox"
              checked={nav.hideBots}
              onChange={(e) => go({ hideBots: e.target.checked })}
              className="accent-current"
            />
            Hide bots
          </label>
        )}
      </div>

      {state.status === "loading" && <p className="opacity-85">Loading…</p>}
      {state.status === "error" && <p>Couldn&apos;t load {label.toLowerCase()}.</p>}
      {state.status === "ok" && nav.view === "trends" && (
        <Trends data={state.data as TrendsData} days={nav.days} onDays={(days) => go({ days })} />
      )}
      {list && <List nav={nav} list={list} onPage={(page) => go({ page })} />}
    </div>
  );
}

function Tabs({ view, onView }: { view: View; onView: (view: View) => void }) {
  return (
    <div role="tablist" aria-label="Admin views" className="flex flex-wrap gap-2 mt-4 mb-6">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          role="tab"
          aria-selected={view === v.id}
          onClick={() => onView(v.id)}
          className={`border px-3 py-1 rounded text-sm transition-colors ${
            view === v.id ? "border-current font-bold" : "border-rule opacity-85 hover:opacity-100"
          }`}
        >
          {v.label}
        </button>
      ))}
    </div>
  );
}

function List({ nav, list, onPage }: { nav: Nav; list: Page<unknown>; onPage: (page: number) => void }) {
  const { items, total, page, per } = list;
  const pager = <Pager page={page} pages={Math.max(1, Math.ceil(total / per))} total={total} per={per} onGo={onPage} />;
  return (
    <>
      {pager}
      <div className="overflow-x-auto">
        {nav.view === "visits" ? (
          <VisitsTable visits={items as Visit[]} />
        ) : (
          <ScoresTable scores={items as AdminScore[]} />
        )}
      </div>
      {items.length === 0 && <p className="mt-8 opacity-85">{emptyText(nav, total)}</p>}
      {items.length > 20 && pager}
    </>
  );
}

function emptyText({ view, hideBots }: Nav, total: number) {
  if (total > 0) return "Nothing on this page.";
  if (view !== "visits") return `No ${view} scores yet.`;
  return hideBots ? "No visits from people yet." : "No visits recorded yet.";
}
