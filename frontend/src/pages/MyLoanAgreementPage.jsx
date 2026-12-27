import { useState } from "react";
import { Link, useParams } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import AgreementDocument from "../components/AgreementDocument";
import useFetch from "../hooks/useFetch";

function MyLoanAgreementPage() {
  const { loanId } = useParams();
  const { token } = useAuth();
  const agreement = useFetch(`/me/loans/${loanId}/agreement`);

  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function accept() {
    setError("");
    setBusy(true);
    try {
      await apiRequest(`/me/loans/${loanId}/agreement/accept`, token, {
        method: "POST",
        body: { accepted: true },
      });
      setSuccess("Thank you! Your agreement has been accepted. You can now collect your cash at the office.");
      agreement.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const backLink = (
    <Link to={`/my-loans/${loanId}`} className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline print:hidden">
      ← Back to my loan
    </Link>
  );

  if (agreement.loading) return <p className="text-slate-500">Loading agreement...</p>;

  if (agreement.error) {
    return (
      <div>
        {backLink}
        <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{agreement.error}</p>
      </div>
    );
  }

  const a = agreement.data;

  return (
    <div className="max-w-3xl">
      {backLink}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 print:hidden">
        <h1 className="text-2xl font-bold text-navy-950">Loan agreement</h1>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 text-sm font-semibold text-slate-600 bg-white border-[1.5px] border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50"
        >
          🖨 Print
        </button>
      </div>

      {success && (
        <div role="status" className="mb-4 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg print:hidden">
          {success}
        </div>
      )}

      {!a.is_accepted && !a.can_accept && (
        <p className="mb-4 px-4 py-3 text-sm text-slate-600 bg-slate-50 rounded-xl print:hidden">
          No signed agreement is on record. This loan was paid out before online agreements were introduced.
        </p>
      )}

      <AgreementDocument agreement={a} />

      {/* ===== Accept (only for approved loans not yet accepted) ===== */}
      {a.can_accept && (
        <section className="mt-6 p-6 bg-white border border-violet-300 rounded-2xl shadow-sm ring-2 ring-violet-100 print:hidden">
          <h2 className="mb-3 text-lg font-semibold text-navy-950">Accept this agreement</h2>

          {error && (
            <p role="alert" className="mb-3 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
              {error}
            </p>
          )}

          <label className="flex items-start gap-3 mb-4 cursor-pointer">
            <input
              type="checkbox"
              checked={ticked}
              onChange={(event) => setTicked(event.target.checked)}
              className="w-5 h-5 mt-0.5 accent-violet-600"
            />
            <span className="text-slate-700">
              I have read and understood this agreement, including the interest, the repayment dates and the
              late fee, and I agree to its terms.
            </span>
          </label>

          <button
            type="button"
            disabled={!ticked || busy}
            onClick={accept}
            className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? "Saving..." : "I accept"}
          </button>
        </section>
      )}
    </div>
  );
}

export default MyLoanAgreementPage;