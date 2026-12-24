import { Navigate, Outlet } from "react-router";
import { useAuth } from "../auth";

// roles = who may see the pages behind this guard, e.g. ["admin", "officer"].
// Leave it out to allow ANY logged-in user.
function ProtectedRoute({ roles }) {
  const { token, user, loading } = useAuth();

  // 1. Not logged in → go to the login page
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // 2. We have a token, but /auth/me hasn't answered yet
  if (loading) {
    return <p style={{ padding: "2rem", fontFamily: "sans-serif" }}>Loading...</p>;
  }

  // 3. Logged in, but this page isn't for your role → go home
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  // 4. Allowed → show the page that sits behind this guard
  return <Outlet />;
}

export default ProtectedRoute;