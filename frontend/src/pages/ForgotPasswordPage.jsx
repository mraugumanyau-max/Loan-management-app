import { useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../api";

const inputClass =
  "w-full px-3.5 py-2.5 text-base text-navy-950 bg-slate-50 border-[1.5px] border-slate-300 " +
  "rounded-xl outline-none transition focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    setBusy(true);
    try {
      const reply = await apiRequest("/auth/forgot-password", null, {
        method: "POST",
        body: { email: email.trim() },
      });
      setMessage(reply.message);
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
        <h2 className="mb-2 text-xl font-semibold text-navy-950">Forgot your password?</h2>

        {message ? (
          <>
            <p className="px-4 py-3 mb-6 text-sm text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-xl">
              {message}
            </p>
            <p className="mb-6 text-sm text-slate-600">
              Check your inbox (and your spam folder). Staff members: please ask an administrator to reset your
              password.
            </p>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="mb-5 text-sm text-slate-600">
              Enter the email you registered with, and we'll send you a link to choose a new password.
            </p>

            {error && (
              <p role="alert" className="px-4 py-3 mb-4 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
                {error}
              </p>
            )}

            <label htmlFor="email" className="block mb-1.5 text-sm font-semibold text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={`${inputClass} mb-5`}
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 hover:shadow-lg disabled:opacity-60 disabled:cursor-wait"
            >
              {busy ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-center">
          <Link to="/login" className="font-semibold text-violet-700 hover:underline">
            ← Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;