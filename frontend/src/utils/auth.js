// Helpers for the optional password (MODELAUDIT_PASSWORD on the API).
// Kept free of React so they can be tested with `node --test`.

export const AUTH_TOKEN_STORAGE_KEY = "modelaudit.authToken";

// Fired on window when the API answers 401, so the app can show
// the sign-in screen again.
export const UNAUTHORIZED_EVENT = "modelaudit:unauthorized";

// Adds ?token=<token> to a URL. Used for links opened in a new tab
// (the HTML report), which cannot send an Authorization header.
export function withToken(url, token) {
  if (!token) return url;

  const separator = url.includes("?") ? "&" : "?";

  return `${url}${separator}token=${encodeURIComponent(token)}`;
}

// Headers for an API request: the Authorization header is added
// only when there is a token.
export function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// API base address. An empty VITE_API_BASE_URL means "same origin"
// (the API serves the frontend, or a proxy forwards /api), so only
// a missing value falls back to the local development API.
export function resolveApiBaseUrl(value) {
  return (value ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
}

// What the app should show, from GET /api/auth/status.
//   "open"      no password is configured
//   "signed-in" a password is configured and the token is valid
//   "sign-in"   a password is configured and there is no valid token
export function resolveAuthState(status) {
  if (!status || status.auth_required !== true) return "open";

  return status.authenticated === true ? "signed-in" : "sign-in";
}
