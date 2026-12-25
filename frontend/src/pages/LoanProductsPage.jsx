import { useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatMoney } from "../utils/format";

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/; // "50" or "50.25"
const WHOLE_NUMBER = /^\d+$/; // "12"

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

const buttonBase =
  "px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition " +
  "disabled:opacity-60 disabled:cursor-wait";
const primaryButton = `${buttonBase} text-white bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg`;
const outlineButton = `${buttonBase} text-violet-700 bg-white border-[1.5px] border-slate-300 hover:bg-violet-50 hover:border-violet-300`;

// An empty form, for "New product"
const EMPTY_FORM = {
  name: "",
  description: "",
  monthly_interest_rate: "",
  term_months: "",
  min_amount: "",
  max_amount: "",
};

// Turns a product from the API into form values (everything as text)
function productToForm(product) {
  return {
    name: product.name,
    description: product.description || "",
    monthly_interest_rate: String(product.monthly_interest_rate),
    term_months: String(product.term_months),
    min_amount: String(product.min_amount),
    max_amount: String(product.max_amount),
  };
}

// Checks the form. Returns an error message, or "" if everything is fine.
function validate(form) {
  if (form.name.trim().length < 2) return "The name must be at least 2 characters.";
  if (!MONEY_PATTERN.test(form.monthly_interest_rate) || Number(form.monthly_interest_rate) > 100) {
    return "The interest rate must be a number from 0 to 100, with at most 2 decimals.";
  }
  if (!WHOLE_NUMBER.test(form.term_months) || Number(form.term_months) < 1 || Number(form.term_months) > 60) {
    return "The term must be a whole number of months, from 1 to 60.";
  }
  if (!MONEY_PATTERN.test(form.min_amount) || Number(form.min_amount) <= 0) {
    return "The minimum amount must be above 0, with at most 2 decimals.";
  }
  if (!MONEY_PATTERN.test(form.max_amount) || Number(form.max_amount) <= 0) {
    return "The maximum amount must be above 0, with at most 2 decimals.";
  }
  if (Number(form.min_amount) > Number(form.max_amount)) {
    return "The minimum amount can't be bigger than the maximum.";
  }
  return "";
}

// Turns form values into what the API expects
function formToBody(form) {
  return {
    name: form.name.trim(),
    description: form.description.trim() || null, // empty → no description
    monthly_interest_rate: form.monthly_interest_rate, // decimals as text, so they stay exact
    term_months: Number(form.term_months), // a whole number
    min_amount: form.min_amount,
    max_amount: form.max_amount,
  };
}

