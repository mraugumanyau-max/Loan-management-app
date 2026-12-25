import { Link } from "react-router";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

// A short explanation under each loan, depending on its status
const STATUS_HINTS = {
  pending: "Waiting for approval by our staff.",
  approved: "Approved! Please collect your cash at the office. Bring your national ID.",
  rejected: "This application was not approved.",
  active: "Paid out. Please make your monthly repayments on time.",
  closed: "Fully repaid. Thank you!",
};

// The purple button style (used for the "Apply" links)
const buttonClass =
  "inline-block px-5 py-2.5 font-semibold text-white rounded-xl " +
  "bg-linear-to-br from-navy-700 to-violet-600 shadow-md shadow-violet-900/20 " +
  "transition hover:-translate-y-px hover:shadow-lg";

function MyLoansPage() {
  // Two requests at the same time: my loans, and the products (for their names)
  const loans = useFetch("/me/loans");
  const products = useFetch("/me/loan-products");

  if (loans.loading) {
    return <p className="text-slate-500">Loading your loans...</p>;
  }

  if (loans.error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
        {loans.error}
      </p>
    );
  }

  // Build a lookup: product id → product name, e.g. { 2: "Civil Servant Loan" }
  const productNames = {};
  for (const product of products.data || []) {
    productNames[product.id] = product.name;
  }

  return (
    <div className="max-w-4xl">
      {/* Title + Apply button on one line (they wrap on small screens) */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-navy-950">My loans</h1>
        <Link to="/apply" className={buttonClass}>
          Apply for a loan
        </Link>
      </div>

      {loans.data.length === 0 ? (
        // ===== No loans yet =====
        <div className="p-10 text-center bg-white border border-dashed border-slate-300 rounded-2xl">
          <p className="mb-1 text-lg font-semibold text-navy-950">You don't have any loans yet</p>
          <p className="mb-5 text-slate-500">When you apply for a loan, it will appear here.</p>
          <Link to="/apply" className={buttonClass}>
            Apply for your first loan
          </Link>
        </div>
      ) : (
        // ===== One card per loan =====
        <ul className="grid gap-4">
          {loans.data.map((loan) => (
            <li key={loan.id}>
              <Link
                to={`/my-loans/${loan.id}`}
                className="block p-5 bg-white border border-slate-200 rounded-2xl shadow-sm transition hover:border-violet-300 hover:shadow-md"
              >
                {/* Top row: product name + status */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-500">
                      Loan #{loan.id} · Applied {formatDate(loan.created_at)}
                    </p>
                    <p className="text-lg font-semibold text-navy-950">
                      {/* Inactive products aren't in the list, so show the number instead */}
                      {productNames[loan.loan_product_id] || `Product #${loan.loan_product_id}`}
                    </p>
                  </div>
                  <StatusBadge status={loan.status} />
                </div>

                {/* The amounts */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-4">
                  <div>
                    <dt className="text-sm text-slate-500">Borrowed</dt>
                    <dd className="font-semibold text-navy-950">{formatMoney(loan.principal)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate-500">Total to repay</dt>
                    <dd className="font-semibold text-navy-950">{formatMoney(loan.total_repayable)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate-500">Monthly payment</dt>
                    <dd className="font-semibold text-navy-950">{formatMoney(loan.monthly_installment)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate-500">Term</dt>
                    <dd className="font-semibold text-navy-950">
                      {loan.term_months} {loan.term_months === 1 ? "month" : "months"}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-sm text-slate-600">{STATUS_HINTS[loan.status]}</p>

                {/* Only for rejected loans: the reason */}
                {loan.rejection_reason && (
                  <p className="mt-1 text-sm text-red-700">Reason: {loan.rejection_reason}</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default MyLoansPage;