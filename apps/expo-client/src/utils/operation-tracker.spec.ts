import { describe, it, expect } from "vitest";
import { createOperationTracker } from "./operation-tracker";

describe("createOperationTracker", () => {
  it("reports the latest operation as current", () => {
    const tracker = createOperationTracker();
    const isCurrent = tracker.start();
    expect(isCurrent()).toBe(true);
  });

  it("makes an operation stale once a newer one starts", () => {
    const tracker = createOperationTracker();
    const first = tracker.start();
    const second = tracker.start();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });

  it("makes every running operation stale on invalidate", () => {
    const tracker = createOperationTracker();
    const isCurrent = tracker.start();
    tracker.invalidate();
    expect(isCurrent()).toBe(false);
  });
});
