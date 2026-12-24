import { createContext, useContext, useEffect, useState } from "react";
import { getMe } from "./api";

// The name under which we save the token in the browser's localStorage
const TOKEN_KEY = "token";

// The "noticeboard". It starts empty.
const AuthContext = createContext(null);

// Wraps the whole app and fills the noticeboard with login information
export function AuthProvider({ children }) {
  // Read any token saved earlier, so a refresh keeps you logged in
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));

  // The logged-in user's details from GET /auth/me (null = not loaded yet)
  const [user, setUser] = useState(null);

  // Whenever the token changes, ask the API who it belongs to
  useEffect(() => {
    if (!token) return;

    getMe(token)
      .then((me) => setUser(me))
      .catch(() => {
        // Expired or fake token → throw it away
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
      });
  }, [token]);

  // Called by the login page when the login works
  function saveToken(newToken) {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  }

  // Logging out = forgetting the token
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }

  // true while we have a token but are still waiting for /auth/me
  const loading = token !== null && user === null;

  // Everything inside "value" is what other components can read
  return (
    <AuthContext.Provider value={{ token, user, loading, saveToken, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Any component can call useAuth() to read the noticeboard, e.g.:
//   const { user, logout } = useAuth();
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}