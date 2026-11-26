import { describe, expect, it, vi } from "vitest";
import { runKnowledgeWriteAction } from "./demo-action";

describe("knowledge write action guard", () => {
  it("shows the unavailable feedback without running a blocked action", () => {
    const action = vi.fn();
    const onBlocked = vi.fn();

    runKnowledgeWriteAction(false, action, onBlocked);

    expect(onBlocked).toHaveBeenCalledOnce();
    expect(action).not.toHaveBeenCalled();
  });

  it("runs the normal action when business writes are allowed", () => {
    const action = vi.fn();
    const onBlocked = vi.fn();

    runKnowledgeWriteAction(true, action, onBlocked);

    expect(action).toHaveBeenCalledOnce();
    expect(onBlocked).not.toHaveBeenCalled();
  });
});
