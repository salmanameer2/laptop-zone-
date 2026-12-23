import axios from "axios";

/**
 * Central Axios instance for every Laptop Zone API request.
 * The base URL comes from VITE_API_URL (see Client/.env.example); the
 * localhost fallback keeps local development working before a .env is created.
 */
const BASE_URL = (
  import.meta.env.VITE_API_URL?.trim() || "http://localhost:5000/api"
).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "laptopzone_admin_token";

export const AUTH_EXPIRED_EVENT = "lz:auth-expired";

/* --------------------------------------------------------------- token */

// sessionStorage keeps the bearer token scoped to this browser tab and clears
// it when the tab closes. It is still readable by JavaScript, so XSS remains
// a residual risk until the backend moves to HttpOnly cookies.
export function getStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable in hardened/private browser modes.
  }
}

export function clearStoredToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

/* --------------------------------------------------------------- errors */

export function createApiError({
  message,
  status = null,
  code = "UNKNOWN",
  errors = [],
  details = [],
}) {
  const normalized = {
    isApiError: true,
    status,
    code,
    message,
    errors: Array.isArray(errors) ? errors.filter(Boolean).map(String) : [],
    details: Array.isArray(details) ? details.filter(Boolean).map(String) : [],
  };
  normalized.isNetworkError = code === "NETWORK_ERROR";
  normalized.isTimeout = code === "TIMEOUT";
  normalized.isServerUnavailable =
    code === "NETWORK_ERROR" ||
    code === "TIMEOUT" ||
    code === "SERVER_UNAVAILABLE" ||
    (typeof status === "number" && status >= 500);
  normalized.isUnauthorized = status === 401;
  normalized.isForbidden = status === 403;
  normalized.isNotFound = status === 404;
  normalized.isConflict = status === 409;
  normalized.isValidation =
    status === 400 ||
    status === 422 ||
    (Array.isArray(normalized.errors) && normalized.errors.length > 0);
  return normalized;
}

export function normalizeApiError(error) {
  if (error?.isApiError) return error;

  const response = error?.response;
  const status = response?.status ?? null;
  const body = response?.data;
  const backendMessage =
    body && typeof body.message === "string" && body.message.trim()
      ? body.message.trim()
      : "";
  const errors = Array.isArray(body?.errors)
    ? body.errors
    : Array.isArray(body?.details)
      ? body.details.map((field) => `Invalid value for ${field}.`)
      : [];

  if (!response) {
    if (error?.code === "ECONNABORTED" || /timeout/i.test(error?.message || "")) {
      return createApiError({
        status: null,
        code: "TIMEOUT",
        message:
          "The request timed out. Please check your connection and try again.",
      });
    }
    return createApiError({
      status: null,
      code: "NETWORK_ERROR",
      message:
        "Unable to reach the server. Please check your internet connection and try again.",
    });
  }

  if (status === 401) {
    return createApiError({
      status,
      code: "UNAUTHORIZED",
      message: backendMessage || "Your session has expired. Please log in again.",
      errors,
    });
  }

  if (status === 403) {
    return createApiError({
      status,
      code: "FORBIDDEN",
      message:
        backendMessage ||
        "You do not have permission to perform this action.",
      errors,
    });
  }

  if (status === 404) {
    return createApiError({
      status,
      code: "NOT_FOUND",
      message: backendMessage || "The requested resource was not found.",
      errors,
    });
  }

  if (status === 409) {
    return createApiError({
      status,
      code: "CONFLICT",
      message: backendMessage || "This record conflicts with existing data.",
      errors,
    });
  }

  if (status === 429) {
    return createApiError({
      status,
      code: "RATE_LIMITED",
      message:
        backendMessage ||
        "Too many requests. Please wait a moment and try again.",
      errors,
    });
  }

  if (status === 502 || status === 503 || status === 504) {
    return createApiError({
      status,
      code: "SERVER_UNAVAILABLE",
      message:
        "The server is temporarily unavailable. Please try again in a moment.",
      errors,
    });
  }

  if (status >= 500) {
    return createApiError({
      status,
      code: "SERVER_ERROR",
      message:
        backendMessage && backendMessage !== "Internal server error."
          ? backendMessage
          : "Something went wrong on the server. Please try again.",
      errors,
    });
  }

  return createApiError({
    status,
    code: errors.length > 0 ? "VALIDATION_ERROR" : "REQUEST_ERROR",
    message: backendMessage || "The request could not be completed.",
    errors,
  });
}

export function getErrorMessage(error, fallback = "Something went wrong.") {
  return error?.message || fallback;
}

/* ------------------------------------------------------------ interceptors */

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.skipAuth) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
    config._hadAuthToken = true;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const config = error?.config || {};
    const isLoginRequest = String(config.url || "").includes("/auth/login");

    if (status === 401 && config._hadAuthToken && !isLoginRequest) {
      clearStoredToken();
      const normalized = normalizeApiError(error);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(AUTH_EXPIRED_EVENT, {
            detail: {
              message:
                normalized.message ||
                "Your session has expired. Please log in again.",
            },
          }),
        );
      }
      return Promise.reject(normalized);
    }

    return Promise.reject(normalizeApiError(error));
  },
);

/**
 * Thin request wrapper that returns only the parsed response body.
 * All errors are already normalized by the response interceptor.
 */
export async function apiRequest(config) {
  const response = await api.request(config);
  return response.data;
}

export { api };
export default api;
