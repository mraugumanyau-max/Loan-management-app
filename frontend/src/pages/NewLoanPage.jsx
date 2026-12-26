import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatMoney, maskNationalId } from "../utils/format";

// An ESTIMATE only (the backend calculates the real figures with Decimal)
function estimate(amount, product) {
  const principal = Number(amount);
  const rate = Number(product.monthly_interest_rate) / 100;
  const interest = Math.round(principal * rate * product.term_months * 100) / 100;
  const total = principal + interest;
  const monthly = Math.round((total / product.term_months) * 100) / 100;
  return { interest, total, monthly };
}

const AMOUNT_PATTERN = /^\d+(\.\d{1,2})?$/;
const RESULTS_SHOWN = 20;

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

function Step({ number, title, children }) {
  return (
    <section className="mb-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-navy-950">
        <span className="inline-flex items-center justify-center w-7 h-7 mr-2 text-sm text-white bg-violet-600 rounded-full">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function NewLoanPage() {
  const { token } = useAuth();
  const navigate = useNavigate();

  // Optional: /loans/new?borrower=3 picks borrower 3 in advance
  const [searchParams] = useSearchParams();
  const preselectedId = Number(searchParams.get("borrower")) || null;

  // ===== Borrower =====
  const [chosen, setChosen] = useState(null); // the borrower picked from the search
  const [ignorePreselect, setIgnorePreselect] = useState(false);
  const preselect = useFetch(preselectedId ? `/borrowers/${preselectedId}` : null);

  // The selected borrower: the one picked, or the pre-selected one (if verified)
  const preselected =
    !ignorePreselect && preselect.data && preselect.data.kyc_status === "verified" ? preselect.data : null;
  const selectedBorrower = chosen || preselected;

  // Search on the SERVER: verified borrowers only, 20 at a time
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState("");
  let searchPath = `/borrowers?kyc_status=verified&limit=${RESULTS_SHOWN}`;
  if (query) searchPath += `&search=${encodeURIComponent(query)}`;
  // Don't search once a borrower is selected (null = load nothing)
  const results = useFetch(selectedBorrower ? null : searchPath);

  // ===== Product and amount =====
  const products = useFetch("/loan-products"); // active products only
  const [productId, setProductId] = useState("");
  const [amount, setAmount] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (products.loading) {
    return <p className="text-slate-500">Loading...</p>;
  }
  if (products.error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{products.error}</p>
    );
  }

  const selectedProduct = products.data.find((p) => p.id === Number(productId));
  const amountLooksValid = AMOUNT_PATTERN.test(amount);
  const amountInRange =
    selectedProduct &&
    amountLooksValid &&
    Number(amount) >= Number(selectedProduct.min_amount) &&
    Number(amount) <= Number(selectedProduct.max_amount);
  const preview = amountInRange ? estimate(amount, selectedProduct) : null;

  function handleSearch(event) {
    event.preventDefault();
    setQuery(searchText.trim());
  }

  function changeBorrower() {
    setChosen(null);
    setIgnorePreselect(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!selectedBorrower) {
      setError("Please choose a borrower.");
      return;
    }
    if (!selectedProduct) {
      setError("Please choose a loan product.");
      return;
    }
    if (!amountLooksValid) {
      setError("Please enter a valid amount, for example 250 or 250.50.");
      return;
    }
    if (!amountInRange) {
      setError(
        `For ${selectedProduct.name}, the amount must be between ` +
          `${formatMoney(selectedProduct.min_amount)} and ${formatMoney(selectedProduct.max_amount)}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const loan = await apiRequest("/loans", token, {
        method: "POST",
        body: {
          borrower_id: selectedBorrower.id,
          loan_product_id: selectedProduct.id,
          principal: amount,
        },
      });
      navigate(`/loans/${loan.id}`);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <Link to="/loans" className="inline-block mb-4 text-sm font-semibold text-violet-700 hover:underline">
        ← Back to loans
      </Link>
      <h1 className="mb-2 text-2xl font-bold text-navy-950">New loan</h1>
      <p className="mb-6 text-slate-500">
        Capture a loan application for a borrower at the branch. Another admin will need to approve it.
      </p>

      {/* ===== 1. Borrower ===== */}
      <Step number="1" title="Choose the borrower">
        {selectedBorrower ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-violet-50 border-2 border-violet-600 rounded-xl">
            <div>
              <p className="font-semibold text-navy-950">
                {selectedBorrower.first_name} {selectedBorrower.surname}
              </p>
              <p className="text-sm text-slate-600">
                <span className="font-mono">{maskNationalId(selectedBorrower.national_id)}</span> ·{" "}
                {selectedBorrower.phone} · {selectedBorrower.employer}
              </p>
            </div>
            <div className="flex gap-4">
              <Link
                to={`/borrowers/${selectedBorrower.id}`}
                className="text-sm font-semibold text-violet-700 hover:underline"
              >
                View profile
              </Link>
              <button
                type="button"
                onClick={changeBorrower}
                className="text-sm font-semibold text-violet-700 cursor-pointer hover:underline"
              >
                Change
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* A separate small form, so pressing Enter searches (and doesn't create the loan) */}
            <form onSubmit={handleSearch} className="flex flex-wrap gap-2 mb-3">
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search name, national ID or phone..."
                className={`${inputClass} flex-1 min-w-56`}
              />
              <button
                type="submit"
                className="px-4 py-2.5 text-sm font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600"
              >
                Search
              </button>
            </form>

            {results.loading && <p className="text-sm text-slate-500">Searching...</p>}
            {results.error && <p className="text-sm text-red-700">{results.error}</p>}

            {results.data && results.data.items.length === 0 && (
              <p className="text-sm text-slate-500">
                No verified borrowers match. Borrowers must sign up and be KYC verified first.
              </p>
            )}

            {results.data && results.data.items.length > 0 && (
              <>
                <ul className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {results.data.items.map((b) => (
                    <li key={b.id}>
                      <button
                        type="button"
                        onClick={() => setChosen(b)}
                        className="w-full px-4 py-3 text-left cursor-pointer hover:bg-violet-50"
                      >
                        <span className="font-semibold text-navy-950">
                          {b.first_name} {b.surname}
                        </span>
                        {/* Already masked by the server */}
                        <span className="ml-2 font-mono text-sm text-slate-500">{b.national_id}</span>
                      </button>
                    </li>
                  ))}
                </ul>
                {results.data.total_count > RESULTS_SHOWN && (
                  <p className="mt-2 text-xs text-slate-500">
                    Showing {RESULTS_SHOWN} of {results.data.total_count}. Type more of the name or ID to narrow it down.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </Step>

      {/* The rest is the loan form */}
      <form onSubmit={handleSubmit} noValidate>
        {/* ===== 2. Product ===== */}
        <Step number="2" title="Choose the loan product">
          <select
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            className={`${inputClass} max-w-md`}
          >
            <option value="">Select a product...</option>
            {products.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatMoney(p.min_amount)} – {formatMoney(p.max_amount)})
              </option>
            ))}
          </select>

          {selectedProduct && (
            <p className="mt-3 text-sm text-slate-600">
              <span className="font-semibold">{selectedProduct.monthly_interest_rate}%</span> per month ·{" "}
              <span className="font-semibold">
                {selectedProduct.term_months} {selectedProduct.term_months === 1 ? "month" : "months"}
              </span>
              {selectedProduct.description && <> · {selectedProduct.description}</>}
            </p>
          )}
        </Step>

        {/* ===== 3. Amount ===== */}
        <Step number="3" title="Amount">
          <div className="relative max-w-xs">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">$</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value.trim())}
              placeholder="0.00"
              className={`${inputClass} pl-8`}
            />
          </div>
          <p className="mt-1.5 text-sm text-slate-500">
            {selectedProduct
              ? `Between ${formatMoney(selectedProduct.min_amount)} and ${formatMoney(selectedProduct.max_amount)}`
              : "Choose a product first to see the allowed amounts"}
          </p>

          {preview && (
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-5 p-4 bg-slate-50 rounded-xl">
              <div>
                <dt className="text-sm text-slate-500">Interest (estimate)</dt>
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
          )}
        </Step>

        {error && (
          <div role="alert" className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-3 font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 shadow-md shadow-violet-900/20 transition hover:-translate-y-px hover:shadow-lg disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0"
        >
          {submitting ? "Creating..." : "Create loan application"}
        </button>
      </form>
    </div>
  );
}

export default NewLoanPage;