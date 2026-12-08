import { describe, it, expect, vi, beforeEach } from "vitest";

const reportError = vi.hoisted(() => vi.fn(() => "event-1"));
vi.mock("./observability", () => ({ reportError }));

import { logOutAndReconcile } from "./logout";

describe("logOutAndReconcile", () => {
  let logout: ReturnType<typeof vi.fn<() => Promise<void>>>;
  let refetch: ReturnType<typeof vi.fn<() => Promise<string | null>>>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    logout = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    refetch = vi.fn<() => Promise<string | null>>().mockResolvedValue(null);
  });

  it("logs out and refreshes the user", async () => {
    await expect(logOutAndReconcile({ logout, refetch })).resolves.toBe(true);

    expect(refetch).toHaveBeenCalledOnce();
    expect(reportError).not.toHaveBeenCalled();
  });

  it("refreshes the user even when logging out fails", async () => {
    // The stored session is forgotten even if the server call fails (ADR 035), so the UI must
    // stop showing the user as signed in.
    logout.mockRejectedValue(new Error("Failed to fetch"));

    await expect(logOutAndReconcile({ logout, refetch })).resolves.toBe(false);

    expect(refetch).toHaveBeenCalledOnce();
  });

  it("reports unexpected logout failures", async () => {
    const error = Object.assign(new Error("Server error"), { code: 500 });
    logout.mockRejectedValue(error);

    await logOutAndReconcile({ logout, refetch });

    expect(reportError).toHaveBeenCalledWith(error, undefined, {
      flow: "logout",
    });
  });

  it("does not report connection failures", async () => {
    logout.mockRejectedValue(new TypeError("Failed to fetch"));

    await logOutAndReconcile({ logout, refetch });

    expect(reportError).not.toHaveBeenCalled();
  });

  it("reports a failed refresh without throwing", async () => {
    const error = new Error("refetch failed");
    refetch.mockRejectedValue(error);

    await expect(logOutAndReconcile({ logout, refetch })).resolves.toBe(true);

    expect(reportError).toHaveBeenCalledWith(error, undefined, {
      flow: "logout",
    });
  });
});
