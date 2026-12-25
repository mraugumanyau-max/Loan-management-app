import { Link } from "react-router";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatMoney } from "../utils/format";

// A "to do" card: a big number, a label, and a link to the matching list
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

// A money card
function MoneyCard({ label, value, hint }) {
  return (
    <div className="p-5 text-white rounded-2xl shadow-sm bg-linear-to-br from-navy-800 to-violet-800">
      <p className="text-sm text-indigo-100/80">{label}</p>
      <p className="mt-1 text-2xl font-bold">{formatMoney(value)}</p>
      <p className="mt-1 text-xs text-indigo-100/70">{hint}</p>
    </div>
  );
}

function DashboardPage() {
  const { user } = useAuth();
  const { data: summary, error, loading } = useFetch("/dashboard/summary");

  const isAdmin = user.role === "admin";
  const firstName = user.full_name.split(" ")[0]; // "Augustine Manyau" → "Augustine"

  if (loading) {
    return <p className="text-slate-500">Loading dashboard...</p>;
  }

  if (error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{error}</p>
    );
  }

  return (
    <div className="max-w-6xl">
      <h1 className="mb-1 text-2xl font-bold text-navy-950">Welcome back, {firstName}</h1>
      <p className="mb-8 text-slate-500">Here's what's happening today.</p>

      {/* ===== What needs doing ===== */}
      <h2 className="mb-3 text-lg font-semibold text-navy-950">What needs doing</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <TaskCard
          to="/borrowers?kyc=pending"
          count={summary.kyc_pending}
          label="Waiting for KYC"
          hint="Borrowers whose details need checking"
          highlight
        />
        <TaskCard
          to="/loans?status=pending"
          count={summary.loans_pending}
          label="Loans to approve"
          hint={isAdmin ? "Applications waiting for your decision" : "Waiting for an admin to decide"}
          highlight={isAdmin} // only urgent for admins, who can act on it
        />
        <TaskCard
          to="/loans?status=approved"
          count={summary.loans_approved}
          label="Ready to pay out"
          hint="Approved, waiting for the borrower to collect"
          highlight
        />
        <TaskCard
          to="/loans?status=active"
          count={summary.loans_active}
          label="Active loans"
          hint="Paid out and being repaid"
        />
      </div>

      {/* ===== Money ===== */}
      <h2 className="mb-3 text-lg font-semibold text-navy-950">Money</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MoneyCard
          label="Outstanding balance"
          value={summary.outstanding_balance}
          hint="Still owed on active loans"
        />
        <MoneyCard
          label="Total paid out"
          value={summary.disbursed_total}
          hint="Principal of every loan disbursed"
        />
        <MoneyCard
          label="Collected this month"
          value={summary.collected_this_month}
          hint="Repayments received since the 1st"
        />
      </div>
    </div>
  );
}

export default DashboardPage;