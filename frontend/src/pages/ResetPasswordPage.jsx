import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { apiRequest } from "../api";

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

const MIN_LENGTH = 8;

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (password.length < MIN_LENGTH) {
      setError(`Your new password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const reply = await apiRequest("/auth/reset-password", null, {
        method: "POST",
        body: { token, new_password: password },
      });
      setDone(reply.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 bg-linear-to-br from-navy-950 via-navy-900 to-violet-900">
      <h1 className="mb-6 text-3xl font-bold text-center text-white">Loan Management System</h1>

      <div className="w-full max-w-md p-8 bg-white rounded-2xl shadow-xl">
        <h2 className="mb-4 text-xl font-semibold text-navy-950">Choose a new password</h2>

        {!token ? (
          <p className="px-4 py-3 text-sm text-red-800 bg-red-50 border border-red-300 rounded-xl">
            This link is incomplete. Please{" "}
            <Link to="/forgot-password" className="font-semibold underline">
              request a new one
            </Link>
            .
          </p>
        ) : done ? (
          <>
            <p className="px-4 py-3 mb-6 text-sm text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-xl">
              ✓ {done}
            </p>
            <Link
              to="/login"
              className="block w-full py-3 font-semibold text-center text-white rounded-xl bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg"
            >
              Go to log in
            </Link>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            {error && (
              <p role="alert" className="px-4 py-3 mb-4 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
                {error}{" "}
                {error.includes("expired") && (
                  <Link to="/forgot-password" className="font-semibold underline">
                    Request a new link
                  </Link>
                )}
              </p>
            )}

            <label htmlFor="new-password" className="block mb-1.5 text-sm font-semibold text-slate-700">
              New password
            </label>
            <input
              id="new-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={`${inputClass} mb-4`}
            />

            <label htmlFor="confirm-password" className="block mb-1.5 text-sm font-semibold text-slate-700">
              Repeat new password
            </label>
            <input
              id="confirm-password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              className={`${inputClass} mb-3`}
            />

            <label className="flex items-center gap-2 mb-5 text-sm cursor-pointer text-slate-600">
              <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} className="accent-violet-600" />
              Show passwords
            </label>

            <p className="mb-5 text-xs text-slate-500">At least {MIN_LENGTH} characters.</p>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg disabled:opacity-60 disabled:cursor-wait"
            >
              {busy ? "Saving..." : "Save new password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default ResetPasswordPage;