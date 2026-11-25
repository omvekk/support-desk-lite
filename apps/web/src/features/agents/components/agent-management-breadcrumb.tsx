import { useTranslations } from "next-intl";

export function AgentManagementBreadcrumb() {
  const t = useTranslations("agentManagement");
  const tWorkspace = useTranslations("workspace");
  return (
    <nav
      aria-label={tWorkspace("breadcrumb")}
      className="desk-breadcrumb flex min-w-0 items-center text-[13px] text-muted-foreground"
    >
      <span
        aria-current="page"
        className="min-w-0 max-w-[48ch] overflow-hidden text-ellipsis whitespace-nowrap font-medium text-secondary-foreground"
      >
        {t("title")}
      </span>
    </nav>
  );
}
