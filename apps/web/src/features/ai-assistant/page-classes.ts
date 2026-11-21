/**
 * Shared container for AI Assistant settings pages. Matches the Support Desk
 * ticket list and knowledge container without depending on the knowledge
 * feature module.
 */
export const aiAssistantPageMainClass =
  "mx-auto w-full min-w-0 max-w-[1480px] flex-1 px-7 pt-[26px] pb-14 max-[820px]:px-4 max-[820px]:pt-5 max-[820px]:pb-[44px] [&_[data-slot=button]]:rounded-[7px]";

export const aiAssistantFieldFocusClass =
  "focus-visible:border-ring! focus-visible:outline-none! focus-visible:ring-3 focus-visible:ring-ring/10";

export const aiAssistantFieldInputClass = `h-[38px] rounded-[7px] border-input text-[15px]! ${aiAssistantFieldFocusClass}`;

export const aiAssistantMonoFieldInputClass = `${aiAssistantFieldInputClass} font-mono text-[13.5px]!`;

export const aiAssistantPrimaryButtonClass =
  "border border-foreground bg-foreground text-primary-foreground hover:bg-foreground/85 disabled:cursor-not-allowed";

export const aiAssistantDialogClass =
  "top-1/2! left-1/2! w-[min(600px,calc(100vw-2rem))]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0!";

export const aiAssistantSwitchDialogClass =
  "top-1/2! left-1/2! w-[min(620px,calc(100vw-2rem))]! -translate-x-1/2! -translate-y-1/2! rounded-[14px]! p-0!";
