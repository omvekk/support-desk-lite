/**
 * Ticket workflow button treatment.
 *
 * The deleted `ticket-workflows.css` styled both `<Button>` primitives and
 * `<Link>` navigation that reuses the button look through `.ticket-button*`
 * classes. These strings reproduce the same computed rendering with Tailwind
 * utilities and keep the `ticket-button` hook (and its variant hooks) on the
 * DOM.
 *
 * The unlayered `button, input { font: inherit }` reset in `globals.css` still
 * outranks typography utilities, so the 13px/550 (and 30px small variant's
 * 13px/600) values are marked important. `bg-clip-border` is required because
 * the Button primitive defaults to `bg-clip-padding`, which insets the solid
 * fill behind the 7px border radius. Each tone owns its border color because
 * `<Link>` consumers do not pass through the Button primitive's `cn` merge.
 */
const buttonShape =
  "ticket-button inline-flex items-center justify-center gap-[7px] rounded-[7px] border bg-clip-border px-3 text-[13px]! font-[550]! whitespace-nowrap no-underline transition-[background-color,border-color,color] duration-[140ms] ease-[var(--ease)] outline-none select-none disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none";

const buttonSmallShape =
  "ticket-button inline-flex h-[30px] min-h-[30px] items-center justify-center gap-1.5 rounded-[7px] border bg-clip-border px-[9px] text-[13px]! font-semibold! leading-none! whitespace-nowrap no-underline transition-[background-color,border-color,color] duration-[140ms] ease-[var(--ease)] outline-none select-none disabled:pointer-events-none disabled:cursor-not-allowed motion-reduce:transition-none [&_svg]:size-3.5!";

const buttonTone = {
  primary:
    "border-transparent bg-primary text-white hover:bg-primary-hover disabled:opacity-[0.56]",
  ink: "border-foreground bg-foreground text-white hover:border-secondary-foreground hover:bg-secondary-foreground",
  quiet:
    "border-border bg-card text-secondary-foreground hover:bg-secondary hover:text-foreground",
  secondary:
    "border-input bg-card text-foreground hover:border-[var(--input-hover-strong)] hover:bg-secondary",
} as const;

export const ticketButtonPrimaryClass = `${buttonShape} min-h-9 ${buttonTone.primary}`;
export const ticketButtonInkClass = `${buttonShape} min-h-9 ${buttonTone.ink}`;
export const ticketButtonQuietClass = `${buttonShape} min-h-9 ${buttonTone.quiet}`;
export const ticketButtonInkSmallClass = `${buttonSmallShape} ${buttonTone.ink}`;
export const ticketButtonSecondarySmallClass = `${buttonSmallShape} ${buttonTone.secondary}`;
/** Reply/footer buttons use the base treatment but cap the height at 32px. */
export const ticketButtonPrimaryFootClass = `${buttonShape} min-h-8 ${buttonTone.primary}`;
