import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth";
import "./Layout.css";

// Which menu links each role sees
const MENUS = {
  borrower: [
    { to: "/my-profile", label: "My profile" },
    { to: "/my-loans", label: "My loans" },
    { to: "/apply", label: "Apply for a loan" },
  ],
  officer: [
    { to: "/borrowers", label: "Borrowers" },
    { to: "/loans", label: "Loans" },
    { to: "/loan-products", label: "Loan products" },
  ],
  admin: [
    { to: "/borrowers", label: "Borrowers" },
    { to: "/loans", label: "Loans" },
    { to: "/loan-products", label: "Loan products" },
    { to: "/staff", label: "Staff" },
  ],
};

function Layout() {
  const { user, logout } = useAuth();

  // Pick this user's links (an empty list if the role is unknown)
  const links = MENUS[user.role] || [];

  return (
    <div className="layout">
      {/* ===== Side menu ===== */}
      <aside className="sidebar">
        <div className="sidebar-brand">Loan Management System</div>

        <nav className="sidebar-nav">
          {/* Make one link for each item in the list */}
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} className="nav-link">
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ===== Top bar + page ===== */}
      <div className="main">
        <header className="topbar">
          <div className="topbar-user">
            <span className="user-name">{user.full_name}</span>
            <span className="user-role">{user.role}</span>
          </div>
          <button type="button" className="logout-button" onClick={logout}>
            Log out
          </button>
        </header>

        {/* The current page appears here */}
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default Layout;