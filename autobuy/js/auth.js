import { api, configureApi } from "./api.js";
import { CONFIG } from "./config.js";

let currentUser = null;
let authReady = false;

function firebaseAuth() {
  return window.firebase?.auth?.() || window.smmariaAuth || null;
}

export async function getAuthToken() {
  const auth = firebaseAuth();
  const user = auth?.currentUser || window.SMMARIA_USER || null;
  if (!user) return null;
  if (typeof user.getIdToken === "function") return user.getIdToken();
  return user.token || null;
}

export async function initializeAuth() {
  configureApi({ getToken: getAuthToken });
  const auth = firebaseAuth();
  if (auth?.onAuthStateChanged) {
    await new Promise(resolve => {
      const unsubscribe = auth.onAuthStateChanged(async user => {
        currentUser = user ? { uid: user.uid, email: user.email || "", displayName: user.displayName || "" } : null;
        authReady = true;
        unsubscribe?.();
        resolve();
      });
    });
  } else {
    const user = window.SMMARIA_USER || null;
    currentUser = user ? { uid: user.uid || user.id, email: user.email || "", displayName: user.displayName || "" } : null;
    authReady = true;
  }
  if (!currentUser?.uid) {
    document.dispatchEvent(new CustomEvent("autobuy:unauthenticated"));
    return null;
  }
  document.dispatchEvent(new CustomEvent("autobuy:authenticated", { detail: currentUser }));
  return currentUser;
}

export function getCurrentUser() { return currentUser; }
export function isAuthReady() { return authReady; }

export async function requireAuthenticatedUser() {
  const user = currentUser || await initializeAuth();
  if (!user?.uid) throw new Error("Please sign in to SMMARIA before using Auto Buy.");
  return user;
}
