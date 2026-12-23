import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
});

// Calls whose 401 is an answer, not an expired session: /auth/me is how the
// app asks "am I signed in?" at startup, and a wrong password at /auth/login
// is a 401 the login form shows itself.
const AUTH_ENDPOINTS = ["/auth/me", "/auth/login"];

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const url = err.config?.url || "";
    const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.includes(path));

    // 401 only. The session has expired or been ended (for example the
    // account was deactivated), so the user goes to the login page and comes
    // back to where they were afterwards.
    //
    // 403 is deliberately NOT handled here. A 403 means "signed in, but not
    // allowed to do this": logging the user out for it would be wrong, so the
    // calling screen shows the server's message instead.
    if (status === 401 && !isAuthEndpoint && window.location.pathname !== "/login") {
      const next = window.location.pathname + window.location.search;
      window.location.assign(`/login?expired=1&next=${encodeURIComponent(next)}`);
    }

    return Promise.reject(err);
  }
);

export function apiMessage(err, fallback = "Something went wrong") {
  // A 403 from the server carries "Not authorized"; say it in the user's terms.
  if (err?.response?.status === 403) {
    const message = err.response.data?.message;
    return message && message !== "Not authorized"
      ? message
      : "You do not have permission to do that.";
  }
  // No response at all: the server is down or unreachable, which a user
  // should be told plainly rather than shown "Network Error".
  if (err && !err.response && err.request) {
    return "Cannot reach the server. Check your connection and try again.";
  }
  // A validation failure: "Validation failed" alone tells the user nothing,
  // so say what the server said about each field.
  const details = err?.response?.data?.details;
  if (Array.isArray(details) && details.length) {
    return [...new Set(details.map((d) => d.message).filter(Boolean))].join(" ");
  }
  return err?.response?.data?.message || fallback;
}

// The server's validator answers 400 with details: [{ field, message }]. This
// puts each message under the field it belongs to in a react-hook-form form.
//
// Returns true only if EVERY message found a field on this form. If any did
// not, it returns false and the caller shows the banner as well, so a message
// about a field the form does not display can never silently disappear.
// knownFields are the form's top-level names; "emergencyContact.name" matches
// a known "emergencyContact".
export function applyServerErrors(err, setError, knownFields) {
  const details = err?.response?.data?.details;
  if (!Array.isArray(details) || details.length === 0) return false;

  const known = (field) =>
    !knownFields || knownFields.includes(field) || knownFields.includes(field.split(".")[0]);

  let allPlaced = true;
  for (const { field, message } of details) {
    if (field && known(field)) {
      setError(field, { type: "server", message });
    } else {
      allPlaced = false;
    }
  }
  return allPlaced;
}

// Only same-app paths: "/billing/123" is fine, "//evil.example" or
// "https://evil.example" is not. Stops the login redirect from being used to
// bounce a user to another site after they sign in.
export function safeNextPath(value) {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (value.startsWith("/login")) return null;
  return value;
}

export default client;
