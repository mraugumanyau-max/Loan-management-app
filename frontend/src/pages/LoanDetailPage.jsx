import { useState } from "react";
import { Link, useParams } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import StatusBadge from "../components/StatusBadge";
import LoanSchedule from "../components/LoanSchedule";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney, maskNationalId } from "../utils/format";

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "ecocash", label: "EcoCash" },
  { value: "bank", label: "Bank transfer" },
];
const METHOD_NAMES = { cash: "Cash", ecocash: "EcoCash", bank: "Bank transfer" };

// "250" or "250.50", but not "250.555" or "abc"
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

const buttonBase =
  "px-4 py-2.5 text-sm font-semibold rounded-xl cursor-pointer transition " +
  "disabled:opacity-60 disabled:cursor-wait";
const primaryButton = `${buttonBase} text-white bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg`;
const greenButton = `${buttonBase} text-white bg-emerald-600 hover:bg-emerald-700`;
const redButton = `${buttonBase} text-white bg-red-600 hover:bg-red-700`;
const outlineButton = `${buttonBase} text-slate-600 bg-white border-[1.5px] border-slate-300 hover:bg-slate-50`;

// ===== Small building blocks =====

function Card({ title, children, className = "" }) {
  return (
    <section className={`p-6 bg-white border border-slate-200 rounded-2xl shadow-sm ${className}`}>
      <h2 className="mb-4 text-lg font-semibold text-navy-950">{title}</h2>
      {children}
    </section>
  );
}

function Detail({ label, children }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="font-semibold text-navy-950">{children}</dd>
    </div>
  );
}

// A grey information box
function Note({ children }) {
  return <p className="px-4 py-3 text-sm text-slate-600 bg-slate-50 rounded-xl">{children}</p>;
}

function Label({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="block mb-1.5 text-sm font-semibold text-slate-700">
      {children}
    </label>
  );
}

// ===== The page =====

