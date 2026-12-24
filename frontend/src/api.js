// The API address. Normally it comes from frontend/.env,
// but if that's missing or wrong, we use the usual local address instead.
const DEFAULT_API_URL = "http://127.0.0.1:8000/api/v1";

let API_URL = import.meta.env.VITE_API_URL;

if (!API_URL || !API_URL.startsWith("http")) {
  // Tell the developer (in the browser console) what was wrong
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
    return data.detail[0].msg;
  }
  return `${fallback} (server error ${response.status}). Please try again.`;
}

// Logs in. Returns the token, or throws an error with a clear message.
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

// Asks the API "who am I?"
export async function getMe(token) {
  const response = await fetch(`${API_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await readBody(response);

  if (!response.ok) {
    throw new Error(errorMessage(response, data, "Could not load your account"));
  }

  return data;
}