import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth";

// Which menu links each role sees
const MENUS = {
  borrower: [
    { to: "/my-profile", label: "My profile" },
    { to: "/my-loans", label: "My loans" },
    { to: "/apply", label: "Apply for a loan" },
  ],
  officer: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/borrowers", label: "Borrowers" },
    { to: "/loans", label: "Loans" },
    { to: "/loan-products", label: "Loan products" },
  ],
  admin: [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/borrowers", label: "Borrowers" },
    { to: "/loans", label: "Loans" },
    { to: "/loan-products", label: "Loan products" },
    { to: "/staff", label: "Staff" },
  ],
};

// Classes for a menu link. NavLink tells us whether it's the current page (isActive).
function navLinkClass({ isActive }) {
  const base = "px-3.5 py-2.5 text-[15px] rounded-lg border-l-3 transition";
  if (isActive) {
    return `${base} font-semibold text-white bg-violet-600/35 border-violet-300`;
  }
  return `${base} border-transparent text-indigo-100/80 hover:text-white hover:bg-white/5`;
}

function Layout() {
  const { user, logout } = useAuth();
  const links = MENUS[user.role] || [];

  return (
    // Phones: menu on top. Medium screens and up (md:): menu on the left.
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* ===== Side menu ===== */}
      <aside className="w-full md:w-60 shrink-0 flex flex-col p-4 md:py-6 text-white bg-linear-to-b from-navy-950 to-navy-800">
        <div className="mx-2 mb-3 md:mb-7 text-lg font-bold leading-snug">
          Loan Management System
        </div>

        <nav className="flex flex-row flex-wrap md:flex-col gap-1">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className={navLinkClass}>
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ===== Top bar + page ===== */}
      <div className="flex-1 min-w-0 flex flex-col bg-slate-50">
        <header className="flex items-center justify-end gap-4 px-7 py-3.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <span className="font-semibold text-navy-950">{user.full_name}</span>
            <span className="px-2.5 py-0.5 text-xs font-semibold capitalize text-violet-700 bg-violet-50 rounded-full">
              {user.role}
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2 text-sm font-semibold text-violet-700 border-[1.5px] border-slate-300 rounded-xl cursor-pointer hover:bg-violet-50 hover:border-violet-300"
          >
            Log out
          </button>
        </header>

        {/* The current page appears here */}
        <main className="px-7 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Layout;