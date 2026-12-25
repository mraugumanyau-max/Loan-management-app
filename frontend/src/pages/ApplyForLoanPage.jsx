import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatMoney } from "../utils/format";

// An ESTIMATE only, to help the borrower choose.
// The real figures are calculated by the backend (with Decimal) when they apply.
function estimate(amount, product) {
  const principal = Number(amount);
  const rate = Number(product.monthly_interest_rate) / 100;
  const interest = Math.round(principal * rate * product.term_months * 100) / 100;
  const total = principal + interest;
  const monthly = Math.round((total / product.term_months) * 100) / 100;
  return { interest, total, monthly };
}

// A whole number, or with up to 2 decimals: "250" or "250.50" (not "250.555" or "abc")
const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;

const buttonClass =
  "inline-block px-5 py-2.5 font-semibold text-white rounded-xl cursor-pointer " +
  "bg-linear-to-br from-navy-700 to-violet-600 shadow-md shadow-violet-900/20 " +
  "transition hover:-translate-y-px hover:shadow-lg " +
  "disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0";

function ApplyForLoanPage() {
  const { token } = useAuth();
  const navigate = useNavigate(); // lets us move to another page from code

  const profile = useFetch("/me/profile"); // to check KYC
  const products = useFetch("/me/loan-products"); // only active products

  const [productId, setProductId] = useState(null); // which card is chosen
  const [amount, setAmount] = useState(""); // what's typed in the amount box
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // ===== Loading / errors =====
  if (profile.loading || products.loading) {
    return <p className="text-slate-500">Loading...</p>;
  }

  if (profile.error || products.error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
        {profile.error || products.error}
      </p>
    );
  }

  // ===== Not verified yet → explain, no form =====
  if (profile.data.kyc_status !== "verified") {
    return (
      <div className="max-w-2xl">
        <h1 className="mb-6 text-2xl font-bold text-navy-950">Apply for a loan</h1>
        <div className="p-6 bg-amber-50 border border-amber-300 rounded-2xl">
          <h2 className="mb-1 text-lg font-semibold text-navy-950">
            You can't apply just yet
          </h2>
          <p className="mb-4 text-slate-700">
            Our staff need to verify your details before you can apply for a loan.
          </p>
          <Link to="/my-profile" className="font-semibold text-violet-700 hover:underline">
            Check your verification status →
          </Link>
        </div>
      </div>
    );
  }

  // ===== The form =====
  const selected = products.data.find((p) => p.id === productId);
  const amountLooksValid = AMOUNT_PATTERN.test(amount);
  const amountInRange =
    selected &&
    amountLooksValid &&
    Number(amount) >= Number(selected.min_amount) &&
    Number(amount) <= Number(selected.max_amount);

  // Only show an estimate when we have a product AND a valid amount
  const preview = amountInRange ? estimate(amount, selected) : null;

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    // Friendly checks first (the backend checks all of these again)
    if (!selected) {
      setError("Please choose a loan product.");
      return;
    }
    if (!amountLooksValid) {
      setError("Please enter a valid amount, for example 250 or 250.50.");
      return;
    }
    if (!amountInRange) {
      setError(
        `For ${selected.name}, the amount must be between ` +
          `${formatMoney(selected.min_amount)} and ${formatMoney(selected.max_amount)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      // POST /me/loans with { loan_product_id, principal }
      const loan = await apiRequest("/me/loans", token, {
        method: "POST",
        // Send the amount as TEXT (e.g. "250.50"), so it stays exact
        body: { loan_product_id: selected.id, principal: amount },
      });

      // Success → open the new loan's page
      navigate(`/my-loans/${loan.id}`);
    } catch (err) {
      // e.g. "This borrower already has a pending loan application"
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-4xl">
      <h1 className="mb-6 text-2xl font-bold text-navy-950">Apply for a loan</h1>

      {products.data.length === 0 ? (
        <p className="text-slate-500">No loan products are available right now. Please check again later.</p>
      ) : (
        <>
          {/* ===== Step 1: choose a product ===== */}
          <h2 className="mb-3 text-lg font-semibold text-navy-950">1. Choose a loan</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {products.data.map((product) => {
              const isSelected = product.id === productId;
              return (
                <label
                  key={product.id}
                  className={`block p-5 border-2 rounded-2xl cursor-pointer transition has-focus-visible:ring-4 has-focus-visible:ring-violet-300 ${
                    isSelected
                      ? "border-violet-600 bg-violet-50"
                      : "border-slate-200 bg-white hover:border-violet-300"
                  }`}
                >
                  {/* The real radio button is hidden; the whole card acts as the button */}
                  <input
                    type="radio"
                    name="product"
                    value={product.id}
                    checked={isSelected}
                    onChange={() => setProductId(product.id)}
                    className="sr-only"
                  />

                  <div className="flex items-start justify-between gap-3 mb-1">
                    <span className="text-lg font-semibold text-navy-950">{product.name}</span>
                    {isSelected && (
                      <span className="px-2 py-0.5 text-xs font-semibold text-white bg-violet-600 rounded-full">
                        Selected
                      </span>
                    )}
                  </div>

                  {product.description && (
                    <p className="mb-3 text-sm text-slate-600">{product.description}</p>
                  )}

                  <ul className="space-y-1 text-sm text-slate-700">
                    <li>
                      <span className="font-semibold">{product.monthly_interest_rate}%</span> interest per month
                    </li>
                    <li>
                      Repay over{" "}
                      <span className="font-semibold">
                        {product.term_months} {product.term_months === 1 ? "month" : "months"}
                      </span>
                    </li>
                    <li>
                      Borrow{" "}
                      <span className="font-semibold">
                        {formatMoney(product.min_amount)} – {formatMoney(product.max_amount)}
                      </span>
                    </li>
                  </ul>
                </label>
              );
            })}
          </div>

          {/* ===== Step 2: the amount ===== */}
          <h2 className="mb-3 text-lg font-semibold text-navy-950">2. How much do you need?</h2>

          <div className="max-w-sm mb-6">
            <label htmlFor="amount" className="block mb-2 text-sm font-semibold text-slate-700">
              Amount (USD)
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">$</span>
              <input
                id="amount"
                type="text"
                inputMode="decimal" // shows a number keypad on phones
                value={amount}
                onChange={(event) => setAmount(event.target.value.trim())}
                placeholder="0.00"
                className="w-full py-3 pl-8 pr-3.5 text-base text-navy-950 bg-white border-[1.5px] border-slate-300 rounded-xl outline-none transition hover:border-slate-400 focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15"
              />
            </div>
            <p className="mt-1.5 text-sm text-slate-500">
              {selected
                ? `Between ${formatMoney(selected.min_amount)} and ${formatMoney(selected.max_amount)}`
                : "Choose a loan first to see the allowed amounts"}
            </p>
          </div>

          {/* ===== Estimate ===== */}
          {preview && (
            <section className="mb-6 p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
              <h2 className="mb-3 text-lg font-semibold text-navy-950">Estimate</h2>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <dt className="text-sm text-slate-500">Interest</dt>
                  <dd className="font-semibold text-navy-950">{formatMoney(preview.interest)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Total to repay</dt>
                  <dd className="font-semibold text-navy-950">{formatMoney(preview.total)}</dd>
                </div>
                <div>
                  <dt className="text-sm text-slate-500">Monthly payment</dt>
                  <dd className="font-semibold text-navy-950">{formatMoney(preview.monthly)}</dd>
                </div>
              </dl>
              <p className="mt-3 text-xs text-slate-500">
                This is an estimate. The final figures are confirmed when your application is created.
              </p>
            </section>
          )}

          {error && (
            <div role="alert" className="mb-6 px-3.5 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
              {error}
            </div>
          )}

          <button type="submit" disabled={submitting} className={buttonClass}>
            {submitting ? "Sending your application..." : "Apply for this loan"}
          </button>
        </>
      )}
    </form>
  );
}

export default ApplyForLoanPage;