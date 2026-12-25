import { useState } from "react";
import { Link } from "react-router";
import { login, register } from "../api";

// Classes every box has
const inputBase =
  "w-full px-3.5 py-3 text-base text-navy-950 bg-slate-50 " +
  "border-[1.5px] rounded-xl outline-none transition focus:bg-white focus:ring-4";

// Normal colours vs. error colours. We pick ONE of these, never both.
const inputNormal =
  "border-slate-300 hover:border-slate-400 focus:border-violet-600 focus:ring-violet-600/15";
const inputError = "border-red-500 focus:border-red-500 focus:ring-red-500/15";

// Eye icons (simple SVG drawings, so we don't need to install an icon library)
function EyeIcon({ crossedOut }) {
  if (crossedOut) {
    return (
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
      </svg>
    );
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="size-5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
    </svg>
  );
}

// One label + one input box (+ an eye button for passwords, + a red message if empty)
function Field({ label, name, value, onChange, onBlur, showError, type = "text", placeholder, autoComplete, className = "" }) {
  // Each password box remembers on its own whether it's showing the password
  const [visible, setVisible] = useState(false);

  const isPassword = type === "password";
  const inputType = isPassword && visible ? "text" : type;

  return (
    <div className={className}>
      <label htmlFor={name} className="block mb-2 text-sm font-semibold text-slate-700">
        {label} <span className="text-red-500">*</span>
      </label>

      <div className="relative">
        <input
          id={name}
          name={name}
          type={inputType}
          value={value}
          onChange={onChange}
          onBlur={onBlur} // runs when you leave the box
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-invalid={showError} // tells screen readers the box has a problem
          className={`${inputBase} ${showError ? inputError : inputNormal} ${isPassword ? "pr-12" : ""}`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 cursor-pointer hover:text-violet-700"
          >
            {/* Password visible → show the crossed-out eye (click to hide) */}
            <EyeIcon crossedOut={visible} />
          </button>
        )}
      </div>

      {showError && <p className="mt-1.5 text-sm text-red-600">This field is required</p>}
    </div>
  );
}

function RegisterPage({ onLogin }) {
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

  // Which boxes the user has already visited, e.g. { email: true }
  const [touched, setTouched] = useState({});

  // Has the user tried to submit at least once?
  const [submitted, setSubmitted] = useState(false);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  // When the user leaves a box, remember that they've visited it
  function markTouched(event) {
    setTouched({ ...touched, [event.target.name]: true });
  }

  // Should this box be shown in red?
  // Only if it's empty AND (the user has left it, or tried to submit).
  function showError(name) {
    const isEmpty = form[name].trim() === "";
    return isEmpty && (submitted || touched[name]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitted(true); // every empty box turns red
    setError("");

    const anyEmpty = Object.values(form).some((value) => value.trim() === "");
    if (anyEmpty) {
      setError("Please fill in all the required fields.");
      return;
    }

    if (form.password !== form.confirm_password) {
      setError("The two passwords don't match.");
      return;
    }

    // Send it to the server
    setLoading(true);
    try {
      const { confirm_password, ...details } = form;
      await register(details);

      const token = await login(details.email, details.password);
      onLogin(token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // The props every Field needs, so we don't repeat them 9 times
  function fieldProps(name) {
    return {
      name,
      value: form[name],
      onChange: updateField,
      onBlur: markTouched,
      showError: showError(name),
    };
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-7 p-6 bg-linear-to-br from-navy-950 via-navy-700 to-violet-900">
      <h1 className="text-3xl font-bold tracking-wide text-white text-center">
        Loan Management System
      </h1>

      {/* noValidate: we show our own red messages instead of the browser's pop-ups */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-2xl flex flex-col p-8 bg-white rounded-2xl shadow-2xl"
      >
        <h2 className="mb-1 text-2xl font-bold text-navy-950">Create your account</h2>
        <p className="mb-6 text-sm text-slate-500">
          After signing up, our staff will verify your details before you can apply for a loan.
          Fields marked <span className="text-red-500">*</span> are required.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="First name" {...fieldProps("first_name")} autoComplete="given-name" />
          <Field label="Surname" {...fieldProps("surname")} autoComplete="family-name" />
          <Field label="National ID" {...fieldProps("national_id")} placeholder="e.g. 63-123456A78" />
          <Field label="Phone" {...fieldProps("phone")} type="tel" placeholder="e.g. 0771234567" autoComplete="tel" />
          <Field label="Email" {...fieldProps("email")} type="email" autoComplete="email" className="md:col-span-2" />
          <Field label="Address" {...fieldProps("address")} autoComplete="street-address" className="md:col-span-2" />
          <Field label="Employer" {...fieldProps("employer")} className="md:col-span-2" />
          <Field label="Password (at least 8 characters)" {...fieldProps("password")} type="password" autoComplete="new-password" />
          <Field label="Confirm password" {...fieldProps("confirm_password")} type="password" autoComplete="new-password" />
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