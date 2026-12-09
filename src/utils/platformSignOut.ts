// After the app ends a platform session on purpose (sign-out, a new email),
// it leaves for the platform sign-in with a full page load and a notice.
//
// A router navigation is not enough here: clearing the sign-in re-renders the
// route guard (ProtectedRoute) at once, and its redirect to the company
// sign-in "/" lands before the lower-priority router navigation does.

export const PLATFORM_LOGIN_PATH = "/platform/login";

const NOTICE_KEY = "platformSignInNotice";

/** Go to the platform sign-in page, which then shows `notice` once. */
export function leaveForPlatformLogin(notice: string) {
  try {
    sessionStorage.setItem(NOTICE_KEY, notice);
  } catch {
    // Storage blocked or full: sign-in still opens, without the notice.
  }
  window.location.replace(PLATFORM_LOGIN_PATH);
}

/** The notice left by leaveForPlatformLogin, or "". */
export function readPlatformNotice(): string {
  try {
    return sessionStorage.getItem(NOTICE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function clearPlatformNotice() {
  try {
    sessionStorage.removeItem(NOTICE_KEY);
  } catch {
    // Nothing to clear.
  }
}
