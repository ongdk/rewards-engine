const AUTH_TOKEN_STORAGE_KEY = "rewards-engine:auth-token";
const AUTH_USER_STORAGE_KEY = "rewards-engine:auth-user";
const AUTH_TOKEN_EVENT = "rewards-engine:auth-token-change";

export type StoredUser = {
  id: string;
  name: string;
};

const SERVER_USER_SNAPSHOT: StoredUser | null = null;

let cachedUserRaw: string | null | undefined;
let cachedUser: StoredUser | null = null;

function canUseStorage() {
  return typeof window !== "undefined";
}

function invalidateStoredUserCache() {
  cachedUserRaw = undefined;
  cachedUser = null;
}

export function getAuthToken() {
  if (!canUseStorage()) {
    return null;
  }

  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string) {
  if (!canUseStorage()) {
    return;
  }

  window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
  window.dispatchEvent(new Event(AUTH_TOKEN_EVENT));
}

export function clearAuthToken() {
  if (!canUseStorage()) {
    return;
  }

  window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
  invalidateStoredUserCache();
  window.dispatchEvent(new Event(AUTH_TOKEN_EVENT));
}

export function getStoredUser(): StoredUser | null {
  if (!canUseStorage()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (raw === cachedUserRaw) {
      return cachedUser;
    }

    cachedUserRaw = raw;
    cachedUser = raw ? (JSON.parse(raw) as StoredUser) : null;
    return cachedUser;
  } catch {
    invalidateStoredUserCache();
    return null;
  }
}

/** Stable null for useSyncExternalStore getServerSnapshot (SSR + hydration). */
export function getStoredUserServerSnapshot() {
  return SERVER_USER_SNAPSHOT;
}

export function setStoredUser(user: StoredUser) {
  if (!canUseStorage()) {
    return;
  }

  const raw = JSON.stringify(user);
  window.localStorage.setItem(AUTH_USER_STORAGE_KEY, raw);
  cachedUserRaw = raw;
  cachedUser = user;
  window.dispatchEvent(new Event(AUTH_TOKEN_EVENT));
}

export function subscribeToAuthTokenChange(callback: () => void) {
  if (!canUseStorage()) {
    return () => {};
  }

  const handler = () => callback();
  window.addEventListener(AUTH_TOKEN_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(AUTH_TOKEN_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
