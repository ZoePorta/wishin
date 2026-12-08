import { describe, it, expect, beforeEach } from "vitest";
import {
  PENDING_PURCHASE_TTL_MS,
  clearPendingPurchase,
  peekPendingPurchase,
  savePendingPurchase,
  takePendingPurchase,
  type KeyValueStorage,
} from "./pending-purchase";

/** In-memory stand-in for `sessionStorage`. */
function createStorage(): KeyValueStorage & { data: Map<string, string> } {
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

/** Storage whose every call throws, like Safari private mode or blocked site data. */
const throwingStorage: KeyValueStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

describe("pending purchase", () => {
  const NOW = 1_000_000;
  let storage: ReturnType<typeof createStorage>;

  beforeEach(() => {
    storage = createStorage();
  });

  it("returns the saved purchase while it is fresh", () => {
    savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);

    expect(peekPendingPurchase(storage, NOW + 1000)).toEqual({
      wishlistId: "w1",
      itemId: "i1",
    });
  });

  it("peek keeps the purchase, take removes it", () => {
    savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);

    peekPendingPurchase(storage, NOW);
    expect(takePendingPurchase(storage, NOW)).toEqual({
      wishlistId: "w1",
      itemId: "i1",
    });
    expect(takePendingPurchase(storage, NOW)).toBeNull();
  });

  it("ignores and removes an expired purchase", () => {
    savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);

    expect(
      peekPendingPurchase(storage, NOW + PENDING_PURCHASE_TTL_MS + 1),
    ).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("ignores and removes malformed data", () => {
    storage.setItem("wishin.pendingPurchase", "{not json");
    expect(peekPendingPurchase(storage, NOW)).toBeNull();
    expect(storage.data.size).toBe(0);

    storage.setItem(
      "wishin.pendingPurchase",
      JSON.stringify({ wishlistId: 1, itemId: "i1", createdAt: NOW }),
    );
    expect(peekPendingPurchase(storage, NOW)).toBeNull();
  });

  it("rejects ids that could escape the wishlist route", () => {
    savePendingPurchase(
      storage,
      { wishlistId: "../owner/dashboard", itemId: "i1" },
      NOW,
    );
    expect(peekPendingPurchase(storage, NOW)).toBeNull();
  });

  it("clears the purchase", () => {
    savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);
    clearPendingPurchase(storage);
    expect(peekPendingPurchase(storage, NOW)).toBeNull();
  });

  it("is a no-op without storage or when storage throws", () => {
    expect(() => {
      savePendingPurchase(undefined, { wishlistId: "w1", itemId: "i1" }, NOW);
      savePendingPurchase(
        throwingStorage,
        { wishlistId: "w1", itemId: "i1" },
        NOW,
      );
      clearPendingPurchase(throwingStorage);
    }).not.toThrow();
    expect(peekPendingPurchase(undefined, NOW)).toBeNull();
    expect(takePendingPurchase(throwingStorage, NOW)).toBeNull();
  });
});
