import { Link } from "react-router";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

const METHOD_NAMES = { cash: "Cash", ecocash: "EcoCash", bank: "Bank transfer" };

function TaskCard({ to, count, label, hint, highlight }) {
  return (
    <Link
      to={to}
      className={`block p-5 bg-white border rounded-2xl shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        highlight && count > 0 ? "border-violet-400 ring-2 ring-violet-100" : "border-slate-200"
      }`}
    >
      <p className="text-3xl font-bold text-navy-950">{count}</p>
      <p className="mt-1 font-semibold text-navy-950">{label}</p>
      <p className="mt-1 text-sm text-slate-500">{hint}</p>
      <p className="mt-3 text-sm font-semibold text-violet-700">View →</p>
    </Link>
  );
}

function MoneyCard({ label, value, hint }) {
  return (
    <div className="p-5 text-white rounded-2xl shadow-sm bg-linear-to-br from-navy-800 to-violet-800">
      <p className="text-sm text-indigo-100/80">{label}</p>
      <p className="mt-1 text-2xl font-bold">{formatMoney(value)}</p>
      <p className="mt-1 text-xs text-indigo-100/70">{hint}</p>
    </div>
  );
}

// NEW: the overdue strip. Red when loans are overdue, green when everyone is up to date.
function OverdueCard({ count, arrears, lateFees }) {
  if (count === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 p-5 mb-10 bg-emerald-50 border border-emerald-300 rounded-2xl">
        <div>
          <p className="font-semibold text-emerald-800">✓ No overdue loans</p>
          <p className="text-sm text-emerald-700">Every borrower is up to date with their payments.</p>
        </div>
        <Link to="/overdue" className="text-sm font-semibold text-emerald-800 hover:underline">
          Overdue loans →
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 p-5 mb-10 bg-red-50 border border-red-300 rounded-2xl ring-2 ring-red-100">
      <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
        <div>
          <p className="text-3xl font-bold text-red-700">{count}</p>
          <p className="font-semibold text-red-800">{count === 1 ? "Overdue loan" : "Overdue loans"}</p>
        </div>
        <div>
          <p className="text-sm text-red-700">Behind by</p>
          <p className="text-xl font-bold text-red-800">{formatMoney(arrears)}</p>
        </div>
        <div>
          <p className="text-sm text-red-700">Unpaid late fees</p>
          <p className="text-xl font-bold text-red-800">{formatMoney(lateFees)}</p>
        </div>
      </div>
      <Link
        to="/overdue"
        className="px-4 py-2.5 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700"
      >
        See who to call →
      </Link>
    </div>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const summary = useFetch("/dashboard/summary");
  const recent = useFetch("/dashboard/recent-repayments?limit=10");

  const isAdmin = user.role === "admin";
  const firstName = user.full_name.split(" ")[0];

  if (summary.loading) {
    return <p className="text-slate-500">Loading dashboard...</p>;
  }

  if (summary.error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{summary.error}</p>
    );
  }

  const s = summary.data;

  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 text-2xl font-bold text-navy-950">Welcome back, {firstName}</h1>
      <p className="mb-8 text-slate-500">Here's what's happening today.</p>

      <h2 className="mb-3 text-lg font-semibold text-navy-950">What needs doing</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <TaskCard to="/borrowers?kyc=pending" count={s.kyc_pending} label="Waiting for KYC" hint="Borrowers whose details need checking" highlight />
        <TaskCard
          to="/loans?status=pending"
          count={s.loans_pending}
          label="Loans to approve"
          hint={isAdmin ? "Applications waiting for your decision" : "Waiting for an admin to decide"}
          highlight={isAdmin}
        />
        <TaskCard to="/loans?status=approved" count={s.loans_approved} label="Ready to pay out" hint="Approved, waiting for the borrower to collect" highlight />
        <TaskCard to="/loans?status=active" count={s.loans_active} label="Active loans" hint="Paid out and being repaid" />
      </div>

      {/* NEW: overdue loans (?? 0 keeps the page working if the backend is an older version) */}
      <OverdueCard
        count={s.loans_overdue ?? 0}
        arrears={s.overdue_arrears ?? 0}
        lateFees={s.late_fees_outstanding ?? 0}
      />

      <h2 className="mb-3 text-lg font-semibold text-navy-950">Money</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <MoneyCard label="Collected today" value={s.collected_today} hint="Repayments since midnight" />
        <MoneyCard label="Collected this month" value={s.collected_this_month} hint="Repayments since the 1st" />
        <MoneyCard label="Outstanding balance" value={s.outstanding_balance} hint="Still owed on active loans, incl. late fees" />
        <MoneyCard label="Total paid out" value={s.disbursed_total} hint="Principal of every loan disbursed" />
      </div>

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-6 pb-4">
          <h2 className="text-lg font-semibold text-navy-950">Recent repayments</h2>
          <Link to="/repayments" className="text-sm font-semibold text-violet-700 hover:underline">
            View all repayments →
          </Link>
        </div>

        {recent.loading && <p className="px-6 pb-6 text-slate-500">Loading...</p>}
        {recent.error && <p className="px-6 pb-6 text-red-700">{recent.error}</p>}

        {recent.data && recent.data.length === 0 && (
          <p className="px-6 pb-6 text-slate-500">No repayments recorded yet.</p>
        )}

        {recent.data && recent.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-y border-slate-200">
                  <th className="px-6 py-3 font-medium">Date</th>
                  <th className="px-6 py-3 font-medium">Borrower</th>
                  <th className="px-6 py-3 font-medium">Amount</th>
                  <th className="px-6 py-3 font-medium">Method</th>
                  <th className="px-6 py-3 font-medium">Reference</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {recent.data.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-6 py-3 whitespace-nowrap">{formatDate(p.paid_at)}</td>
                    <td className="px-6 py-3 whitespace-nowrap">
                      <Link to={`/borrowers/${p.borrower_id}`} className="hover:text-violet-700 hover:underline">
                        {p.borrower_name}
                      </Link>
                    </td>
                    <td className="px-6 py-3 font-semibold text-navy-950 whitespace-nowrap">{formatMoney(p.amount)}</td>
                    <td className="px-6 py-3">{METHOD_NAMES[p.method] || p.method}</td>
                    <td className="px-6 py-3 font-mono text-sm">{p.reference}</td>
                    <td className="px-6 py-3 text-right">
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
      </section>
    </div>
  );
}

export default DashboardPage;