/** The browser surface used here, injectable for tests. */
export interface CallbackWindow {
  location: { href: string };
  history: {
    replaceState(state: unknown, title: string, url: string): void;
  };
}

/** The callback URL taken out of the address bar, until `CoreProvider` uses it. */
let capturedUrl: string | null = null;

/**
 * Removes the Google sign-in credentials (`?userId=…&secret=…`) from the address bar and keeps
 * the original URL for {@link takeOAuthCallbackUrl}.
 *
 * Call it before Sentry starts: Session Replay records the page URL when it starts, and masking
 * text does not hide URLs, so a failed sign-in could otherwise send the secret to Sentry
 * (ADR 033).
 *
 * @param win - The browser window, or `undefined` outside a browser (no-op).
 */
export function stripOAuthCallbackCredentials(
  win: CallbackWindow | undefined,
): void {
  if (!win) return;
  const url = new URL(win.location.href);
  if (!url.searchParams.has("secret")) return;

  capturedUrl = win.location.href;
  const cleanUrl = url.origin + url.pathname;
  win.history.replaceState({ path: cleanUrl }, "", cleanUrl);
}

/**
 * Returns the callback URL removed by {@link stripOAuthCallbackCredentials}, once.
 *
 * @returns The original callback URL, or `null` if there was none or it was already taken.
 */
export function takeOAuthCallbackUrl(): string | null {
  const url = capturedUrl;
  capturedUrl = null;
  return url;
}
