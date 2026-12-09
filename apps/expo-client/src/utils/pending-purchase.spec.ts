import { describe, it, expect, beforeEach } from "vitest";
import {
  PENDING_PURCHASE_TTL_MS,
  clearPendingPurchase,
  discardPendingPurchaseOnPageRestore,
  peekPendingPurchase,
  savePendingPurchase,
  shouldDiscardPendingPurchase,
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

  describe("discardPendingPurchaseOnPageRestore", () => {
    /** Minimal window that records its `pageshow` listener. */
    function createWindow() {
      let listener: ((event: { persisted: boolean }) => void) | null = null;
      return {
        addEventListener: (
          _type: "pageshow",
          cb: (event: { persisted: boolean }) => void,
        ) => {
          listener = cb;
        },
        removeEventListener: () => {
          listener = null;
        },
        fire: (persisted: boolean) => {
          listener?.({ persisted });
        },
        hasListener: () => listener !== null,
      };
    }

    it("discards the purchase when the page comes back from the back-forward cache", () => {
      const win = createWindow();
      discardPendingPurchaseOnPageRestore(win, storage);
      savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);

      win.fire(true);

      expect(peekPendingPurchase(storage, NOW)).toBeNull();
    });

    it("keeps the purchase on a normal page load", () => {
      const win = createWindow();
      discardPendingPurchaseOnPageRestore(win, storage);
      savePendingPurchase(storage, { wishlistId: "w1", itemId: "i1" }, NOW);

      win.fire(false);

      expect(peekPendingPurchase(storage, NOW)).not.toBeNull();
    });

    it("removes the listener on cleanup and is a no-op without a window", () => {
      const win = createWindow();
      const cleanup = discardPendingPurchaseOnPageRestore(win, storage);
      cleanup();
      expect(win.hasListener()).toBe(false);

      expect(() => {
        discardPendingPurchaseOnPageRestore(undefined, storage)();
      }).not.toThrow();
    });
  });

  describe("shouldDiscardPendingPurchase", () => {
    const resolved = { loading: false, isSessionReliable: true };

    it("discards it once a session without a registered user is confirmed", () => {
      expect(
        shouldDiscardPendingPurchase({ ...resolved, sessionType: null }),
      ).toBe(true);
      expect(
        shouldDiscardPendingPurchase({ ...resolved, sessionType: "anonymous" }),
      ).toBe(true);
    });

    it("keeps it for a registered user, who completes it", () => {
      expect(
        shouldDiscardPendingPurchase({
          ...resolved,
          sessionType: "registered",
        }),
      ).toBe(false);
    });

    it("keeps it while the user is loading", () => {
      expect(
        shouldDiscardPendingPurchase({
          loading: true,
          isSessionReliable: false,
          sessionType: null,
        }),
      ).toBe(false);
    });

    it("keeps it while the session is indeterminate (e.g. a network error after Google sign-in)", () => {
      expect(
        shouldDiscardPendingPurchase({
          loading: false,
          isSessionReliable: false,
          sessionType: null,
        }),
      ).toBe(false);
    });
  });
});
