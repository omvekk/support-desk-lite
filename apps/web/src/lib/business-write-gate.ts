/**
 * Applies the shared `/me` business-write capability at a feature action.
 * Callers own the feature-specific mutation and blocked feedback.
 */
export function runBusinessWriteGate(
  businessWritesAllowed: boolean,
  action: () => void,
  onBlocked: () => void,
): void {
  if (!businessWritesAllowed) {
    onBlocked();
    return;
  }

  action();
}
