import { useState } from "react";
import { Link } from "react-router";
import { login } from "./api";

const inputClass =
  "w-full mb-5 px-3.5 py-3 text-base text-navy-950 bg-slate-50 " +
  "border-[1.5px] border-slate-300 rounded-xl outline-none transition " +
  "hover:border-slate-400 focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const token = await login(username, password);
      onLogin(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-7 p-6 bg-linear-to-br from-navy-950 via-navy-700 to-violet-900">
      <h1 className="text-3xl font-bold tracking-wide text-white text-center">
        Loan Management System
      </h1>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm flex flex-col p-8 bg-white rounded-2xl shadow-2xl"
      >
        <h2 className="mb-6 text-2xl font-bold text-navy-950">Sign in</h2>

        <label htmlFor="username" className="mb-2 text-sm font-semibold text-slate-700">
          Username or email
        </label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
          required
          className={inputClass}
        />

        <label htmlFor="password" className="mb-2 text-sm font-semibold text-slate-700">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            className={`${inputClass} pr-18`}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute top-2 right-2 px-2.5 py-1.5 text-sm font-semibold text-violet-700 rounded-lg cursor-pointer hover:bg-violet-50"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="-mt-1 mb-4 px-3.5 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg"
          >
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="py-3.5 text-base font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 shadow-lg shadow-violet-900/30 transition hover:-translate-y-px hover:shadow-xl focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet-300 disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        {/* NEW: link to the sign-up page */}
        <p className="mt-5 text-sm text-center text-slate-500">
          New borrower?{" "}
          <p className="mb-3 text-sm text-center">
          <Link to="/forgot-password" className="font-semibold text-violet-700 hover:underline">
            Forgot your password?
          </Link>
          </p>
          <Link to="/register" className="font-semibold text-violet-700 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}

export default LoginPage;