export default function Pager({
  page,
  pages,
  total,
  per,
  onGo,
}: {
  page: number;
  pages: number;
  total: number;
  per: number;
  onGo: (page: number) => void;
}) {
  if (total <= per && page === 1) return null;
  const first = Math.min(total, (page - 1) * per + 1);
  const last = Math.min(total, page * per);
  const btn = "border border-rule px-2 py-0.5 rounded disabled:opacity-30 enabled:hover:border-current";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-2 my-4 text-sm font-mono">
      <button className={btn} disabled={page <= 1} onClick={() => onGo(1)} aria-label="First page">
        «
      </button>
      <button className={btn} disabled={page <= 1} onClick={() => onGo(page - 1)} aria-label="Previous page">
        ‹ Prev
      </button>
      <span className="px-2 opacity-85">
        Page {page} of {pages} · {first.toLocaleString()}–{last.toLocaleString()} of {total.toLocaleString()}
      </span>
      <button className={btn} disabled={page >= pages} onClick={() => onGo(page + 1)} aria-label="Next page">
        Next ›
      </button>
      <button className={btn} disabled={page >= pages} onClick={() => onGo(pages)} aria-label="Last page">
        »
      </button>
    </nav>
  );
}
