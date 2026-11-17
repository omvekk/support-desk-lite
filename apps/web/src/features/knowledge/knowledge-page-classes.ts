/**
 * Shared page container for knowledge pages. Keep this identical to the
 * Support Desk ticket list container so new pages line up with existing ones.
 */
export const knowledgePageMainClass =
  "mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-7 pt-[26px] pb-14 max-[820px]:px-4 max-[820px]:pt-5 max-[820px]:pb-[44px] [&_[data-slot=button]]:rounded-[7px]";

/**
 * Focus treatment shared by knowledge inputs and selects, matching the
 * ticket list search field: accent border plus a 3px 11% accent ring.
 */
export const knowledgeFieldFocusClass =
  "focus-visible:border-ring! focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/10";
