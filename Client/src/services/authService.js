import { apiRequest, setStoredToken, clearStoredToken } from "./api";
import { normalizeAdmin } from "./adapters";

/**
 * Authenticate an admin against POST /api/auth/login.
 * The caller (AuthContext) stores the returned bearer token in sessionStorage.
 */
export async function loginAdmin({ email, password }) {
  const body = await apiRequest({
    url: "/auth/login",
    method: "post",
    data: { email, password },
  });

  return {
    token: body.token,
    tokenType: body.tokenType || "Bearer",
    expiresIn: body.expiresIn,
    admin: normalizeAdmin(body.admin),
    message: body.message || "Login successful.",
  };
}

export async function fetchCurrentAdmin() {
  const body = await apiRequest({
    url: "/auth/me",
    method: "get",
  });
  return normalizeAdmin(body.admin);
}

/**
 * Ask the backend to complete logout, then always discard the local token.
 * Bearer tokens are stateless, so clearing sessionStorage is the real logout.
 */
export async function logoutAdmin() {
  try {
    await apiRequest({
      url: "/auth/logout",
      method: "post",
      data: {},
    });
  } catch {
    // The local session must still be cleared if the API is unreachable.
  } finally {
    clearStoredToken();
  }
}

export { setStoredToken, clearStoredToken };
