import { describe, it, expect, beforeEach } from "vitest";
import {
  PENDING_LEGAL_ACCEPTANCE_TTL_MS,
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

  it("should return the saved version once and then forget it", () => {
    savePendingLegalAcceptance(storage, "2026-12-10", 1_000);

    expect(takePendingLegalAcceptance(storage, 2_000)).toBe("2026-12-10");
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
  });

  it("should do nothing without storage", () => {
    expect(() => {
      savePendingLegalAcceptance(undefined, "2026-12-10");
    }).not.toThrow();
    expect(takePendingLegalAcceptance(undefined)).toBeNull();
  });
});
