import { describe, it, expect, vi } from "vitest";
import { refreshSessionAfterSignIn } from "./session-after-sign-in";

/** Resolves immediately, recording the requested delays. */
function createWait() {
  const delays: number[] = [];
  const wait = (ms: number) => {
    delays.push(ms);
    return Promise.resolve();
  };
  return { wait, delays };
}

describe("refreshSessionAfterSignIn", () => {
  it("returns the user ID when the first refresh succeeds, without waiting", async () => {
    const refetch = vi.fn().mockResolvedValue("user-1");
    const { wait, delays } = createWait();

    await expect(refreshSessionAfterSignIn(refetch, { wait })).resolves.toBe(
      "user-1",
    );
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  it("retries only the refresh until it succeeds", async () => {
    const refetch = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce("user-1");
    const { wait, delays } = createWait();

    await expect(refreshSessionAfterSignIn(refetch, { wait })).resolves.toBe(
      "user-1",
    );
    expect(refetch).toHaveBeenCalledTimes(3);
    expect(delays).toHaveLength(2);
  });

  it("returns null after the last attempt fails", async () => {
    const refetch = vi.fn().mockResolvedValue(null);
    const { wait } = createWait();

    await expect(
      refreshSessionAfterSignIn(refetch, { wait, attempts: 2 }),
    ).resolves.toBeNull();
    expect(refetch).toHaveBeenCalledTimes(2);
  });

  it("treats a thrown refresh as a failed attempt", async () => {
    const refetch = vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce("user-1");
    const { wait } = createWait();

    await expect(refreshSessionAfterSignIn(refetch, { wait })).resolves.toBe(
      "user-1",
    );
  });

  it("stops retrying once the sign-in is no longer current", async () => {
    const refetch = vi.fn().mockResolvedValue(null);
    const { wait } = createWait();
    let current = true;
    const waitThenClose = async (ms: number) => {
      await wait(ms);
      current = false; // The modal was closed during the first wait.
    };

    await expect(
      refreshSessionAfterSignIn(refetch, {
        wait: waitThenClose,
        isCurrent: () => current,
      }),
    ).resolves.toBeNull();
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("always refreshes once, even if the sign-in is no longer current, so the app learns about the new session", async () => {
    const refetch = vi.fn().mockResolvedValue(null);
    const { wait } = createWait();

    await expect(
      refreshSessionAfterSignIn(refetch, { wait, isCurrent: () => false }),
    ).resolves.toBeNull();
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
