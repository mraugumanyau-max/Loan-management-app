import { useState } from "react";
import { Link } from "react-router";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

// Age groups, like real lenders use
const BUCKETS = [
  { key: "all", label: "All", test: () => true },
  { key: "1-30", label: "1–30 days", test: (d) => d <= 30 },
  { key: "31-60", label: "31–60 days", test: (d) => d > 30 && d <= 60 },
  { key: "61-90", label: "61–90 days", test: (d) => d > 60 && d <= 90 },
  { key: "90+", label: "Over 90 days", test: (d) => d > 90 },
];

// The older the debt, the stronger the colour
function severityClass(days) {
  if (days > 90) return "bg-red-700 text-white";
  if (days > 60) return "bg-red-100 text-red-800";
  if (days > 30) return "bg-orange-100 text-orange-800";
  return "bg-amber-100 text-amber-800";
}

function SummaryCard({ label, value, tone = "text-navy-950" }) {
  return (
    <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

function OverdueLoansPage() {
  const { data, error, loading, reload } = useFetch("/overdue-loans");
  const [bucket, setBucket] = useState("all");

  const all = data || [];
  const current = BUCKETS.find((b) => b.key === bucket);
  const shown = all.filter((loan) => current.test(loan.days_past_due));

  // Totals for the cards (display only; each number comes from the backend)
  const totalBehind = all.reduce((sum, loan) => sum + Number(loan.arrears), 0);
  const totalFees = all.reduce((sum, loan) => sum + Number(loan.late_fees), 0);

  return (
    <div className="max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Overdue loans</h1>
          <p className="text-slate-600">Borrowers who are behind on payments, most overdue first.</p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border-[1.5px] border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50"
        >
          ↻ Refresh
        </button>
      </div>

      {loading && <p className="text-slate-500">Loading overdue loans...</p>}

      {error && (
        <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{error}</p>
      )}

      {data && (
        <>
          {/* ===== Totals ===== */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <SummaryCard
              label="Overdue loans"
              value={all.length}
              tone={all.length > 0 ? "text-red-700" : "text-emerald-700"}
            />
            <SummaryCard label="Total behind" value={formatMoney(totalBehind)} />
            <SummaryCard label="Unpaid late fees" value={formatMoney(totalFees)} />
          </div>

          {/* ===== Age-group tabs ===== */}
          <div className="flex flex-wrap gap-2 mb-4">
            {BUCKETS.map((b) => {
              const count = all.filter((loan) => b.test(loan.days_past_due)).length;
              const active = b.key === bucket;
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setBucket(b.key)}
                  className={
                    "px-3.5 py-1.5 text-sm font-semibold rounded-full cursor-pointer transition " +
                    (active
                      ? "text-white bg-linear-to-br from-navy-700 to-violet-600"
                      : "text-slate-600 bg-white border border-slate-300 hover:bg-slate-50")
                  }
                >
                  {b.label} ({count})
                </button>
              );
            })}
          </div>

          {/* ===== The list ===== */}
          <section className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
            {all.length === 0 && (
              <p className="text-emerald-700 font-semibold">🎉 No overdue loans. Everyone is up to date.</p>
            )}

            {all.length > 0 && shown.length === 0 && (
              <p className="text-slate-500">No loans in this age group.</p>
            )}

            {shown.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-sm text-slate-500 border-b border-slate-200">
                      <th className="py-2 pr-4 font-medium">Borrower</th>
                      <th className="py-2 pr-4 font-medium">Phone</th>
                      <th className="py-2 pr-4 font-medium">Overdue</th>
                      <th className="py-2 pr-4 font-medium">Behind by</th>
                      <th className="py-2 pr-4 font-medium">Late fees</th>
                      <th className="py-2 pr-4 font-medium">Balance</th>
                      <th className="py-2 pr-4 font-medium">Next due</th>
                      <th className="py-2 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((loan) => (
                      <tr key={loan.loan_id} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 pr-4">
                          <Link
                            to={`/borrowers/${loan.borrower_id}`}
                            className="font-semibold text-violet-700 hover:underline"
                          >
                            {loan.borrower_name}
                          </Link>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {/* tel: opens the dialler on a phone */}
                          <a href={`tel:${loan.phone}`} className="text-slate-700 hover:underline">
                            {loan.phone}
                          </a>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${severityClass(loan.days_past_due)}`}>
                            {loan.days_past_due} {loan.days_past_due === 1 ? "day" : "days"}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-semibold text-red-700 whitespace-nowrap">
                          {formatMoney(loan.arrears)}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {Number(loan.late_fees) > 0 ? formatMoney(loan.late_fees) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">{formatMoney(loan.balance)}</td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {loan.next_due_date ? formatDate(loan.next_due_date) : <span className="text-slate-400">—</span>}
                        </td>
                        <td className="py-3 whitespace-nowrap">
                          <Link
                            to={`/loans/${loan.loan_id}`}
                            className="text-sm font-semibold text-violet-700 hover:underline"
                          >
                            Open loan →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="mt-4 text-xs text-slate-500">
            "Behind by" includes unpaid late fees. A payment counts as overdue 3 days after its due date.
          </p>
        </>
      )}
    </div>
  );
}

export default OverdueLoansPage;