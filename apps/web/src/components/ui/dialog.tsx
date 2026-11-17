"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";
import type * as React from "react";

/**
 * Dialog primitives built on Base UI 1.6, matching the `base-nova` shadcn
 * conventions used by the other `components/ui` files (`data-slot`, `cn`,
 * `render` instead of `asChild`, `data-open`/`data-closed` state attributes).
 *
 * Dismissal contract (the two current confirmations depend on it):
 *
 * - `open` + `onOpenChange` are the only source of truth. Render the dialog
 *   from component state; no `showModal()`/ref coordination is required.
 * - Pointer/backdrop dismissal is **off by default**
 *   (`dismissOnBackdrop={false}`): both current confirmations must never close
 *   because of an outside click. Pass `dismissOnBackdrop` to opt in.
 * - Escape closes by default and calls `onOpenChange(false, { reason:
 *   "escape-key" })` (Base UI's kebab-case reason). While a request is pending
 *   pass `dismissOnEscape={false}`; the attempt is cancelled, the dialog stays
 *   open, and repeated Escape presses keep being ignored. Consumers own the
 *   "pending" flag.
 * - Closing (any path) returns focus to the control that was focused when the
 *   dialog opened, and focus is trapped inside the popup while open. Pass
 *   `initialFocus`/`finalFocus` to `DialogContent` to override that behavior.
 * - `DialogTitle` supplies the accessible name (`aria-labelledby`);
 *   `DialogDescription` is optional (`aria-describedby`). Use `DialogError`
 *   for a visible `role="alert"` failure inside the content and `DialogFooter`
 *   for the action row.
 * - Visual values reproduce the current native `<dialog>` styling
 *   (`.ticket-confirm-dialog` in `ticket-workflows.css`): 440px max width,
 *   22px padding, 12px radius, 17px/600 title, 13px/1.6 description,
 *   right-aligned action row, 48% dark backdrop. The popup keeps the inherited
 *   body font size so buttons inside still render exactly like the current
 *   dialog (the unlayered `button { font: inherit }` reset makes them inherit),
 *   and it keeps the current top-left placement: Tailwind preflight removes the
 *   UA `dialog { margin: auto }`, so the production dialog opens in the viewport
 *   corner. That is the frozen visual baseline (see audit.md); centering it is
 *   a product decision, not part of this migration.
 */

type DialogProps = Omit<
  DialogPrimitive.Root.Props,
  "disablePointerDismissal" | "onOpenChange"
> & {
  /** Allow a press outside the popup to close it. Defaults to false. */
  dismissOnBackdrop?: boolean;
  /** Allow Escape to close it. Defaults to true. */
  dismissOnEscape?: boolean;
  onOpenChange?: DialogPrimitive.Root.Props["onOpenChange"];
};

function Dialog({
  dismissOnBackdrop = false,
  dismissOnEscape = true,
  onOpenChange,
  ...props
}: DialogProps) {
  return (
    <DialogPrimitive.Root
      disablePointerDismissal={!dismissOnBackdrop}
      onOpenChange={(open, eventDetails) => {
        if (!open && eventDetails.reason === "escape-key" && !dismissOnEscape) {
          eventDetails.cancel();
          return;
        }
        onOpenChange?.(open, eventDetails);
      }}
      {...props}
    />
  );
}

function DialogTrigger({ className, ...props }: DialogPrimitive.Trigger.Props) {
  return (
    <DialogPrimitive.Trigger
      data-slot="dialog-trigger"
      className={className}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  ...props
}: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="dialog-backdrop"
        className="fixed inset-0 z-50 bg-[rgb(14_22_33/48%)]"
      />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          "fixed top-0 left-0 z-50 max-h-[calc(100dvh_-_2rem)] w-[min(440px,calc(100vw_-_2rem))] overflow-y-auto rounded-[12px] border border-border bg-card p-[22px] text-[var(--ink-2)] shadow-[0_22px_70px_rgb(20_32_46/22%)] outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-[17px] font-semibold text-foreground", className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("mt-[9px] text-[13px] leading-[1.6]", className)}
      {...props}
    />
  );
}

function DialogError({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="dialog-error"
      role="alert"
      className={cn("mt-1.5 text-[12px] leading-[1.45] text-danger", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("mt-5 flex justify-end gap-2", className)}
      {...props}
    />
  );
}

function DialogClose({ className, ...props }: DialogPrimitive.Close.Props) {
  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      className={className}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogError,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
};
