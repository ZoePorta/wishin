import { describe, it, expect } from "vitest";
import {
  SESSION_TIMEOUT_MESSAGE,
  classifySessionRefreshError,
} from "./session-refresh-errors";

/** Mimics react-native-appwrite's AppwriteException (message + numeric code). */
function appwriteError(code: number, message = "Appwrite error") {
  return Object.assign(new Error(message), { name: "AppwriteException", code });
}

const isNetworkError = (err: unknown) =>
  err instanceof TypeError && err.message === "Network request failed";

describe("classifySessionRefreshError", () => {
  it("keeps the user and does not report a lost connection", () => {
    expect(
      classifySessionRefreshError(
        new TypeError("Network request failed"),
        isNetworkError,
      ),
    ).toEqual({ keepUser: true, report: false });
  });

  it("keeps the user and does not report a timeout", () => {
    expect(
      classifySessionRefreshError(
        new Error(SESSION_TIMEOUT_MESSAGE),
        isNetworkError,
      ),
    ).toEqual({ keepUser: true, report: false });
    expect(
      classifySessionRefreshError(
        appwriteError(0, "Network timeout"),
        isNetworkError,
      ),
    ).toEqual({ keepUser: true, report: false });
  });

  it("keeps the user but reports server errors and rate limits", () => {
    expect(
      classifySessionRefreshError(appwriteError(503), isNetworkError),
    ).toEqual({ keepUser: true, report: true });
    expect(
      classifySessionRefreshError(appwriteError(429), isNetworkError),
    ).toEqual({ keepUser: true, report: true });
  });

  it("drops the user and reports anything unexpected", () => {
    expect(
      classifySessionRefreshError(appwriteError(400), isNetworkError),
    ).toEqual({ keepUser: false, report: true });
    expect(
      classifySessionRefreshError(new Error("boom"), isNetworkError),
    ).toEqual({ keepUser: false, report: true });
  });
});
