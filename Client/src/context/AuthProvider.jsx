import { useCallback, useEffect, useMemo, useState } from "react";
import AuthContext from "./AuthContext";
import {
  AUTH_EXPIRED_EVENT,
  clearStoredToken,
  getStoredToken,
} from "../services/api";
import {
  fetchCurrentAdmin,
  loginAdmin,
  logoutAdmin,
  setStoredToken,
} from "../services/authService";

/**
 * Owns the real admin session. Bearer tokens live in sessionStorage (scoped
 * to this tab); the admin identity is always confirmed with GET /api/auth/me
 * when the app loads instead of trusting any client-only flag.
 */
export default function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [sessionMessage, setSessionMessage] = useState("");

  // Restore a saved session from sessionStorage by asking the backend who the
  // token belongs to. Invalid/expired tokens are discarded.
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!getStoredToken()) {
        if (active) setInitializing(false);
        return;
      }

      try {
        const currentAdmin = await fetchCurrentAdmin();
        if (active) {
          setAdmin(currentAdmin);
          setInitializing(false);
        }
      } catch (error) {
        clearStoredToken();
        if (active) {
          setAdmin(null);
          setSessionMessage(
            error?.isUnauthorized
              ? error.message ||
                  "Your session has expired. Please log in again."
              : error?.message ||
                  "We couldn't verify your session. Please log in again.",
          );
          setInitializing(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  // Any protected request that receives a 401 notifies the provider so the
  // admin is signed out and redirected to the login page.
  useEffect(() => {
    function handleAuthExpired(event) {
      clearStoredToken();
      setAdmin(null);
      setInitializing(false);
      setSessionMessage(
        event?.detail?.message ||
          "Your session has expired. Please log in again.",
      );
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () =>
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const result = await loginAdmin({ email, password });
    setStoredToken(result.token);
    setAdmin(result.admin);
    setSessionMessage("");
    return result.admin;
  }, []);

  const logout = useCallback(async () => {
    await logoutAdmin();
    setAdmin(null);
    setSessionMessage("");
  }, []);

  const clearSessionMessage = useCallback(() => {
    setSessionMessage("");
  }, []);

  const value = useMemo(
    () => ({
      admin,
      isAuthenticated: Boolean(admin),
      initializing,
      login,
      logout,
      sessionMessage,
      clearSessionMessage,
    }),
    [
      admin,
      initializing,
      login,
      logout,
      sessionMessage,
      clearSessionMessage,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
