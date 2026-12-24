import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./auth.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* Lets the app have real addresses like /loans/3 */}
    <BrowserRouter>
      {/* Puts the login information on the "noticeboard" for every page */}
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);