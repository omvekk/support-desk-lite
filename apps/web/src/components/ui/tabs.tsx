"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";

/**
 * Tabs primitives built on Base UI 1.6, following the same conventions as the
 * other `components/ui` files (`data-slot`, `cn`, `render` instead of
 * `asChild`, `data-active`/`data-orientation` attributes).
 *
 * Behavior contract:
 *
 * - `Tabs` owns the active value (`value`/`onValueChange`, or `defaultValue`
 *   for uncontrolled use). Base UI wires `aria-controls` (tab → panel) and
 *   `aria-labelledby` (panel → tab), plus the roving `tabIndex` (only the
 *   active tab is in the page tab order).
 * - Arrow keys move focus between tabs and Home/End jump to the ends
 *   (focus loops by default). Activation stays manual: Enter/Space selects the
 *   focused tab (`activateOnFocus` keeps Base UI's default of `false`). This is
 *   the accepted keyboard improvement over the previous handwritten lists.
 * - Inactive panels unmount by default. Pass `keepMounted` to a `TabsPanel`
 *   when the hidden content must survive a tab switch (an unsent Public Reply
 *   or Internal Note draft, an editor buffer). Mounted-but-inactive panels get
 *   `hidden` + `inert`, so only the active panel is exposed to assistive
 *   technology and keyboard navigation.
 * - Visual variants reproduce the two current tab treatments; do not invent a
 *   third one:
 *   - `pill`: composer Public Reply / Internal Note (28px high, 12px/550 text,
 *     6px radius, selected state = `--line-strong` border).
 *   - `segmented`: knowledge Edit / Preview (32px high, 7px radius, inverted
 *     selected state) which keeps the global `button:focus-visible` outline.
 *     Its text renders at 16px/400 because that is what the parent passes
 *     down; the variant sets no font utilities at all.
 *
 * Typography note: `globals.css` still contains an unlayered
 * `button, input { font: inherit }` reset (kept by Ticket 02 because removing
 * it would change every existing button). Unlayered rules beat layered
 * utilities, so font utilities on a `<button>` are inert unless marked
 * important. The `pill` variant therefore uses `text-xs!`/`font-[550]!` to
 * reproduce the 12px composer tabs. `segmented` deliberately omits them: its
 * 16px/400 rendering comes from `font: inherit` alone, so `text-base` or
 * `font-normal` there would be dead classes.
 */

const tabsListClass = "flex flex-wrap items-center gap-1.5";

const tabsTabVariants = {
  pill: "inline-flex h-7 w-max shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs! font-[550]! whitespace-nowrap text-foreground transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-selected:border-input [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  segmented:
    "inline-flex h-8 cursor-pointer items-center rounded-[7px] border border-border bg-card px-2.5 text-[var(--ink-2)] transition-colors hover:border-input hover:bg-secondary disabled:pointer-events-none disabled:opacity-50 aria-selected:border-foreground aria-selected:bg-foreground aria-selected:text-primary-foreground",
};

const Tabs = TabsPrimitive.Root;

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(tabsListClass, className)}
      {...props}
    />
  );
}

function TabsTab({
  className,
  variant = "pill",
  ...props
}: TabsPrimitive.Tab.Props & {
  variant?: keyof typeof tabsTabVariants;
}) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-tab"
      data-variant={variant}
      className={cn(tabsTabVariants[variant], className)}
      {...props}
    />
  );
}

function TabsPanel({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-panel"
      className={className}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsPanel, TabsTab };
