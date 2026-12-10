import { describe, it, expect, beforeEach } from "vitest";
import {
  PENDING_LEGAL_ACCEPTANCE_TTL_MS,
  REGISTRATION_CLOCK_SKEW_MS,
  bindPendingLegalAcceptance,
  clearPendingLegalAcceptance,
  pendingAcceptanceAppliesTo,
  savePendingLegalAcceptance,
  takePendingLegalAcceptance,
} from "./pending-legal-acceptance";
import type { KeyValueStorage } from "../../utils/pending-purchase";

/** In-memory `Storage` for tests. */
function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

describe("pending legal acceptance", () => {
  let storage: ReturnType<typeof memoryStorage>;

  beforeEach(() => {
    storage = memoryStorage();
  });

  it("should return the saved acceptance once and then forget it", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", "google", 1_000);

    expect(takePendingLegalAcceptance(storage, 2_000)).toEqual({
      version: "2026-12-10",
      createdAt: 1_000,
      method: "google",
    });
    expect(takePendingLegalAcceptance(storage, 2_000)).toBeNull();
  });

  it("should bind an email sign-up to the account it created", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", "email", 1_000);
    bindPendingLegalAcceptance(storage, "user-1");

    expect(takePendingLegalAcceptance(storage, 2_000)).toEqual({
      version: "2026-12-10",
      createdAt: 1_000,
      method: "email",
      memberId: "user-1",
    });
  });

  it("should not bind a Google sign-up: the redirect decides the account", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", "google", 1_000);
    bindPendingLegalAcceptance(storage, "user-1");

    expect(
      takePendingLegalAcceptance(storage, 2_000)?.memberId,
    ).toBeUndefined();
  });

  it("should forget it when the sign-up fails", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", "email", 1_000);
    clearPendingLegalAcceptance(storage);

    expect(takePendingLegalAcceptance(storage, 2_000)).toBeNull();
  });

  it("should expire, so it never applies to a later, unrelated sign-in", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", "google", 0);

    expect(
      takePendingLegalAcceptance(storage, PENDING_LEGAL_ACCEPTANCE_TTL_MS + 1),
    ).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("should ignore a tampered or corrupt value", () => {
    storage.setItem("wishin.pendingLegalAcceptance", "{not json");
    expect(takePendingLegalAcceptance(storage, 0)).toBeNull();

    storage.setItem(
      "wishin.pendingLegalAcceptance",
      JSON.stringify({ version: "<script>", createdAt: 0, method: "google" }),
    );
    expect(takePendingLegalAcceptance(storage, 0)).toBeNull();

    storage.setItem(
      "wishin.pendingLegalAcceptance",
      JSON.stringify({ version: "2026-12-10", createdAt: 0, method: "other" }),
    );
    expect(takePendingLegalAcceptance(storage, 0)).toBeNull();
  });

  it("should do nothing without storage", () => {
    expect(() => {
      savePendingLegalAcceptance(undefined, "2026-12-10", "email");
      bindPendingLegalAcceptance(undefined, "user-1");
      clearPendingLegalAcceptance(undefined);
    }).not.toThrow();
    expect(takePendingLegalAcceptance(undefined)).toBeNull();
  });
});

describe("pendingAcceptanceAppliesTo", () => {
  const createdAt = Date.parse("2026-12-10T10:00:00Z");

  it("should apply an email sign-up only to the account it created", () => {
    const pending = {
      version: "2026-12-10",
      createdAt,
      method: "email" as const,
      memberId: "user-1",
    };

    expect(
      pendingAcceptanceAppliesTo(pending, { id: "user-1", registeredAt: null }),
    ).toBe(true);
    expect(
      pendingAcceptanceAppliesTo(pending, { id: "user-2", registeredAt: null }),
    ).toBe(false);
  });

  it("should not apply an email sign-up that never succeeded", () => {
    const pending = {
      version: "2026-12-10",
      createdAt,
      method: "email" as const,
    };

    expect(
      pendingAcceptanceAppliesTo(pending, { id: "user-1", registeredAt: null }),
    ).toBe(false);
  });

  it("should apply a Google sign-up only to an account created after the boxes were ticked", () => {
    const pending = {
      version: "2026-12-10",
      createdAt,
      method: "google" as const,
    };

    expect(
      pendingAcceptanceAppliesTo(pending, {
        id: "user-1",
        registeredAt: new Date(createdAt + 30_000),
      }),
    ).toBe(true);
    // An existing account signed in with Google (or from another tab) did not sign up now.
    expect(
      pendingAcceptanceAppliesTo(pending, {
        id: "user-1",
        registeredAt: new Date("2026-11-01T10:00:00Z"),
      }),
    ).toBe(false);
    expect(
      pendingAcceptanceAppliesTo(pending, { id: "user-1", registeredAt: null }),
    ).toBe(false);
  });

  it("should tolerate a device clock slightly ahead of the server", () => {
    const pending = {
      version: "2026-12-10",
      createdAt,
      method: "google" as const,
    };

    expect(
      pendingAcceptanceAppliesTo(pending, {
        id: "user-1",
        registeredAt: new Date(createdAt - REGISTRATION_CLOCK_SKEW_MS + 1),
      }),
    ).toBe(true);
  });
});
