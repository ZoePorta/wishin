import { describe, it, expect, beforeEach } from "vitest";
import {
  PENDING_LEGAL_ACCEPTANCE_TTL_MS,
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
    savePendingLegalAcceptance(storage, "2026-12-10", 1_000);

    expect(takePendingLegalAcceptance(storage, 2_000)).toEqual({
      version: "2026-12-10",
      createdAt: 1_000,
    });
    expect(takePendingLegalAcceptance(storage, 2_000)).toBeNull();
  });

  it("should bind it to the account the sign-up signed into", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", 1_000);
    bindPendingLegalAcceptance(storage, "user-1");

    expect(takePendingLegalAcceptance(storage, 2_000)).toEqual({
      version: "2026-12-10",
      createdAt: 1_000,
      memberId: "user-1",
    });
  });

  it("should never rebind it to another account", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", 1_000);
    bindPendingLegalAcceptance(storage, "user-1");
    bindPendingLegalAcceptance(storage, "user-2");

    expect(takePendingLegalAcceptance(storage, 2_000)?.memberId).toBe("user-1");
  });

  it("should not create one when binding without a pending acceptance (e.g. a login)", () => {
    bindPendingLegalAcceptance(storage, "user-1");

    expect(storage.data.size).toBe(0);
  });

  it("should forget it when the sign-up fails", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", 1_000);
    clearPendingLegalAcceptance(storage);

    expect(takePendingLegalAcceptance(storage, 2_000)).toBeNull();
  });

  it("should expire, so it never applies to a later, unrelated sign-in", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", 0);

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
      JSON.stringify({ version: "<script>", createdAt: 0 }),
    );
    expect(takePendingLegalAcceptance(storage, 0)).toBeNull();

    storage.setItem(
      "wishin.pendingLegalAcceptance",
      JSON.stringify({ version: "2026-12-10", createdAt: 0, memberId: 7 }),
    );
    expect(takePendingLegalAcceptance(storage, 0)).toBeNull();
  });

  it("should do nothing without storage", () => {
    expect(() => {
      savePendingLegalAcceptance(undefined, "2026-12-10");
      bindPendingLegalAcceptance(undefined, "user-1");
      clearPendingLegalAcceptance(undefined);
    }).not.toThrow();
    expect(takePendingLegalAcceptance(undefined)).toBeNull();
  });
});

describe("pendingAcceptanceAppliesTo", () => {
  const pending = { version: "2026-12-10", createdAt: 0 };

  it("should apply only to the account it was bound to", () => {
    const bound = { ...pending, memberId: "user-1" };

    expect(pendingAcceptanceAppliesTo(bound, "user-1")).toBe(true);
    expect(pendingAcceptanceAppliesTo(bound, "user-2")).toBe(false);
  });

  it("should not apply a sign-up that never finished (e.g. abandoned in another tab)", () => {
    expect(pendingAcceptanceAppliesTo(pending, "user-1")).toBe(false);
  });
});
