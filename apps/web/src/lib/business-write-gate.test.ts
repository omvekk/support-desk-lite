import { describe, expect, it, vi } from "vitest";
import { runBusinessWriteGate } from "./business-write-gate";

describe("business write gate", () => {
  it("reports a blocked write without running the action", () => {
    const action = vi.fn();
    const onBlocked = vi.fn();

    runBusinessWriteGate(false, action, onBlocked);

    expect(action).not.toHaveBeenCalled();
    expect(onBlocked).toHaveBeenCalledOnce();
  });

  it("runs a write when the capability allows it", () => {
    const action = vi.fn();
    const onBlocked = vi.fn();

    runBusinessWriteGate(true, action, onBlocked);

    expect(action).toHaveBeenCalledOnce();
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
