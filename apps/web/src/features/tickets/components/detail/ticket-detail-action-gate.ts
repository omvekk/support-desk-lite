export type TicketDemoAction =
  | "status"
  | "category"
  | "priority"
  | "assignment"
  | "closure"
  | "analysis";

/**
 * Stops an otherwise eligible ticket action at the Web boundary in Demo Mode.
 * The API keeps its independent read-only enforcement.
 */
export function runTicketAction(
  writesAllowed: boolean,
  action: () => void,
  onDemoActionBlocked: () => void,
): void {
  if (!writesAllowed) {
    onDemoActionBlocked();
    return;
  }

  action();
}
