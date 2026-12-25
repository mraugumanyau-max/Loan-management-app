import { useState } from "react";
import { Link } from "react-router";
import { login, register } from "../api";

const inputClass =
  "w-full px-3.5 py-3 text-base text-navy-950 bg-slate-50 " +
  "border-[1.5px] border-slate-300 rounded-xl outline-none transition " +
  "hover:border-slate-400 focus:border-violet-600 focus:bg-white " +
  "focus:ring-4 focus:ring-violet-600/15";

// A small reusable piece: one label + one input box.
// We use it 9 times below instead of repeating the same code.
function Field({ label, name, value, onChange, type = "text", placeholder, autoComplete, className = "" }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="block mb-2 text-sm font-semibold text-slate-700">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        required
        className={inputClass}
      />
    </div>
  );
}

// onLogin is App's saveToken. After signing up, we log in automatically.
function RegisterPage({ onLogin }) {
  // ONE state object for the whole form, instead of 9 separate useStates
  const [form, setForm] = useState({
    first_name: "",
    surname: "",
    national_id: "",
    phone: "",
    email: "",
    address: "",
    employer: "",
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Runs on every key press in ANY box. The box's "name" says which field changed.
  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    // Check the two passwords match BEFORE bothering the server
    if (form.password !== form.confirm_password) {
      setError("The two passwords don't match.");
      return;
    }

    setLoading(true);
    try {
      // Send everything except confirm_password (the server doesn't need it)
      const { confirm_password, ...details } = form;
      await register(details);

      // Account created → log in straight away with the same email and password
      const token = await login(details.email, details.password);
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
        className="w-full max-w-2xl flex flex-col p-8 bg-white rounded-2xl shadow-2xl"
      >
        <h2 className="mb-1 text-2xl font-bold text-navy-950">Create your account</h2>
        <p className="mb-6 text-sm text-slate-500">
          After signing up, our staff will verify your details before you can apply for a loan.
        </p>

        {/* Phones: one column. Medium screens and up: two columns. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="First name" name="first_name" value={form.first_name} onChange={updateField} autoComplete="given-name" />
          <Field label="Surname" name="surname" value={form.surname} onChange={updateField} autoComplete="family-name" />
          <Field label="National ID" name="national_id" value={form.national_id} onChange={updateField} placeholder="e.g. 63-123456A78" />
          <Field label="Phone" name="phone" type="tel" value={form.phone} onChange={updateField} placeholder="e.g. 0771234567" autoComplete="tel" />
          <Field label="Email" name="email" type="email" value={form.email} onChange={updateField} autoComplete="email" className="md:col-span-2" />
          <Field label="Address" name="address" value={form.address} onChange={updateField} autoComplete="street-address" className="md:col-span-2" />
          <Field label="Employer" name="employer" value={form.employer} onChange={updateField} className="md:col-span-2" />
          <Field label="Password (at least 8 characters)" name="password" type="password" value={form.password} onChange={updateField} autoComplete="new-password" />
          <Field label="Confirm password" name="confirm_password" type="password" value={form.confirm_password} onChange={updateField} autoComplete="new-password" />
        </div>

        {error && (
          <div role="alert" className="mt-5 px-3.5 py-3 text-sm text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 py-3.5 text-base font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600 shadow-lg shadow-violet-900/30 transition hover:-translate-y-px hover:shadow-xl focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-violet-300 disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0"
        >
          {loading ? "Creating your account..." : "Create account"}
        </button>

        <p className="mt-5 text-sm text-center text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-violet-700 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}

export default RegisterPage;