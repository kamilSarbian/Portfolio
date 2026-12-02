export const PRODUCTION_API_BASE = "https://api.kamilsarbian.dev";

// Development uses same-origin requests that the Vite dev server proxies to the
// local backend (see vite.config.js). Local work must never fall back to the
// production API, where demo actions would create real users and send real email.
export const DEVELOPMENT_API_BASE = "";

export function resolveApiBase(env) {
  const configured = typeof env?.VITE_API_BASE === "string" ? env.VITE_API_BASE.trim() : "";
  const fallback = env?.DEV ? DEVELOPMENT_API_BASE : PRODUCTION_API_BASE;
  return (configured || fallback).replace(/\/+$/, "");
}

const API_BASE = resolveApiBase(import.meta.env);

export const API = {
  auth: {
    login: `${API_BASE}/backend/auth/login`,
    register: `${API_BASE}/backend/auth/register`,
  },

  users: {
    profile: `${API_BASE}/backend/users/profile`,
    list: `${API_BASE}/backend/users`,
  },

  password: {
    range: `${API_BASE}/backend/password/range`,
  },

  contact: {
    send: `${API_BASE}/backend/contact/send`,
  },

  image: {
    process: `${API_BASE}/backend/image/process`,
  },

  ml: {
    classify: `${API_BASE}/backend/ml/classify`,
    info: `${API_BASE}/backend/ml/info`,
    examples: `${API_BASE}/backend/ml/examples`,
  },
};
