import { useEffect, useState } from "react";

type Result = { status: "unauthorized" } | { status: "error" } | { status: "ok"; data: unknown };

// Fetches an admin API address with the token. null means nothing to fetch yet.
export function useAdminData(url: string | null, token: string): Result | { status: "loading" } {
  // The last response, keyed by the address it came from; anything else is loading.
  const [last, setLast] = useState<{ url: string; result: Result } | null>(null);

  useEffect(() => {
    if (!url) return;
    let stale = false;
    const done = (result: Result) => !stale && setLast({ url, result });
    fetch(url, { headers: { "x-admin-token": token }, cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) return done({ status: "unauthorized" });
        if (!res.ok) return done({ status: "error" });
        done({ status: "ok", data: await res.json() });
      })
      .catch(() => done({ status: "error" }));
    return () => {
      stale = true;
    };
  }, [url, token]);

  return last && last.url === url ? last.result : { status: "loading" };
}