// ===== The form, used for both "New" and "Edit" =====
function ProductForm({ title, initial, onSave, onCancel, saving, serverError, isEditing }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const problem = validate(form);
    setError(problem);
    if (!problem) onSave(formToBody(form));
  }

  const shownError = error || serverError;

  return (
    <form onSubmit={handleSubmit} noValidate className="mb-6 p-6 bg-white border-2 border-violet-300 rounded-2xl shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-navy-950">{title}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="name">Name</label>
          <input id="name" name="name" value={form.name} onChange={update} className={inputClass} />
        </div>

        <div className="sm:col-span-2">
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="description">
            Description for borrowers (optional)
          </label>
          <textarea id="description" name="description" rows={2} value={form.description} onChange={update} className={inputClass} />
        </div>

        <div>
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="rate">Interest rate (% per month)</label>
          <input id="rate" name="monthly_interest_rate" inputMode="decimal" value={form.monthly_interest_rate} onChange={update} placeholder="e.g. 5" className={inputClass} />
        </div>

        <div>
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="term">Term (months)</label>
          <input id="term" name="term_months" inputMode="numeric" value={form.term_months} onChange={update} placeholder="e.g. 12" className={inputClass} />
        </div>

        <div>
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="min">Minimum amount (USD)</label>
          <input id="min" name="min_amount" inputMode="decimal" value={form.min_amount} onChange={update} placeholder="e.g. 200" className={inputClass} />
        </div>

        <div>
          <label className="block mb-1.5 text-sm font-semibold text-slate-700" htmlFor="max">Maximum amount (USD)</label>
          <input id="max" name="max_amount" inputMode="decimal" value={form.max_amount} onChange={update} placeholder="e.g. 3000" className={inputClass} />
        </div>
      </div>

      {isEditing && (
        <p className="mt-4 text-sm text-slate-500">
          Changes only affect <span className="font-semibold">new</span> loans. Existing loans keep the rate and term
          they were given.
        </p>
      )}

      {shownError && (
        <div role="alert" className="mt-4 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {shownError}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-5">
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving..." : "Save"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className={outlineButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ===== The page =====
function LoanProductsPage() {
  const { token, user } = useAuth();
  const isAdmin = user.role === "admin";

  const [showInactive, setShowInactive] = useState(false);
  const products = useFetch(`/loan-products?active_only=${showInactive ? "false" : "true"}`);

  // What the form is doing: null = closed, "new" = creating, or a product = editing it
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [message, setMessage] = useState("");

  function openForm(what) {
    setEditing(what);
    setServerError("");
    setMessage("");
  }

  async function saveProduct(body) {
    setSaving(true);
    setServerError("");
    try {
      if (editing === "new") {
        await apiRequest("/loan-products", token, { method: "POST", body });
        setMessage(`"${body.name}" was created.`);
      } else {
        await apiRequest(`/loan-products/${editing.id}`, token, { method: "PATCH", body });
        setMessage(`"${body.name}" was updated.`);
      }
      setEditing(null);
      products.reload();
    } catch (err) {
      setServerError(err.message); // e.g. "A loan product with this name already exists"
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(product) {
    const action = product.is_active ? "Deactivate" : "Activate";
    const explanation = product.is_active
      ? "It will no longer be offered for NEW loans. Existing loans are not affected."
      : "It will be offered for new loans again.";
    if (!window.confirm(`${action} "${product.name}"?\n\n${explanation}`)) return;

    setMessage("");
    setServerError("");
    try {
      await apiRequest(`/loan-products/${product.id}`, token, {
        method: "PATCH",
        body: { is_active: !product.is_active },
      });
      setMessage(`"${product.name}" is now ${product.is_active ? "inactive" : "active"}.`);
      products.reload();
    } catch (err) {
      setServerError(err.message);
    }
  }

  return (
    <div className="max-w-5xl">
      {/* ===== Title + New button ===== */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <h1 className="text-2xl font-bold text-navy-950">Loan products</h1>
        {isAdmin && editing === null && (
          <button type="button" onClick={() => openForm("new")} className={primaryButton}>
            + New product
          </button>
        )}
      </div>

      {/* ===== Show inactive switch ===== */}
      <label className="inline-flex items-center gap-2 mb-6 text-sm text-slate-600 cursor-pointer">
        <input
          type="checkbox"
          checked={showInactive}
          onChange={(event) => setShowInactive(event.target.checked)}
          className="w-4 h-4 accent-violet-600"
        />
        Show inactive products
      </label>

      {message && (
        <div role="status" className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg">
          {message}
        </div>
      )}

      {/* ===== The form (New or Edit) ===== */}
      {editing !== null && (
        <ProductForm
          // key: makes React start a FRESH form when switching between products
          key={editing === "new" ? "new" : editing.id}
          title={editing === "new" ? "New product" : `Edit "${editing.name}"`}
          initial={editing === "new" ? EMPTY_FORM : productToForm(editing)}
          isEditing={editing !== "new"}
          onSave={saveProduct}
          onCancel={() => setEditing(null)}
          saving={saving}
          serverError={serverError}
        />
      )}

      {/* An error from Activate/Deactivate (when no form is open) */}
      {serverError && editing === null && (
        <div role="alert" className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {serverError}
        </div>
      )}

      {/* ===== Product cards ===== */}
      {products.loading && <p className="text-slate-500">Loading products...</p>}
      {products.error && <p className="text-red-700">{products.error}</p>}

      {products.data && products.data.length === 0 && (
        <p className="text-slate-500">No products yet.</p>
      )}

      {products.data && products.data.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {products.data.map((product) => (
            <article
              key={product.id}
              className={`p-5 bg-white border border-slate-200 rounded-2xl shadow-sm ${product.is_active ? "" : "opacity-60"}`}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <h2 className="text-lg font-semibold text-navy-950">{product.name}</h2>
                <span
                  className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                    product.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {product.is_active ? "Active" : "Inactive"}
                </span>
              </div>

              {product.description && <p className="mb-3 text-sm text-slate-600">{product.description}</p>}

              <dl className="grid grid-cols-3 gap-3 mb-4">
                <div>
                  <dt className="text-xs text-slate-500">Rate</dt>
                  <dd className="font-semibold text-navy-950">{product.monthly_interest_rate}% / month</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Term</dt>
                  <dd className="font-semibold text-navy-950">
                    {product.term_months} {product.term_months === 1 ? "month" : "months"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Amount</dt>
                  <dd className="font-semibold text-navy-950">
                    {formatMoney(product.min_amount)} – {formatMoney(product.max_amount)}
                  </dd>
                </div>
              </dl>

              {/* Admin buttons */}
              {isAdmin && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => openForm(product)} className={outlineButton}>
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(product)}
                    className={`${buttonBase} border-[1.5px] ${
                      product.is_active
                        ? "text-red-700 bg-white border-red-300 hover:bg-red-50"
                        : "text-emerald-700 bg-white border-emerald-300 hover:bg-emerald-50"
                    }`}
                  >
                    {product.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default LoanProductsPage;