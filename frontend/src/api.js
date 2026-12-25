// The API address. Normally it comes from frontend/.env,
// but if that's missing or wrong, we use the usual local address instead.
const DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1";

let API_URL = import.meta.env.VITE_API_URL;

if (!API_URL || !API_URL.startsWith("http")) {
  console.warn(
    "VITE_API_URL in frontend/.env is missing or wrong:",
    API_URL,
    "→ using",
    DEFAULT_API_URL
  );
  API_URL = DEFAULT_API_URL;
}

// Reads the server's answer SAFELY (no crash on an empty answer)
async function readBody(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

// Turns the server's error into a short sentence we can show to the user
function errorMessage(response, data, fallback) {
  if (typeof data.detail === "string" && data.detail) return data.detail;

  if (Array.isArray(data.detail) && data.detail.length > 0) {
    const problem = data.detail[0];
    const field = problem.loc ? problem.loc[problem.loc.length - 1] : null;
    return field && field !== "body" ? `${field}: ${problem.msg}` : problem.msg;
  }

  return `${fallback} (server error ${response.status}). Please try again.`;
}

// Logs in. Returns the token. (Special: the login route expects a FORM, not JSON.)
export async function login(username, password) {
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);

  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body,
  });

  const data = await readBody(response);

  if (!response.ok) {
    throw new Error(errorMessage(response, data, "Login failed"));
  }

  return data.access_token;
}

// Creates a borrower account (public, so no token)
export async function register(details) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(details),
  });

  const data = await readBody(response);

  if (!response.ok) {
    throw new Error(errorMessage(response, data, "Sign-up failed"));
  }

  return data;
}

// NEW: calls ANY protected route, with the token.
//   apiRequest("/me/profile", token)                                  → GET
//   apiRequest("/me/loans", token, { method: "POST", body: {...} })   → POST with JSON
export async function apiRequest(path, token, { method = "GET", body } = {}) {
  const headers = { Authorization: `Bearer ${token}` };
  if (body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await readBody(response);

  if (!response.ok) {
    throw new Error(errorMessage(response, data, "Request failed"));
  }

  return data;
}

// Asks the API "who am I?" (now just a short use of apiRequest)
export function getMe(token) {
  return apiRequest("/auth/me", token);
}