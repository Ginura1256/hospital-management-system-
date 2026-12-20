import axios from "axios";

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  withCredentials: true,
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const isAuthProbe = err.config?.url?.includes("/auth/me");

    // A failed /auth/me is the normal "not logged in" case during bootstrap,
    // so only force a redirect for other calls.
    if ((status === 401 || status === 403) && !isAuthProbe) {
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }

    return Promise.reject(err);
  }
);

export function apiMessage(err, fallback = "Something went wrong") {
  return err?.response?.data?.message || fallback;
}

export default client;
