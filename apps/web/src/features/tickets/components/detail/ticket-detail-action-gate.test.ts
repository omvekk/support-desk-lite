import { describe, expect, it, vi } from "vitest";
import { runTicketAction } from "./ticket-detail-action-gate";

describe("ticket action gate", () => {
  it("shows Demo Mode feedback without running the business action", () => {
    const runBusinessAction = vi.fn();
    const showDemoFeedback = vi.fn();

    runTicketAction(false, runBusinessAction, showDemoFeedback);

    expect(runBusinessAction).not.toHaveBeenCalled();
    expect(showDemoFeedback).toHaveBeenCalledOnce();
  });

  it("runs an eligible action when business writes are enabled", () => {
    const runBusinessAction = vi.fn();
    const showDemoFeedback = vi.fn();

    runTicketAction(true, runBusinessAction, showDemoFeedback);

    expect(runBusinessAction).toHaveBeenCalledOnce();
    expect(showDemoFeedback).not.toHaveBeenCalled();
  });
});
