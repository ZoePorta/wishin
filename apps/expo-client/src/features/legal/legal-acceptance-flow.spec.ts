import { describe, it, expect, vi } from "vitest";
import { resolveLegalAcceptance } from "./legal-acceptance-flow";

const deps = (
  overrides: Partial<Parameters<typeof resolveLegalAcceptance>[0]>,
) => ({
  requiredVersion: "2026-12-10",
  hasAccepted: vi.fn().mockResolvedValue(false),
  takePending: vi.fn().mockResolvedValue(null),
  accept: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe("resolveLegalAcceptance", () => {
  it("should not ask a member who already accepted, nor consume the pending acceptance", async () => {
    const d = deps({ hasAccepted: vi.fn().mockResolvedValue(true) });

    await expect(resolveLegalAcceptance(d)).resolves.toBe("accepted");
    expect(d.takePending).not.toHaveBeenCalled();
    expect(d.accept).not.toHaveBeenCalled();
  });

  it("should record the boxes ticked at sign-up instead of asking again", async () => {
    const d = deps({ takePending: vi.fn().mockResolvedValue("2026-12-10") });

    await expect(resolveLegalAcceptance(d)).resolves.toBe("accepted");
    expect(d.accept).toHaveBeenCalledWith("2026-12-10");
  });

  it("should ask when nothing was accepted", async () => {
    const d = deps({});

    await expect(resolveLegalAcceptance(d)).resolves.toBe("needs-acceptance");
    expect(d.accept).not.toHaveBeenCalled();
  });

  it("should ask when the pending acceptance is for an outdated version", async () => {
    const d = deps({ takePending: vi.fn().mockResolvedValue("2026-01-01") });

    await expect(resolveLegalAcceptance(d)).resolves.toBe("needs-acceptance");
    expect(d.accept).not.toHaveBeenCalled();
  });

  it("should ask when recording the pending acceptance fails", async () => {
    const d = deps({
      takePending: vi.fn().mockResolvedValue("2026-12-10"),
      accept: vi.fn().mockRejectedValue(new Error("offline")),
    });

    await expect(resolveLegalAcceptance(d)).resolves.toBe("needs-acceptance");
  });

  it("should ask when the pending acceptance can't be checked (e.g. offline)", async () => {
    const d = deps({
      takePending: vi.fn().mockRejectedValue(new Error("offline")),
    });

    await expect(resolveLegalAcceptance(d)).resolves.toBe("needs-acceptance");
    expect(d.accept).not.toHaveBeenCalled();
  });

  it("should let a failed check propagate, so the caller decides", async () => {
    const d = deps({
      hasAccepted: vi.fn().mockRejectedValue(new Error("offline")),
    });

    await expect(resolveLegalAcceptance(d)).rejects.toThrow("offline");
  });
});
