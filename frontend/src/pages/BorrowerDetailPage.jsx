import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

const buttonBase =
  "px-4 py-2.5 text-sm font-semibold rounded-xl cursor-pointer transition " +
  "disabled:opacity-60 disabled:cursor-wait";

// One label + value
function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="font-medium text-navy-950">{children}</dd>
    </div>
  );
}

function BorrowerDetailPage() {
  const { borrowerId } = useParams(); // from /borrowers/:borrowerId
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const borrower = useFetch(`/borrowers/${borrowerId}`);
  const loans = useFetch(`/loans?borrower_id=${borrowerId}&limit=100`);
  const products = useFetch("/loan-products?active_only=false"); // for product names

  // KYC panel: "idle" = showing the buttons, "rejecting" = showing the reason box
  const [kycMode, setKycMode] = useState("idle");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false); // true while a request is being sent
  const [actionError, setActionError] = useState("");

  const backLink = (
    <Link to="/borrowers" className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline">
      ← Back to borrowers
    </Link>
  );

  if (borrower.loading) {
    return <p className="text-slate-500">Loading borrower...</p>;
  }

  if (borrower.error) {
    return (
      <div>
        {backLink}
        <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {borrower.error}
        </p>
      </div>
    );
  }

  const b = borrower.data;
  const fullName = `${b.first_name} ${b.surname}`;

  // Product id → name lookup
  const productNames = {};
  for (const product of products.data || []) {
    productNames[product.id] = product.name;
  }

  // Sends a KYC decision, then reloads the borrower so the page shows the new status
  async function decideKyc(decision) {
    setActionError("");

    if (decision === "rejected" && reason.trim().length < 3) {
      setActionError("Please give a reason (at least 3 characters). The borrower will see it.");
      return;
    }

    setBusy(true);
    try {
      await apiRequest(`/borrowers/${borrowerId}/kyc`, token, {
        method: "POST",
        body: decision === "rejected" ? { decision, reason: reason.trim() } : { decision },
      });
      setKycMode("idle");
      setReason("");
      borrower.reload(); // fetch the borrower again → new status appears
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Admins only: delete the borrower (the backend refuses if they have loans)
  async function deleteBorrower() {
    const sure = window.confirm(
      `Delete ${fullName}?\n\nThis also deletes their login account and cannot be undone.`
    );
    if (!sure) return;

    setActionError("");
    setBusy(true);
    try {
      await apiRequest(`/borrowers/${borrowerId}`, token, { method: "DELETE" });
      navigate("/borrowers"); // done → back to the list
    } catch (err) {
      setActionError(err.message); // e.g. "This borrower has loans and cannot be deleted"
      setBusy(false);
    }
  }

  return (
    <div className="max-w-5xl">
      {backLink}

      {/* ===== Header ===== */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-navy-950">{fullName}</h1>
        <StatusBadge status={b.kyc_status} />
      </div>

      {actionError && (
        <div role="alert" className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* ===== Personal details (2 columns wide on large screens) ===== */}
        <section className="lg:col-span-2 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-navy-950">Personal details</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            <Detail label="National ID">
              <span className="font-mono">{b.national_id}</span>
            </Detail>
            <Detail label="Phone">{b.phone}</Detail>
            <Detail label="Email">{b.email}</Detail>
            <Detail label="Employer">{b.employer}</Detail>
            <Detail label="Address">{b.address}</Detail>
            <Detail label="Joined">{formatDate(b.created_at)}</Detail>
          </dl>
        </section>

        {/* ===== KYC panel ===== */}
        <section className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
          <h2 className="mb-2 text-lg font-semibold text-navy-950">KYC verification</h2>

          <p className="mb-1 text-sm text-slate-600">
            Status: <StatusBadge status={b.kyc_status} />
          </p>
          {b.kyc_decided_at && (
            <p className="mb-1 text-sm text-slate-500">
              Decided {formatDate(b.kyc_decided_at)} by staff #{b.kyc_decided_by_id}
            </p>
          )}
          {b.kyc_rejection_reason && (
            <p className="mb-1 text-sm text-red-700">Reason: {b.kyc_rejection_reason}</p>
          )}

          <p className="mt-3 mb-4 text-sm text-slate-500">
            Check the national ID, payslip and proof of address before deciding.
          </p>

          {kycMode === "idle" ? (
            <div className="flex flex-wrap gap-2">
              {b.kyc_status !== "verified" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decideKyc("verified")}
                  className={`${buttonBase} text-white bg-emerald-600 hover:bg-emerald-700`}
                >
                  ✓ Verify
                </button>
              )}
              {b.kyc_status !== "rejected" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setKycMode("rejecting");
                    setActionError("");
                  }}
                  className={`${buttonBase} text-red-700 bg-white border-[1.5px] border-red-300 hover:bg-red-50`}
                >
                  ✕ Reject
                </button>
              )}
            </div>
          ) : (
            // ===== The reason box (shown after clicking Reject) =====
            <div>
              <label htmlFor="reason" className="block mb-2 text-sm font-semibold text-slate-700">
                Reason for rejecting <span className="text-red-500">*</span>
              </label>
              <textarea
                id="reason"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Payslip is unreadable"
                className="w-full mb-3 px-3.5 py-3 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 rounded-xl outline-none transition focus:border-violet-600 focus:bg-white focus:ring-4 focus:ring-violet-600/15"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => decideKyc("rejected")}
                  className={`${buttonBase} text-white bg-red-600 hover:bg-red-700`}
                >
                  {busy ? "Saving..." : "Confirm rejection"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setKycMode("idle");
                    setReason("");
                    setActionError("");
                  }}
                  className={`${buttonBase} text-slate-600 bg-white border-[1.5px] border-slate-300 hover:bg-slate-50`}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ===== Their loans ===== */}
      <section className="mb-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        <h2 className="px-6 pt-6 pb-4 text-lg font-semibold text-navy-950">Loans</h2>

        {loans.loading && <p className="px-6 pb-6 text-slate-500">Loading loans...</p>}
        {loans.error && <p className="px-6 pb-6 text-red-700">{loans.error}</p>}

        {loans.data && loans.data.length === 0 && (
          <p className="px-6 pb-6 text-slate-500">This borrower has no loans yet.</p>
        )}

        {loans.data && loans.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-y border-slate-200">
                  <th className="px-6 py-3 font-medium">Loan</th>
                  <th className="px-6 py-3 font-medium">Product</th>
                  <th className="px-6 py-3 font-medium">Amount</th>
                  <th className="px-6 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium">Applied</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {loans.data.map((loan) => (
                  <tr key={loan.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-6 py-3 font-semibold text-navy-950">#{loan.id}</td>
                    <td className="px-6 py-3">
                      {productNames[loan.loan_product_id] || `Product #${loan.loan_product_id}`}
                    </td>
                    <td className="px-6 py-3 whitespace-nowrap">{formatMoney(loan.principal)}</td>
                    <td className="px-6 py-3">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="px-6 py-3 whitespace-nowrap">{formatDate(loan.created_at)}</td>
                    <td className="px-6 py-3 text-right">
                      <Link to={`/loans/${loan.id}`} className="text-sm font-semibold text-violet-700 hover:underline">
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ===== Admin only: delete ===== */}
      {user.role === "admin" && (
        <section className="p-6 bg-white border border-red-200 rounded-2xl">
          <h2 className="mb-1 text-lg font-semibold text-red-800">Danger zone</h2>
          <p className="mb-4 text-sm text-slate-600">
            Deleting removes this borrower and their login account. Borrowers with loans can't be deleted.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={deleteBorrower}
            className={`${buttonBase} text-white bg-red-600 hover:bg-red-700`}
          >
            Delete borrower
          </button>
        </section>
      )}
    </div>
  );
}

export default BorrowerDetailPage;