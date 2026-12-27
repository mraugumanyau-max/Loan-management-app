import { useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate } from "../utils/format";

// The details a borrower can see and (before verification) edit
const FIELDS = [
  { name: "first_name", label: "First name", autoComplete: "given-name" },
  { name: "surname", label: "Surname", autoComplete: "family-name" },
  { name: "national_id", label: "National ID", placeholder: "e.g. 63-123456A47" },
  { name: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
  { name: "email", label: "Email (your login)", type: "email", autoComplete: "email" },
  { name: "address", label: "Address", autoComplete: "street-address" },
  { name: "employer", label: "Employer", autoComplete: "organization" },
];

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

const primaryButton =
  "px-5 py-2.5 text-sm font-semibold text-white rounded-xl cursor-pointer transition " +
  "bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg disabled:opacity-60 disabled:cursor-wait";

const outlineButton =
  "px-5 py-2.5 text-sm font-semibold text-slate-600 bg-white border-[1.5px] border-slate-300 " +
  "rounded-xl cursor-pointer transition hover:bg-slate-50";

function MyProfilePage() {
  const { token, logout } = useAuth();
  const profile = useFetch("/me/profile");

  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState({});
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (profile.loading) return <p className="text-slate-500">Loading your profile...</p>;

  if (profile.error) {
    return (
      <p className="px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{profile.error}</p>
    );
  }

  const p = profile.data;
  const canEdit = p.kyc_status === "pending" || p.kyc_status === "rejected";

  // Is the email in the form different from the saved one?
  const emailChanged =
    editing && (values.email || "").trim().toLowerCase() !== (p.email || "").toLowerCase();

  function startEditing() {
    const initial = {};
    FIELDS.forEach((f) => {
      initial[f.name] = p[f.name] ?? "";
    });
    setValues(initial);
    setPassword("");
    setError("");
    setSuccess("");
    setEditing(true);
  }

  function handleChange(event) {
    setValues({ ...values, [event.target.name]: event.target.value });
  }

  async function save(event) {
    event.preventDefault();
    setError("");

    // Every field is required
    const empty = FIELDS.find((f) => !String(values[f.name] || "").trim());
    if (empty) {
      setError(`${empty.label} is required.`);
      return;
    }

    // Send only what changed
    const changes = {};
    FIELDS.forEach((f) => {
      const value = values[f.name].trim();
      if (value !== (p[f.name] ?? "")) changes[f.name] = value;
    });

    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    if (emailChanged) {
      if (!password) {
        setError("Please enter your current password to change your email.");
        return;
      }
      changes.current_password = password;
    }

    setBusy(true);
    try {
      await apiRequest("/me/profile", token, { method: "PATCH", body: changes });

      // New email = new login name → log in again
      if (emailChanged) {
        window.alert("Your email has been changed. Please log in again with your new email.");
        logout();
        return;
      }

      setEditing(false);
      setSuccess(
        p.kyc_status === "rejected"
          ? "Your details have been saved and sent to our staff to be checked again."
          : "Your details have been updated."
      );
      profile.reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-navy-950">My profile</h1>
        <StatusBadge status={p.kyc_status} />
      </div>

      {/* ===== Verification status ===== */}
      {p.kyc_status === "pending" && (
        <p className="mb-6 px-4 py-3 text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded-xl">
          ⏳ Our staff are checking your details. You can still correct them below until they are verified.
        </p>
      )}
      {p.kyc_status === "rejected" && (
        <div className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-300 rounded-xl">
          <p className="font-semibold">Your details could not be verified.</p>
          {p.kyc_rejection_reason && <p>Reason: {p.kyc_rejection_reason}</p>}
          <p className="mt-1">Please correct them and save. They will then be checked again.</p>
        </div>
      )}
      {p.kyc_status === "verified" && (
        <p className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-xl">
          ✓ Your details were verified{p.kyc_decided_at ? ` on ${formatDate(p.kyc_decided_at)}` : ""}. To change them,
          please visit our office with your national ID.
        </p>
      )}

      {success && (
        <div role="status" className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg">
          {success}
        </div>
      )}

      <section className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
        {!editing ? (
          <>
            {/* ===== View ===== */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
              {FIELDS.map((f) => (
                <div key={f.name}>
                  <dt className="text-sm text-slate-500">{f.label}</dt>
                  <dd className={`font-semibold text-navy-950 ${f.name === "national_id" ? "font-mono" : ""}`}>
                    {p[f.name]}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-sm text-slate-500">Registered</dt>
                <dd className="font-semibold text-navy-950">{formatDate(p.created_at)}</dd>
              </div>
            </dl>

            {canEdit && (
              <button type="button" onClick={startEditing} className={`${primaryButton} mt-6`}>
                ✎ Edit my details
              </button>
            )}
          </>
        ) : (
          /* ===== Edit form ===== */
          <form onSubmit={save} noValidate>
            {error && (
              <p role="alert" className="mb-4 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FIELDS.map((f) => (
                <div key={f.name} className={f.name === "address" ? "sm:col-span-2" : ""}>
                  <label htmlFor={f.name} className="block mb-1.5 text-sm font-semibold text-slate-700">
                    {f.label} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id={f.name}
                    name={f.name}
                    type={f.type || "text"}
                    autoComplete={f.autoComplete}
                    placeholder={f.placeholder}
                    value={values[f.name]}
                    onChange={handleChange}
                    className={`${inputClass} ${
                      String(values[f.name] || "").trim() === "" ? "border-red-400 bg-red-50" : ""
                    }`}
                  />
                </div>
              ))}

              {/* Only when the email changes: confirm with the current password */}
              {emailChanged && (
                <div className="sm:col-span-2 p-4 bg-violet-50 border border-violet-200 rounded-xl">
                  <label htmlFor="current_password" className="block mb-1.5 text-sm font-semibold text-slate-700">
                    Current password <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="current_password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={inputClass}
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Your email is your login, so we need your password to change it. You'll be asked to log in again
                    with the new email.
                  </p>
                </div>
              )}
            </div>

            {p.kyc_status === "rejected" && (
              <p className="mt-4 text-sm text-slate-600">Saving will send your details to our staff to be checked again.</p>
            )}

            <div className="flex flex-wrap gap-2 mt-6">
              <button type="submit" disabled={busy} className={primaryButton}>
                {busy ? "Saving..." : "Save changes"}
              </button>
              <button type="button" disabled={busy} onClick={() => setEditing(false)} className={outlineButton}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default MyProfilePage;