function LoanDetailPage() {
  const { loanId } = useParams();
  const { token, user } = useAuth();

  const loan = useFetch(`/loans/${loanId}`);
  const balance = useFetch(`/loans/${loanId}/balance`);
  const repayments = useFetch(`/loans/${loanId}/repayments`);
  const products = useFetch("/loan-products?active_only=false");
  // We only know the borrower's id once the loan has loaded
  const borrower = useFetch(loan.data ? `/borrowers/${loan.data.borrower_id}` : null);

  // The loan agreement (exists from approval onwards)
  const agreement = useFetch(
    loan.data && ["approved", "active", "closed"].includes(loan.data.status)
      ? `/loans/${loanId}/agreement`
      : null
  );
  const agreementAccepted = Boolean(agreement.data && agreement.data.is_accepted);

  // Messages after an action
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [success, setSuccess] = useState("");

  // Reject form
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  // Disburse form
  const [disburseMethod, setDisburseMethod] = useState("cash");
  const [disburseRef, setDisburseRef] = useState("");

  // Payment form
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payRef, setPayRef] = useState("");

  const backLink = (
    <Link to="/loans" className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline">
      ← Back to loans
    </Link>
  );

  if (loan.loading) {
    return <p className="text-slate-500">Loading loan...</p>;
  }

  if (loan.error) {
    return (
      <div>
        {backLink}
        <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{loan.error}</p>
      </div>
    );
  }

  const l = loan.data;
  const b = borrower.data;

  const product = (products.data || []).find((p) => p.id === l.loan_product_id);
  const productName = product ? product.name : `Product #${l.loan_product_id}`;

  const isAdmin = user.role === "admin";
  const capturedByMe = l.created_by_id === user.id;
  const approvedByMe = l.decided_by_id === user.id;
  const paidOut = l.status === "active" || l.status === "closed";

  // Who captured it: the borrower online, or a staff member?
  function whoCaptured() {
    if (b && l.created_by_id === b.user_id) return "the borrower (online)";
    return `staff #${l.created_by_id}`;
  }

  // ===== Running an action =====

  // Sends a POST, shows a message, and reloads everything from the backend
  async function runAction(path, body, successMessage) {
    setActionError("");
    setSuccess("");
    setBusy(true);
    try {
      await apiRequest(path, token, { method: "POST", body });
      setSuccess(successMessage);
      loan.reload();
      balance.reload();
      repayments.reload();
      return true;
    } catch (err) {
      setActionError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function approve() {
    if (!window.confirm(`Approve loan #${l.id} for ${formatMoney(l.principal)}?`)) return;
    await runAction(
      `/loans/${l.id}/approve`,
      undefined,
      "Loan approved. The borrower must now accept the loan agreement."
    );
  }

  async function reject() {
    if (reason.trim().length < 3) {
      setActionError("Please give a reason (at least 3 characters).");
      return;
    }
    const ok = await runAction(`/loans/${l.id}/reject`, { reason: reason.trim() }, "Loan rejected.");
    if (ok) {
      setRejecting(false);
      setReason("");
    }
  }

  async function disburse() {
    if (disburseRef.trim().length < 3) {
      setActionError("Please enter the receipt number or transaction ID (at least 3 characters).");
      return;
    }
    const sure = window.confirm(
      `Pay out ${formatMoney(l.principal)} by ${METHOD_NAMES[disburseMethod]}?\n\n` +
        "Only confirm AFTER the money has actually been handed over or sent."
    );
    if (!sure) return;

    const ok = await runAction(
      `/loans/${l.id}/disburse`,
      { method: disburseMethod, reference: disburseRef.trim() },
      "Loan paid out. It is now active."
    );
    if (ok) setDisburseRef("");
  }

  async function recordPayment() {
    if (!AMOUNT_PATTERN.test(payAmount) || Number(payAmount) <= 0) {
      setActionError("Please enter a valid amount, for example 50 or 50.25.");
      return;
    }
    if (payRef.trim().length < 3) {
      setActionError("Please enter the receipt number or transaction ID (at least 3 characters).");
      return;
    }
    const sure = window.confirm(
      `Record a payment of ${formatMoney(payAmount)} by ${METHOD_NAMES[payMethod]} ` +
        `(reference ${payRef.trim()})?`
    );
    if (!sure) return;

    const ok = await runAction(
      `/loans/${l.id}/repayments`,
      { amount: payAmount, method: payMethod, reference: payRef.trim() },
      "Payment recorded."
    );
    if (ok) {
      setPayAmount("");
      setPayRef("");
    }
  }

  // Progress bar (display only; the real numbers come from the backend).
  // The total includes any late fees (total_owed).
  let percentPaid = 0;
  let totalOwed = 0;
  if (balance.data) {
    const paid = Number(balance.data.total_paid);
    totalOwed = Number(balance.data.total_owed ?? balance.data.total_repayable);
    percentPaid = totalOwed > 0 ? Math.min(100, Math.round((paid / totalOwed) * 100)) : 0;
  }

  return (
    <div className="max-w-5xl">
      {backLink}

      {/* ===== Header ===== */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
        <div>
          <p className="text-sm text-slate-500">
            Loan #{l.id} · Applied {formatDate(l.created_at)}
          </p>
          <h1 className="text-2xl font-bold text-navy-950">{productName}</h1>
        </div>
        <StatusBadge status={l.status} />
      </div>

      {/* ===== Messages ===== */}
      {success && (
        <div role="status" className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg">
          {success}
        </div>
      )}
      {actionError && (
        <div role="alert" className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {actionError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* ===== Left: summary (2 columns wide) ===== */}
        <div className="lg:col-span-2 space-y-6">
          <Card title="Loan summary">
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-8 gap-y-4">
              <Detail label="Borrowed">{formatMoney(l.principal)}</Detail>
              <Detail label="Interest">{formatMoney(l.interest_amount)}</Detail>
              <Detail label="Total to repay">{formatMoney(l.total_repayable)}</Detail>
              <Detail label="Monthly payment">{formatMoney(l.monthly_installment)}</Detail>
              <Detail label="Term">
                {l.term_months} {l.term_months === 1 ? "month" : "months"}
              </Detail>
              <Detail label="Interest rate">{l.monthly_interest_rate}% per month</Detail>
            </dl>
          </Card>

          {paidOut && balance.data && (
            <Card title="Repayment progress">
              <div className="flex flex-wrap items-end justify-between gap-2 mb-2">
                <p className="text-slate-600">
                  Paid <span className="font-semibold text-navy-950">{formatMoney(balance.data.total_paid)}</span> of{" "}
                  {formatMoney(totalOwed)} · {balance.data.payments_made}{" "}
                  {balance.data.payments_made === 1 ? "payment" : "payments"}
                  {Number(balance.data.late_fees) > 0 && (
                    <span className="text-sm text-red-700">
                      {" "}(includes {formatMoney(balance.data.late_fees)} late fees)
                    </span>
                  )}
                </p>
                <p className="text-lg font-bold text-navy-950">{formatMoney(balance.data.balance)} left</p>
              </div>
              <div className="h-3 overflow-hidden bg-slate-200 rounded-full">
                <div
                  className="h-full bg-linear-to-r from-navy-700 to-violet-600 rounded-full transition-all"
                  style={{ width: `${percentPaid}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-slate-500">{percentPaid}% repaid</p>
            </Card>
          )}
        </div>

        {/* ===== Right: borrower ===== */}
        <Card title="Borrower">
          {borrower.loading && <p className="text-slate-500">Loading...</p>}
          {b && (
            <div className="space-y-3">
              <Link to={`/borrowers/${b.id}`} className="block text-lg font-semibold text-violet-700 hover:underline">
                {b.first_name} {b.surname}
              </Link>
              <dl className="space-y-2">
                <Detail label="National ID">
                  {/* Masked here. The full ID is only on the borrower's profile. */}
                  <span className="font-mono">{maskNationalId(b.national_id)}</span>
                  <Link
                    to={`/borrowers/${b.id}`}
                    className="ml-2 text-xs font-semibold text-violet-700 hover:underline"
                  >
                    View profile
                  </Link>
                </Detail>
                <Detail label="Phone">{b.phone}</Detail>
                <Detail label="KYC">
                  <StatusBadge status={b.kyc_status} />
                </Detail>
              </dl>
              {b.kyc_status !== "verified" && (l.status === "pending" || l.status === "approved") && (
                <p className="px-3 py-2 text-sm text-amber-800 bg-amber-50 rounded-lg">
                  ⚠ This borrower is not KYC verified. The loan can't be approved until they are.
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* ===== Repayment schedule (only once paid out) =====
          The ?v=... changes after every payment, so the schedule reloads by itself. */}
      {paidOut && (
        <LoanSchedule path={`/loans/${l.id}/schedule?v=${balance.data ? balance.data.total_paid : ""}`} />
      )}

      {/* ===== ACTIONS: depend on the status and on who you are ===== */}

      {/* --- Pending: approve or reject --- */}
      {l.status === "pending" && (
        <Card title="Decision" className="mb-6">
          {!isAdmin && <Note>Waiting for an admin to approve or reject this application.</Note>}

          {isAdmin && capturedByMe && (
            <Note>You captured this loan, so another admin must make the decision (separation of duties).</Note>
          )}

          {isAdmin && !capturedByMe && !rejecting && (
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={approve} className={greenButton}>
                ✓ Approve
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setRejecting(true);
                  setActionError("");
                }}
                className={`${buttonBase} text-red-700 bg-white border-[1.5px] border-red-300 hover:bg-red-50`}
              >
                ✕ Reject
              </button>
            </div>
          )}

          {isAdmin && !capturedByMe && rejecting && (
            <div className="max-w-xl">
              <Label htmlFor="reason">
                Reason for rejecting <span className="text-red-500">*</span>
              </Label>
              <textarea
                id="reason"
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="e.g. Income too low for this amount"
                className={`${inputClass} mb-3`}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={reject} className={redButton}>
                  {busy ? "Saving..." : "Confirm rejection"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setRejecting(false);
                    setReason("");
                  }}
                  className={outlineButton}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* --- Approved: pay out (only after the agreement is accepted) --- */}
      {l.status === "approved" && (
        <Card title="Pay out the loan" className="mb-6">
          {approvedByMe ? (
            <Note>You approved this loan, so someone else must pay it out (separation of duties).</Note>
          ) : !agreementAccepted ? (
            <div className="max-w-xl space-y-3">
              <p className="px-4 py-3 text-sm text-amber-800 bg-amber-50 rounded-xl">
                ⚠ The borrower must accept the loan agreement before the cash is handed over. They can accept it
                online, or sign a printed copy here in the office.
              </p>
              <Link to={`/loans/${l.id}/agreement`} className={`${primaryButton} inline-block`}>
                Open loan agreement →
              </Link>
            </div>
          ) : (
            <div className="max-w-xl space-y-4">
              <p className="px-4 py-3 text-sm text-emerald-800 bg-emerald-50 rounded-xl">
                ✓ Agreement accepted on {formatDate(agreement.data.accepted_at)}{" "}
                {agreement.data.method === "online" ? "(online)" : "(signed in the office)"} ·{" "}
                <Link to={`/loans/${l.id}/agreement`} className="font-semibold underline">
                  View
                </Link>
              </p>
              <Note>
                Hand over {formatMoney(l.principal)} to the borrower, check their national ID, then record it here.
              </Note>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="disburse-method">Paid by</Label>
                  <select
                    id="disburse-method"
                    value={disburseMethod}
                    onChange={(event) => setDisburseMethod(event.target.value)}
                    className={inputClass}
                  >
                    {METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="disburse-ref">Receipt no. / transaction ID</Label>
                  <input
                    id="disburse-ref"
                    value={disburseRef}
                    onChange={(event) => setDisburseRef(event.target.value)}
                    placeholder="e.g. RCPT-0101"
                    className={inputClass}
                  />
                </div>
              </div>
              <button type="button" disabled={busy} onClick={disburse} className={primaryButton}>
                {busy ? "Saving..." : `Confirm pay-out of ${formatMoney(l.principal)}`}
              </button>
            </div>
          )}
        </Card>
      )}

      {/* --- Active: record a payment --- */}
      {l.status === "active" && (
        <Card title="Record a payment" className="mb-6">
          <div className="max-w-2xl space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="pay-amount">Amount (USD)</Label>
                <input
                  id="pay-amount"
                  inputMode="decimal"
                  value={payAmount}
                  onChange={(event) => setPayAmount(event.target.value.trim())}
                  placeholder="0.00"
                  className={inputClass}
                />
                {balance.data && (
                  <button
                    type="button"
                    onClick={() => setPayAmount(balance.data.balance)}
                    className="mt-1 text-xs font-semibold text-violet-700 cursor-pointer hover:underline"
                  >
                    Pay full balance ({formatMoney(balance.data.balance)})
                  </button>
                )}
              </div>
              <div>
                <Label htmlFor="pay-method">Method</Label>
                <select
                  id="pay-method"
                  value={payMethod}
                  onChange={(event) => setPayMethod(event.target.value)}
                  className={inputClass}
                >
                  {METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="pay-ref">Receipt no. / transaction ID</Label>
                <input
                  id="pay-ref"
                  value={payRef}
                  onChange={(event) => setPayRef(event.target.value)}
                  placeholder="e.g. MP241225.0930.X1"
                  className={inputClass}
                />
              </div>
            </div>
            <button type="button" disabled={busy} onClick={recordPayment} className={primaryButton}>
              {busy ? "Saving..." : "Record payment"}
            </button>
          </div>
        </Card>
      )}

      {/* ===== History ===== */}
      <Card title="History" className="mb-6">
        <ul className="space-y-2 text-sm text-slate-700">
          <li>
            📝 Applied on <span className="font-semibold">{formatDate(l.created_at)}</span>, captured by {whoCaptured()}
          </li>
          {l.decided_at && (
            <li>
              {l.status === "rejected" ? "✕ Rejected" : "✓ Approved"} on{" "}
              <span className="font-semibold">{formatDate(l.decided_at)}</span> by staff #{l.decided_by_id}
              {l.rejection_reason && <span className="text-red-700">: {l.rejection_reason}</span>}
            </li>
          )}
          {agreementAccepted && (
            <li>
              📄 Loan agreement accepted on <span className="font-semibold">{formatDate(agreement.data.accepted_at)}</span>{" "}
              {agreement.data.method === "online"
                ? "online by the borrower"
                : `in the office (recorded by staff #${agreement.data.accepted_by_id})`}{" "}
              ·{" "}
              <Link to={`/loans/${l.id}/agreement`} className="font-semibold text-violet-700 hover:underline">
                View
              </Link>
            </li>
          )}
          {l.disbursed_at && (
            <li>
              💵 Paid out on <span className="font-semibold">{formatDate(l.disbursed_at)}</span> by staff #
              {l.disbursed_by_id} · {METHOD_NAMES[l.disbursement_method] || l.disbursement_method} ·{" "}
              <span className="font-mono">{l.disbursement_reference}</span>
            </li>
          )}
          {l.status === "closed" && <li>🎉 Fully repaid</li>}
        </ul>
      </Card>

      {/* ===== Payment history ===== */}
      {paidOut && (
        <Card title="Payments">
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
                    <th className="py-2 pr-4 font-medium">Reference</th>
                    <th className="py-2 font-medium">Recorded by</th>
                  </tr>
                </thead>
                <tbody>
                  {repayments.data.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 pr-4 whitespace-nowrap">{formatDate(p.paid_at)}</td>
                      <td className="py-3 pr-4 font-semibold text-navy-950 whitespace-nowrap">{formatMoney(p.amount)}</td>
                      <td className="py-3 pr-4">{METHOD_NAMES[p.method] || p.method}</td>
                      <td className="py-3 pr-4 font-mono text-sm">{p.reference}</td>
                      <td className="py-3">staff #{p.received_by_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default LoanDetailPage;