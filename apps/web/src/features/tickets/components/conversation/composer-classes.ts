import { cn } from "cn";

/**
 * Conversation composer surfaces. These replace the `.ticket-reply-*` rules in
 * the deleted `ticket-workflows.css`; both the customer composer and the staff
 * Public Reply / Internal Note panels render the same box, textarea and footer
 * treatment. The `ticket-reply-*` hooks stay on the DOM.
 */
export const composerSectionClass =
  "ticket-reply-composer grid gap-2 border-t border-border bg-surface-composer px-5 pt-[14px] pb-4";

export const replyBoxClass =
  "ticket-reply-box overflow-visible rounded-[9px] border border-input bg-card focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgb(13_107_92/9%)] has-[[aria-invalid=true]]:border-danger! has-[[aria-invalid=true]]:shadow-[0_0_0_3px_rgb(166_42_31/8%)]!";

export const noteBoxClass = cn(
  replyBoxClass,
  "ticket-reply-box--note border-warning-line bg-surface-note",
);

export const replyTextareaClass =
  "ticket-reply-textarea block min-h-[104px] w-full resize-y rounded-none border-0 bg-transparent px-[13px] py-3 text-[13.5px]! leading-[1.65]! text-foreground shadow-none outline-0 placeholder:text-[var(--muted-2)] focus:border-0 focus:outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-transparent disabled:opacity-[0.68]";

export const replyFootClass = (note = false) =>
  `ticket-reply-foot flex flex-wrap items-center gap-[9px] rounded-b-[8px] border-t border-line-soft px-2.5 py-2 ${note ? "bg-surface-note" : "bg-surface-actions"}`;

export const replyHintClass =
  "ticket-reply-hint inline-flex items-center gap-1.5 text-[11.5px] leading-[1.4] text-muted-foreground";

export const replyCountClass =
  "ticket-reply-count ml-auto font-mono text-[11px] whitespace-nowrap tabular-nums text-[var(--muted-2)]";

export const composerAlertClass =
  "ticket-form-alert m-0 rounded-[7px] border border-form-alert-line bg-form-alert-bg px-[11px] py-[9px] text-[12px] leading-[1.5] text-danger";

export const composerSuccessClass =
  "ticket-reply-success m-0 text-[12px] text-accent-foreground";

export const replyStatusHintClass =
  "ticket-reply-status-hint mt-[5px] block text-[11.5px] leading-[1.45] text-muted-foreground";
