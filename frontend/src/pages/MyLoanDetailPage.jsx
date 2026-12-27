import { Link, useParams } from "react-router";
import StatusBadge from "../components/StatusBadge";
import LoanSchedule from "../components/LoanSchedule";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

// What happens next, for each status
const STATUS_HINTS = {
  pending: "Your application is waiting for approval by our staff.",
  approved: "Approved! Read and accept your loan agreement below, then collect your cash at the office. Bring your national ID.",
  rejected: "This application was not approved.",
  active: "Your loan has been paid out. Please make your monthly repayments on time.",
  closed: "This loan is fully repaid. Thank you!",
};

// Friendly names for payment methods
const METHOD_NAMES = {
  cash: "Cash",
  ecocash: "EcoCash",
  bank: "Bank transfer",
};

// One label + value inside the summary
function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="font-semibold text-navy-950">{children}</dd>
    </div>
  );
}

function MyLoanDetailPage() {
  // Read the number from the address, e.g. /my-loans/3 → loanId = "3"
  const { loanId } = useParams();

  const loan = useFetch(`/me/loans/${loanId}`);
  const balance = useFetch(`/me/loans/${loanId}/balance`);
  const repayments = useFetch(`/me/loans/${loanId}/repayments`);
  const products = useFetch("/me/loan-products");

  // The loan agreement only exists once the loan is approved
  const agreementPath =
    loan.data && ["approved", "active", "closed"].includes(loan.data.status)
      ? `/me/loans/${loanId}/agreement`
      : null;
  const agreement = useFetch(agreementPath);

  const backLink = (
    <Link to="/my-loans" className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline">
      ← Back to my loans
    </Link>
  );

  if (loan.loading) {
    return <p className="text-slate-500">Loading your loan...</p>;
  }

  // e.g. "Loan not found" if it isn't yours (the backend's ownership check)
  if (loan.error) {
    return (
      <div>
        {backLink}
        <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {loan.error}
        </p>
      </div>
    );
  }

  const data = loan.data;

  // The product's name (inactive products aren't in the list → show the number)
  const product = (products.data || []).find((p) => p.id === data.loan_product_id);
  const productName = product ? product.name : `Product #${data.loan_product_id}`;

  // Only active or closed loans have been paid out, so only they have repayments
  const hasRepayments = data.status === "active" || data.status === "closed";

  // Progress bar (display only; the total includes any late fees)
  let percentPaid = 0;
  let totalOwed = 0;
  if (balance.data) {
    const paid = Number(balance.data.total_paid);
    totalOwed = Number(balance.data.total_owed ?? balance.data.total_repayable);
    percentPaid = totalOwed > 0 ? Math.min(100, Math.round((paid / totalOwed) * 100)) : 0;
  }

  const a = agreement.data;

  return (
    <div className="max-w-4xl">
      {backLink}

      {/* ===== Header ===== */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
        <div>
          <p className="text-sm text-slate-500">
            Loan #{data.id} · Applied {formatDate(data.created_at)}
          </p>
          <h1 className="text-2xl font-bold text-navy-950">{productName}</h1>
        </div>
        <StatusBadge status={data.status} />
      </div>
      <p className="mb-6 text-slate-600">{STATUS_HINTS[data.status]}</p>

      {data.rejection_reason && (
        <p className="mb-6 px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          <span className="font-semibold">Reason:</span> {data.rejection_reason}
        </p>
      )}

      {/* ===== Loan agreement ===== */}
      {a && a.can_accept && (
        <section className="flex flex-wrap items-center justify-between gap-4 mb-6 p-6 bg-violet-50 border border-violet-300 rounded-2xl ring-2 ring-violet-100">
          <div>
            <h2 className="text-lg font-semibold text-navy-950">Your loan agreement is ready</h2>
            <p className="text-slate-600">Please read and accept it before you collect your cash.</p>
          </div>
          <Link
            to={`/my-loans/${loanId}/agreement`}
            className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg"
          >
            Read and accept →
          </Link>
        </section>
      )}
      {a && a.is_accepted && (
        <p className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-xl">
          ✓ You accepted your loan agreement on <span className="font-semibold">{formatDate(a.accepted_at)}</span>.{" "}
          <Link to={`/my-loans/${loanId}/agreement`} className="font-semibold underline">
            View agreement
          </Link>
        </p>
      )}

      {/* ===== Repayment progress (only once paid out) ===== */}
      {hasRepayments && balance.data && (
        <section className="mb-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-navy-950">Repayment progress</h2>

          <div className="flex flex-wrap items-end justify-between gap-2 mb-2">
            <p className="text-slate-600">
              Paid <span className="font-semibold text-navy-950">{formatMoney(balance.data.total_paid)}</span>{" "}
              of {formatMoney(totalOwed)}
              {Number(balance.data.late_fees) > 0 && (
                <span className="text-sm text-red-700">
                  {" "}(includes {formatMoney(balance.data.late_fees)} late fees)
                </span>
              )}
            </p>
            <p className="text-lg font-bold text-navy-950">
              {formatMoney(balance.data.balance)} left
            </p>
          </div>

          <div className="h-3 overflow-hidden bg-slate-200 rounded-full">
            <div
              className="h-full bg-linear-to-r from-navy-700 to-violet-600 rounded-full transition-all"
              style={{ width: `${percentPaid}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-slate-500">{percentPaid}% repaid</p>
        </section>
      )}

      {/* ===== Repayment schedule (only once paid out) ===== */}
      {hasRepayments && <LoanSchedule path={`/me/loans/${loanId}/schedule`} />}

      {/* ===== Summary ===== */}
      <section className="mb-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-navy-950">Loan summary</h2>

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4">
          <Detail label="Borrowed">{formatMoney(data.principal)}</Detail>
          <Detail label="Interest">{formatMoney(data.interest_amount)}</Detail>
          <Detail label="Total to repay">{formatMoney(data.total_repayable)}</Detail>
          <Detail label="Monthly payment">{formatMoney(data.monthly_installment)}</Detail>
          <Detail label="Term">
            {data.term_months} {data.term_months === 1 ? "month" : "months"}
          </Detail>
          <Detail label="Interest rate">{data.monthly_interest_rate}% per month</Detail>
          {data.disbursed_at && (
            <Detail label="Paid out">
              {formatDate(data.disbursed_at)}
              {data.disbursement_method && ` · ${METHOD_NAMES[data.disbursement_method] || data.disbursement_method}`}
            </Detail>
          )}
        </dl>
      </section>

      {/* ===== Payment history (only once paid out) ===== */}
      {hasRepayments && (
        <section className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-navy-950">Payment history</h2>

          {repayments.loading && <p className="text-slate-500">Loading payments...</p>}

          {repayments.data && repayments.data.length === 0 && (
            <p className="text-slate-500">No payments recorded yet.</p>
          )}

          {repayments.data && repayments.data.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-sm text-slate-500 border-b border-slate-200">
                    <th className="py-2 pr-4 font-medium">Date</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Method</th>
                    <th className="py-2 font-medium">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {repayments.data.map((payment) => (
                    <tr key={payment.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-4">{formatDate(payment.paid_at)}</td>
                      <td className="py-3 pr-4 font-semibold text-navy-950">{formatMoney(payment.amount)}</td>
                      <td className="py-3 pr-4">{METHOD_NAMES[payment.method] || payment.method}</td>
                      <td className="py-3 font-mono text-sm">{payment.reference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-6 text-sm text-slate-500">
            Pay at our office in cash, or by EcoCash or bank transfer. Always keep your receipt or
            transaction reference.
          </p>
        </section>
      )}
    </div>
  );
}

export default MyLoanDetailPage;