import { configureApi } from "./api.js";

let currentUser = null;
let authReady = false;

const TOKEN_STORAGE_KEY = "smmmaria_token";

/**
 * Auto Buy authenticates with the same custom JWT used by the main SMMARIA
 * panel. The Auto Buy server verifies the signature and derives the UID.
 * Decoding the payload here is only for displaying signed-in state; it is
 * never treated as server-side authentication.
 */
function readMainPanelToken() {
  try {
    return window.localStorage?.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function decodeJwtPayload(token) {
  try {
    const part = String(token).split(".")[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export async function getAuthToken() {
  // This is the main panel's existing token, not a Firebase ID token.
  return readMainPanelToken() || null;
}

export async function initializeAuth() {
  configureApi({ getToken: getAuthToken });

  const token = await getAuthToken();
  const claims = token ? decodeJwtPayload(token) : null;
  const globalUser = window.SMMARIA_USER || null;
  const uid = claims?.id || globalUser?.uid || globalUser?.id || "";

  currentUser = uid
    ? {
        uid: String(uid),
        email: globalUser?.email || "",
        displayName: globalUser?.displayName || globalUser?.username || ""
      }
    : null;

  authReady = true;

  if (!currentUser) {
    document.dispatchEvent(new CustomEvent("autobuy:unauthenticated"));
    return null;
  }

  document.dispatchEvent(new CustomEvent("autobuy:authenticated", { detail: currentUser }));
  return currentUser;
}

export function getCurrentUser() {
  return currentUser;
}

export function isAuthReady() {
  return authReady;
}

export async function requireAuthenticatedUser() {
  const user = currentUser || await initializeAuth();
  const token = await getAuthToken();

  if (!user?.uid || !token) {
    throw new Error("Please sign in to your SMMARIA account before using Auto Buy.");
  }
  return user;
}
