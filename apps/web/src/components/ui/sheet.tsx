"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";

/**
 * Sheet primitives built on Base UI 1.6, following the `base-nova` shadcn
 * conventions used by the other `components/ui` files.
 */
function Sheet(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger(props: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="sheet-close" {...props} />;
}

type SheetContentProps = DialogPrimitive.Popup.Props & {
  backdropClassName?: string;
  side?: "top" | "right" | "bottom" | "left";
};

const sideClasses = {
  top: "inset-x-0 top-0 data-[starting-style]:-translate-y-full data-[ending-style]:-translate-y-full",
  right:
    "inset-y-0 right-0 data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full",
  bottom:
    "inset-x-0 bottom-0 data-[starting-style]:translate-y-full data-[ending-style]:translate-y-full",
  left: "inset-y-0 left-0 data-[starting-style]:-translate-x-[102%] data-[ending-style]:-translate-x-[102%]",
} satisfies Record<NonNullable<SheetContentProps["side"]>, string>;

function SheetContent({
  backdropClassName,
  children,
  className,
  side = "right",
  ...props
}: SheetContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="sheet-backdrop"
        className={cn(
          "fixed inset-0 z-50 bg-[var(--drawer-scrim)] transition-opacity duration-200 motion-reduce:transition-none data-[starting-style]:opacity-0 data-[ending-style]:opacity-0",
          backdropClassName,
        )}
      />
      <DialogPrimitive.Popup
        data-slot="sheet-content"
        className={cn(
          "fixed z-50 translate-x-0 translate-y-0 outline-none transition-transform duration-200 ease-[var(--ease)] motion-reduce:transition-none",
          sideClasses[side],
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function SheetTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-lg font-semibold", className)}
      {...props}
    />
  );
}

export { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger };
