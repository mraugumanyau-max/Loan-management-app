import { Link, useSearchParams } from "react-router";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

const PAGE_SIZE = 20;
const METHOD_NAMES = { cash: "Cash", ecocash: "EcoCash", bank: "Bank transfer" };

const inputClass =
  "px-3.5 py-2.5 text-base text-navy-950 bg-white border-[1.5px] border-slate-300 rounded-xl " +
  "outline-none transition focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15";

const smallButton =
  "px-4 py-2 text-sm font-semibold text-violet-700 bg-white border-[1.5px] border-slate-300 " +
  "rounded-xl cursor-pointer hover:bg-violet-50 hover:border-violet-300 " +
  "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-slate-300";

// This month as "YYYY-MM", e.g. "2026-12"
function currentMonth() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0"); // 1 → "01"
  return `${now.getFullYear()}-${month}`;
}

// "2026-12" → "December 2026"
function monthLabel(month) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function RepaymentsPage() {
  // Filters live in the address: /repayments?month=2026-12&method=cash&page=2
  // month "all" = every month. No month in the address = this month.
  const [searchParams, setSearchParams] = useSearchParams();
  const month = searchParams.get("month") || currentMonth();
  const method = searchParams.get("method") || "";
  const page = Number(searchParams.get("page") || "1");

  const skip = (page - 1) * PAGE_SIZE;
  let path = `/repayments?skip=${skip}&limit=${PAGE_SIZE}`;
  if (month !== "all") path += `&month=${month}`;
  if (method) path += `&method=${method}`;

  const { data, error, loading } = useFetch(path);

  // Change one filter (and go back to page 1)
  function setFilter(changes) {
    const next = { month, method, page: 1, ...changes };
    const params = {};
    if (next.month) params.month = next.month;
    if (next.method) params.method = next.method;
    if (next.page > 1) params.page = String(next.page);
    setSearchParams(params);
  }

  // ===== Page numbers, from the totals =====
  const totalCount = data ? data.total_count : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const firstShown = totalCount === 0 ? 0 : skip + 1;
  const lastShown = data ? skip + data.items.length : 0;

  return (
    <div className="max-w-6xl">
      <h1 className="mb-6 text-2xl font-bold text-navy-950">Repayments</h1>

      {/* ===== Filters ===== */}
      <div className="flex flex-wrap items-end gap-4 mb-6">
        <div>
          <label htmlFor="month" className="block mb-1.5 text-sm font-semibold text-slate-700">
            Month
          </label>
          <input
            id="month"
            type="month" // the browser shows a month picker
            value={month === "all" ? "" : month}
            onChange={(event) => setFilter({ month: event.target.value || "all" })}
            className={inputClass}
          />
        </div>

        <button
          type="button"
          onClick={() => setFilter({ month: "all" })}
          className={`${smallButton} ${month === "all" ? "bg-violet-50 border-violet-300" : ""}`}
        >
          All months
        </button>

        <div>
          <label htmlFor="method" className="block mb-1.5 text-sm font-semibold text-slate-700">
            Method
          </label>
          <select
            id="method"
            value={method}
            onChange={(event) => setFilter({ method: event.target.value })}
            className={inputClass}
          >
            <option value="">All methods</option>
            <option value="cash">Cash</option>
            <option value="ecocash">EcoCash</option>
            <option value="bank">Bank transfer</option>
          </select>
        </div>
      </div>

      {/* ===== Totals for the selection ===== */}
      {data && (
        <div className="mb-6 p-5 text-white rounded-2xl shadow-sm bg-linear-to-br from-navy-800 to-violet-800">
          <p className="text-sm text-indigo-100/80">
            {month === "all" ? "All months" : monthLabel(month)}
            {method && ` · ${METHOD_NAMES[method]}`}
          </p>
          <p className="mt-1 text-2xl font-bold">{formatMoney(data.total_amount)}</p>
          <p className="mt-1 text-sm text-indigo-100/80">
            {data.total_count} {data.total_count === 1 ? "payment" : "payments"}
          </p>
        </div>
      )}

      {/* ===== Table ===== */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        {loading && <p className="p-6 text-slate-500">Loading repayments...</p>}

        {error && (
          <p className="m-6 px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{error}</p>
        )}

        {data && data.items.length === 0 && (
          <p className="p-6 text-slate-500">No repayments for this selection.</p>
        )}

        {data && data.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Borrower</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Method</th>
                  <th className="px-5 py-3 font-medium">Reference</th>
                  <th className="px-5 py-3 font-medium">Recorded by</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-5 py-3 whitespace-nowrap">{formatDate(p.paid_at)}</td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Link to={`/borrowers/${p.borrower_id}`} className="hover:text-violet-700 hover:underline">
                        {p.borrower_name}
                      </Link>
                    </td>
                    <td className="px-5 py-3 font-semibold text-navy-950 whitespace-nowrap">{formatMoney(p.amount)}</td>
                    <td className="px-5 py-3">{METHOD_NAMES[p.method] || p.method}</td>
                    <td className="px-5 py-3 font-mono text-sm">{p.reference}</td>
                    <td className="px-5 py-3 whitespace-nowrap">staff #{p.received_by_id}</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <Link to={`/loans/${p.loan_id}`} className="text-sm font-semibold text-violet-700 hover:underline">
                        Loan #{p.loan_id} →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ===== Pagination with totals ===== */}
      {data && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <button type="button" onClick={() => setFilter({ page: page - 1 })} disabled={page === 1} className={smallButton}>
            ← Previous
          </button>
          <span className="text-sm text-slate-500">
            Showing {firstShown}–{lastShown} of {totalCount} · Page {page} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setFilter({ page: page + 1 })}
            disabled={page >= totalPages}
            className={smallButton}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export default RepaymentsPage;