/**
 * Shared ticket card shell. These replace `.ticket-card`, `.ticket-card__head`,
 * `.ticket-card__foot` and `.ticket-soft-tag` from the deleted
 * `ticket-workflows.css`. Analysis/timeline consumers append their own layout
 * overrides through `cn` so conflicting spacing utilities collapse reliably.
 */
export const ticketCardClass =
  "ticket-card overflow-hidden rounded-[10px] border border-border bg-card shadow-[0_1px_2px_rgb(16_22_25/3%)]";

export const ticketCardHeadClass =
  "ticket-card__head flex min-h-12 items-center gap-[9px] border-b border-line-soft px-4 text-muted-foreground [&_h2]:text-[13.5px] [&_h2]:font-semibold [&_h2]:text-foreground";

export const ticketCardFootClass =
  "ticket-card__foot flex items-start gap-[5px] border-t border-line-soft px-4 py-[10px] text-[12px] leading-[1.5] text-muted-foreground [&>svg]:mt-0.5 [&>svg]:flex-none";

export const ticketNoticeClass =
  "ticket-notice flex items-start gap-2 rounded-[8px] border border-border px-3 py-[10px] text-[12px] leading-[1.55] text-muted-foreground [&>svg]:mt-0.5 [&>svg]:flex-none";

export const ticketAccentNoticeClass =
  "ticket-notice--accent border-accent-line bg-accent-soft text-accent-foreground";

export const ticketSoftTagClass =
  "ticket-soft-tag rounded-[5px] border border-border px-[7px] py-1 text-[10.5px] text-muted-foreground";
