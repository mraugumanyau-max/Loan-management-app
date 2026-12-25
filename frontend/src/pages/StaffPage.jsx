import { useState } from "react";
import { apiRequest } from "../api";
import { useAuth } from "../auth";
import useFetch from "../hooks/useFetch";
import { formatDate } from "../utils/format";

// The same rules as the backend's UserCreate
const USERNAME_PATTERN = /^[A-Za-z0-9._]+$/;

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

const buttonBase =
  "px-4 py-2 text-sm font-semibold rounded-xl cursor-pointer transition " +
  "disabled:opacity-60 disabled:cursor-wait";
const primaryButton = `${buttonBase} text-white bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg`;
const outlineButton = `${buttonBase} text-violet-700 bg-white border-[1.5px] border-slate-300 hover:bg-violet-50 hover:border-violet-300`;

const EMPTY_FORM = { full_name: "", username: "", password: "", role: "officer" };

// ===== The "Add staff member" form =====
function AddStaffForm({ onSave, onCancel, saving, serverError }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function handleSubmit(event) {
    event.preventDefault();

    // Friendly checks first (the backend checks them again)
    let problem = "";
    if (form.full_name.trim().length < 2) {
      problem = "The full name must be at least 2 characters.";
    } else if (form.username.length < 3 || !USERNAME_PATTERN.test(form.username)) {
      problem = "The username must be at least 3 characters: letters, numbers, dots or underscores only (no spaces).";
    } else if (form.password.length < 8) {
      problem = "The password must be at least 8 characters.";
    }

    setError(problem);
    if (!problem) {
      onSave({ ...form, full_name: form.full_name.trim() });
    }
  }

  const shownError = error || serverError;

  return (
    <form onSubmit={handleSubmit} noValidate className="mb-6 p-6 bg-white border-2 border-violet-300 rounded-2xl shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-navy-950">Add a staff member</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="full_name" className="block mb-1.5 text-sm font-semibold text-slate-700">Full name</label>
          <input id="full_name" name="full_name" value={form.full_name} onChange={update} className={inputClass} />
        </div>

        <div>
          <label htmlFor="username" className="block mb-1.5 text-sm font-semibold text-slate-700">Username</label>
          <input
            id="username"
            name="username"
            value={form.username}
            onChange={update}
            autoComplete="off"
            placeholder="e.g. kudzai"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className="block mb-1.5 text-sm font-semibold text-slate-700">
            Starting password (at least 8 characters)
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={update}
              autoComplete="new-password"
              className={`${inputClass} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 right-0 px-3.5 text-sm font-semibold text-violet-700 cursor-pointer"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="role" className="block mb-1.5 text-sm font-semibold text-slate-700">Role</label>
          <select id="role" name="role" value={form.role} onChange={update} className={inputClass}>
            <option value="officer">Officer: borrowers, loans, payments</option>
            <option value="admin">Admin: everything, including approvals and staff</option>
          </select>
        </div>
      </div>

      <p className="mt-4 text-sm text-slate-500">
        Give the starting password to the staff member in person, never by email or WhatsApp.
      </p>

      {shownError && (
        <div role="alert" className="mt-4 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {shownError}
        </div>
      )}

      <div className="flex flex-wrap gap-2 mt-5">
        <button type="submit" disabled={saving} className={primaryButton}>
          {saving ? "Saving..." : "Add staff member"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className={outlineButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ===== The page =====
function StaffPage() {
  const { token, user } = useAuth();
  const staff = useFetch("/users");

  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [message, setMessage] = useState("");

  async function addStaff(body) {
    setSaving(true);
    setServerError("");
    try {
      const created = await apiRequest("/users", token, { method: "POST", body });
      setMessage(`${created.full_name} was added as ${created.role === "admin" ? "an admin" : "an officer"}.`);
      setAdding(false);
      staff.reload();
    } catch (err) {
      setServerError(err.message); // e.g. "This username is already taken"
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(member) {
    const action = member.is_active ? "Disable" : "Enable";
    const explanation = member.is_active
      ? "They will be logged out and won't be able to sign in. Their past work stays on record."
      : "They will be able to sign in again.";
    if (!window.confirm(`${action} ${member.full_name}?\n\n${explanation}`)) return;

    setMessage("");
    setServerError("");
    try {
      await apiRequest(`/users/${member.id}/status`, token, {
        method: "PATCH",
        body: { is_active: !member.is_active },
      });
      setMessage(`${member.full_name} is now ${member.is_active ? "disabled" : "active"}.`);
      staff.reload();
    } catch (err) {
      setServerError(err.message);
    }
  }

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-navy-950">Staff</h1>
        {!adding && (
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setMessage("");
              setServerError("");
            }}
            className={primaryButton}
          >
            + Add staff member
          </button>
        )}
      </div>

      {message && (
        <div role="status" className="mb-6 px-4 py-3 text-sm text-emerald-800 bg-emerald-50 border-l-4 border-emerald-500 rounded-lg">
          {message}
        </div>
      )}

      {adding && (
        <AddStaffForm onSave={addStaff} onCancel={() => setAdding(false)} saving={saving} serverError={serverError} />
      )}

      {serverError && !adding && (
        <div role="alert" className="mb-6 px-4 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
          {serverError}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        {staff.loading && <p className="p-6 text-slate-500">Loading staff...</p>}
        {staff.error && <p className="p-6 text-red-700">{staff.error}</p>}

        {staff.data && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Username</th>
                  <th className="px-5 py-3 font-medium">Role</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Added</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {staff.data.map((member) => {
                  const isMe = member.id === user.id;
                  return (
                    <tr key={member.id} className={`border-b border-slate-100 last:border-0 ${member.is_active ? "" : "opacity-60"}`}>
                      <td className="px-5 py-3 font-semibold text-navy-950 whitespace-nowrap">
                        {member.full_name}
                        {isMe && <span className="ml-2 text-xs font-normal text-slate-500">(you)</span>}
                      </td>
                      <td className="px-5 py-3 font-mono text-sm">{member.username}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2.5 py-0.5 text-xs font-semibold capitalize rounded-full ${
                            member.role === "admin" ? "bg-violet-100 text-violet-800" : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {member.role}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                            member.is_active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {member.is_active ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-3 whitespace-nowrap">{formatDate(member.created_at)}</td>
                      <td className="px-5 py-3 text-right">
                        {/* You can't disable yourself, so no button on your own row */}
                        {!isMe && (
                          <button
                            type="button"
                            onClick={() => toggleStatus(member)}
                            className={`${buttonBase} border-[1.5px] ${
                              member.is_active
                                ? "text-red-700 bg-white border-red-300 hover:bg-red-50"
                                : "text-emerald-700 bg-white border-emerald-300 hover:bg-emerald-50"
                            }`}
                          >
                            {member.is_active ? "Disable" : "Enable"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default StaffPage;