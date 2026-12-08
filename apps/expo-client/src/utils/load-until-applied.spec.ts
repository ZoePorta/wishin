import { describe, it, expect, vi } from "vitest";
import { loadUntilApplied } from "./load-until-applied";

describe("loadUntilApplied", () => {
  it("returns the ID of a load that was applied", async () => {
    const load = vi.fn().mockResolvedValue({ id: "guest-1", applied: true });

    await expect(loadUntilApplied(load)).resolves.toBe("guest-1");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("loads again when a newer load superseded it", async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({ id: "guest-1", applied: false })
      .mockResolvedValueOnce({ id: "guest-1", applied: true });

    await expect(loadUntilApplied(load)).resolves.toBe("guest-1");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("returns null when no load is applied, even if one found an ID", async () => {
    const load = vi.fn().mockResolvedValue({ id: "guest-1", applied: false });

    await expect(loadUntilApplied(load, 2)).resolves.toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("returns null when the applied load found no user", async () => {
    const load = vi.fn().mockResolvedValue({ id: null, applied: true });

    await expect(loadUntilApplied(load)).resolves.toBeNull();
  });
});
