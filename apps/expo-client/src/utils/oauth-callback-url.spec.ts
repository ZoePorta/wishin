import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  stripOAuthCallbackCredentials,
  takeOAuthCallbackUrl,
} from "./oauth-callback-url";

/** A minimal browser window whose history updates its location. */
function fakeWindow(href: string) {
  const win = {
    location: { href },
    history: {
      replaceState: vi.fn((_state: unknown, _title: string, url: string) => {
        win.location.href = url;
      }),
    },
  };
  return win;
}

describe("OAuth callback URL", () => {
  beforeEach(() => {
    // Drop anything left by a previous test.
    takeOAuthCallbackUrl();
  });

  it("removes the credentials from the address bar and keeps the URL for later", () => {
    const callback =
      "https://wishin.es/owner/dashboard?userId=user-1&secret=token-1";
    const win = fakeWindow(callback);

    stripOAuthCallbackCredentials(win);

    expect(win.location.href).toBe("https://wishin.es/owner/dashboard");
    expect(takeOAuthCallbackUrl()).toBe(callback);
  });

  it("hands the URL over only once", () => {
    stripOAuthCallbackCredentials(
      fakeWindow("https://wishin.es/?userId=user-1&secret=token-1"),
    );

    takeOAuthCallbackUrl();

    expect(takeOAuthCallbackUrl()).toBeNull();
  });

  it("leaves URLs without credentials alone", () => {
    const win = fakeWindow("https://wishin.es/?oauth_error=cancelled");

    stripOAuthCallbackCredentials(win);

    expect(win.history.replaceState).not.toHaveBeenCalled();
    expect(takeOAuthCallbackUrl()).toBeNull();
  });

  it("does nothing outside a browser", () => {
    expect(() => {
      stripOAuthCallbackCredentials(undefined);
    }).not.toThrow();
    expect(takeOAuthCallbackUrl()).toBeNull();
  });
});
