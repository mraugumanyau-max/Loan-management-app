import { useState } from "react";
import { Link, useParams } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import AgreementDocument from "../components/AgreementDocument";
import useFetch from "../hooks/useFetch";

function LoanAgreementPage() {
  const { loanId } = useParams();
  const { token } = useAuth();
  const agreement = useFetch(`/loans/${loanId}/agreement`);

  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function recordSigned() {
    if (!window.confirm("Confirm that the borrower has signed the printed agreement?")) return;
    setError("");
    setBusy(true);
    try {
      await apiRequest(`/loans/${loanId}/agreement/accept-in-office`, token, {
        method: "POST",
        body: { accepted: true },
      });
      setSuccess("Signed agreement recorded. The loan can now be paid out.");
      agreement.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const backLink = (
    <Link to={`/loans/${loanId}`} className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline print:hidden">
      ← Back to loan #{loanId}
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
        <h1 className="text-2xl font-bold text-navy-950">Loan agreement · Loan #{a.loan_id}</h1>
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
          No signed agreement is on record. This loan was paid out before agreements were introduced.
        </p>
      )}

      {a.can_accept && (
        <p className="mb-4 px-4 py-3 text-sm text-amber-800 bg-amber-50 rounded-xl print:hidden">
          ⚠ Not accepted yet. The borrower can accept it online from their account, or print it, have them sign it here
          and record it below.
        </p>
      )}

      <AgreementDocument agreement={a} />

      {/* ===== Record a signed paper copy ===== */}
      {a.can_accept && (
        <section className="mt-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm print:hidden">
          <h2 className="mb-3 text-lg font-semibold text-navy-950">Signed in the office</h2>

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
              The borrower has signed the printed agreement in front of me, and I checked their national ID. I will keep
              the signed copy on file.
            </span>
          </label>

          <button
            type="button"
            disabled={!ticked || busy}
            onClick={recordSigned}
            className="px-5 py-2.5 text-sm font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? "Saving..." : "Record signed agreement"}
          </button>
        </section>
      )}
    </div>
  );
}

export default LoanAgreementPage;