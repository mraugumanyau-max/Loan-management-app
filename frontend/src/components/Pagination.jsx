const buttonClass =
  "px-4 py-2 text-sm font-semibold text-violet-700 bg-white border-[1.5px] border-slate-300 " +
  "rounded-xl cursor-pointer hover:bg-violet-50 hover:border-violet-300 " +
  "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-slate-300";

// "Showing 21–40 of 143 · Page 2 of 8"  with Previous / Next buttons
function Pagination({ page, pageSize, totalCount, shownCount, onPageChange }) {
  if (totalCount === 0) return null; // nothing to page through

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const first = (page - 1) * pageSize + 1;
  const last = (page - 1) * pageSize + shownCount;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className={buttonClass}>
        ← Previous
      </button>
      <span className="text-sm text-slate-500">
        Showing {first}–{last} of {totalCount} · Page {page} of {totalPages}
      </span>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} className={buttonClass}>
        Next →
      </button>
    </div>
  );
}

export default Pagination;