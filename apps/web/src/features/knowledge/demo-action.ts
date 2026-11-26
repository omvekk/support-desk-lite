export function runKnowledgeWriteAction(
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
