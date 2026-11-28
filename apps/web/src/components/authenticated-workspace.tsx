"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Building2,
  ChevronDown,
  Layers,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "@/components/language-switch";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { clearAccountScopedCache } from "@/features/auth/account-cache";
import { authClient } from "@/features/auth/auth-client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { workspaceDestinationForRole } from "@/features/auth/workspace-destination";
import { ApiHttpError } from "@/lib/api/http-client";

type WorkspaceKind = "customer" | "support";

/**
 * Shared workspace chrome.
 *
 * All former `authenticated-workspace.css` rules now live in the className
 * strings below. Class names such as `desk-nav__item`, `login`-style hooks and
 * `workspace-primary-link` are kept where tests or downstream features use
 * them as selectors; they no longer carry CSS on their own.
 *
 * Responsive fidelity: the old stylesheet used inclusive `max-width` queries
 * (1024/820), while Tailwind v4's `max-*` variants are exclusive. Chrome rules
 * therefore use explicit `[@media(max-width:…)]` arbitrary variants so the
 * drawer and one-column layout switch together at 1024px.
 */
const iconButtonClass =
  "size-8 gap-1.5 bg-clip-border rounded-[7px] border-0 bg-transparent px-2.5 text-muted-foreground aria-expanded:bg-transparent aria-expanded:text-muted-foreground disabled:cursor-wait disabled:opacity-60";

const iconButtonDarkClass =
  "size-8 gap-1.5 bg-clip-border rounded-[7px] border-0 bg-transparent px-2.5 text-sidebar-muted hover:bg-[rgb(255_255_255/7%)] hover:text-white aria-expanded:bg-transparent aria-expanded:text-sidebar-muted disabled:cursor-wait disabled:opacity-60";

const deskNavItemClass =
  "desk-nav__item flex h-9 items-center gap-[9px] rounded-[7px] px-[9px] text-[13.5px]! text-sidebar-link no-underline [&_svg]:text-sidebar-icon aria-[current=page]:bg-sidebar-active aria-[current=page]:text-white";

const deskSubNavItemClass =
  "desk-nav__item desk-nav__item--sub ml-0 flex h-[30px] items-center gap-[9px] rounded-[7px] py-0 pr-[9px] pl-2.5 text-[13px]! text-sidebar-link no-underline [&_svg]:text-sidebar-icon aria-[current=page]:bg-sidebar-active aria-[current=page]:text-white";

const primaryLinkClass =
  "workspace-primary-link inline-flex bg-clip-border min-h-9 items-center justify-center rounded-[7px] bg-primary px-3 text-[13px]! font-[550]! text-white no-underline hover:bg-primary-hover motion-reduce:transition-none";

const demoModeIndicatorClass =
  "workspace-demo-indicator inline-flex min-h-7 flex-none items-center rounded-full border border-warning-line bg-warning-soft px-2 text-[11.5px] font-medium text-warning [@media(max-width:820px)]:px-1";

export function AuthenticatedWorkspace({
  kind,
  breadcrumb,
  children,
}: {
  kind: WorkspaceKind;
  breadcrumb?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations("workspace");
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [knowledgeOpen, setKnowledgeOpen] = useState(() =>
    pathname.startsWith("/desk/knowledge"),
  );
  const [aiOpen, setAiOpen] = useState(() => pathname.startsWith("/desk/ai"));
  const signOutLock = useRef(false);
  const [signOutState, setSignOutState] = useState<
    "idle" | "pending" | "error"
  >("idle");
  const signOutPending = signOutState === "pending";
  const signOutFailed = signOutState === "error";
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const currentUser = useQuery({
    ...currentUserQueryOptions(),
    enabled: Boolean(session) && !signOutPending,
  });

  useEffect(() => {
    if (kind !== "support") return;
    const mobileBreakpoint = window.matchMedia("(max-width: 1024px)");
    const closeDrawerOnDesktop = (event: MediaQueryListEvent) => {
      if (!event.matches) setMenuOpen(false);
    };
    mobileBreakpoint.addEventListener("change", closeDrawerOnDesktop);
    return () =>
      mobileBreakpoint.removeEventListener("change", closeDrawerOnDesktop);
  }, [kind]);

  useEffect(() => {
    if (!sessionPending && !session && !signOutPending)
      window.location.replace("/login");
  }, [session, sessionPending, signOutPending]);

  useEffect(() => {
    if (signOutPending || !currentUser.isError) return;
    if (
      currentUser.error instanceof ApiHttpError &&
      (currentUser.error.status === 401 || currentUser.error.status === 403)
    ) {
      clearAccountScopedCache(queryClient);
      window.location.replace("/login");
    }
  }, [currentUser.error, currentUser.isError, queryClient, signOutPending]);

  useEffect(() => {
    if (!currentUser.data) return;
    const isCustomer = currentUser.data.role === "customer";
    if (isCustomer !== (kind === "customer")) {
      router.replace(workspaceDestinationForRole(currentUser.data.role));
    }
  }, [currentUser.data, kind, router]);

  useEffect(() => {
    if (pathname.startsWith("/desk/knowledge")) {
      setKnowledgeOpen(true);
    }
  }, [pathname]);

  useEffect(() => {
    if (pathname.startsWith("/desk/ai")) {
      setAiOpen(true);
    }
  }, [pathname]);

  async function signOut() {
    if (signOutLock.current) return;
    signOutLock.current = true;
    setSignOutState("pending");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign-out failed");
      clearAccountScopedCache(queryClient);
      window.location.replace("/login");
    } catch {
      setSignOutState("error");
      signOutLock.current = false;
    }
  }

  if (
    sessionPending ||
    !session ||
    currentUser.isPending ||
    currentUser.isError ||
    !currentUser.data ||
    (currentUser.data.role === "customer") !== (kind === "customer")
  ) {
    return (
      <main
        aria-live="polite"
        className="workspace-loading grid min-h-svh place-items-center p-6 text-[14px] text-muted-foreground"
        role="status"
      >
        {signOutPending
          ? t("signingOut")
          : currentUser.isError
            ? t("loadingError")
            : t("loading")}
        {currentUser.isError && !signOutPending ? (
          <Button
            className={primaryLinkClass}
            onClick={() => void currentUser.refetch()}
            type="button"
          >
            {t("retry")}
          </Button>
        ) : null}
      </main>
    );
  }

  const user = currentUser.data;
  const isCustomer = kind === "customer";
  const roleLabel = t(user.role);
  const roleScope = t(
    user.role === "admin" ? "allAuthorizedScope" : "assignedScope",
  );
  const nameInitial = [...user.name][0] ?? "?";
  const isOverview = pathname === "/desk/overview";
  const isAgentManagement = pathname.startsWith("/desk/agents");
  const isKnowledgeArticles = pathname.startsWith("/desk/knowledge/articles");
  const isKnowledgeCategories = pathname === "/desk/knowledge/categories";
  const isAiRoute = pathname.startsWith("/desk/ai");
  const isAiAnalysis = pathname === "/desk/ai/analysis";
  const isAiVector = pathname.startsWith("/desk/ai/vector");

  if (isCustomer) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="portal-nav border-b border-border bg-card">
          <div className="mx-auto flex min-h-[62px] w-full max-w-[1080px] items-center gap-5 px-6 max-[820px]:gap-3 max-[820px]:px-4">
            <Link
              aria-label={t("brandTaglinePortal")}
              className="workspace-brand workspace-brand--portal flex w-fit items-center gap-[9px] text-foreground no-underline"
              href="/portal/tickets"
            >
              <span
                aria-hidden="true"
                className="workspace-brand__mark grid size-7 flex-none place-items-center rounded-[7px] bg-foreground text-[14px] font-bold text-white"
              >
                S
              </span>
              <span className="workspace-brand__text text-[14.5px] font-semibold leading-[1.2] tracking-[-0.01em]">
                Support Desk Lite
                <small className="mt-px block text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  {t("brandTaglinePortal")}
                </small>
              </span>
            </Link>
            <nav
              aria-label={t("portalNavLabel")}
              className="portal-nav__links ml-[10px] flex items-center gap-[2px] [@media(max-width:820px)]:hidden"
            >
              <Link
                aria-current="page"
                className="inline-flex h-8 items-center rounded-[6px] px-[10px] text-[13.5px] font-medium text-muted-foreground no-underline aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
                href="/portal/tickets"
              >
                {t("myTickets")}
              </Link>
            </nav>
            {!user.businessWritesAllowed ? (
              <span className={demoModeIndicatorClass}>{t("demoMode")}</span>
            ) : null}
            <span className="portal-nav__spacer flex-1" />
            <div className="portal-user flex items-center gap-2">
              <span
                aria-hidden="true"
                className="workspace-avatar workspace-avatar--customer grid size-[30px] flex-none place-items-center rounded-full bg-role-customer-soft text-[12px] font-semibold text-role-customer-chip-ink"
              >
                {nameInitial}
              </span>
              <span className="portal-user__name max-w-[180px] overflow-hidden text-[13px] text-ellipsis whitespace-nowrap text-foreground [@media(max-width:820px)]:hidden">
                {user.name}
              </span>
              {signOutFailed ? (
                <span
                  className="workspace-action-error text-[11px] text-danger"
                  role="alert"
                >
                  {t("signOutFailed")}
                </span>
              ) : null}
              <Button
                aria-label={signOutPending ? t("signingOut") : t("signOut")}
                aria-busy={signOutPending}
                className={iconButtonClass}
                disabled={signOutPending}
                onClick={() => void signOut()}
                size="icon"
                type="button"
                variant="ghost"
              >
                {signOutPending ? (
                  <LoaderCircle
                    aria-hidden="true"
                    className="request-spinner"
                    size={16}
                  />
                ) : (
                  <LogOut aria-hidden="true" size={16} />
                )}
              </Button>
              {signOutPending ? (
                <span
                  className="workspace-action-progress text-[12px] text-inherit [@media(max-width:620px)]:sr-only"
                  role="status"
                >
                  {t("signingOut")}
                </span>
              ) : null}
            </div>
            <LanguageSwitch />
          </div>
        </header>
        {children ?? (
          <main className="mx-auto w-full max-w-[1080px] flex-1 px-6 pt-[30px] pb-16 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-[52px]">
            <div className="portal-head mb-5 flex flex-wrap items-end gap-3.5">
              <div>
                <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.02em] text-foreground">
                  {t("portalHeading")}
                </h1>
                <p className="portal-sub mt-[5px] text-[14px] text-muted-foreground">
                  {t("portalIntro")}
                </p>
              </div>
              {user.businessWritesAllowed ? (
                <Link className={primaryLinkClass} href="/portal/tickets/new">
                  {t("newTicket")}
                </Link>
              ) : null}
            </div>
            <section
              aria-label={t("myTickets")}
              className="portal-empty-card grid min-h-[176px] place-content-center justify-items-center gap-[9px] rounded-[10px] border border-border bg-card text-center text-muted-foreground [&_p]:text-[13px] [&_svg]:text-[var(--muted-2)]"
            >
              <Ticket aria-hidden="true" size={24} />
              <p>{t("portalIntro")}</p>
            </section>
          </main>
        )}
      </div>
    );
  }

  const deskSidebarClasses =
    "desk-sidebar sticky top-0 z-40 flex h-screen flex-col border-r border-sidebar-border bg-sidebar px-3 pt-4 pb-3.5 text-sidebar-foreground [@media(max-width:1024px)]:hidden";
  const deskNav = (instanceId: string) => (
    <nav aria-label={t("deskNavLabel")} className="desk-nav">
      <p className="desk-nav__label mx-0 mt-2 mb-1.5 px-[9px] text-[11px] font-semibold uppercase tracking-[0.1em] text-sidebar-label">
        {t("workspace")}
      </p>
      <Link
        aria-current={isOverview ? "page" : undefined}
        className={deskNavItemClass}
        href="/desk/overview"
        onClick={() => setMenuOpen(false)}
      >
        <LayoutDashboard aria-hidden="true" size={16} />
        <span>{t("overview")}</span>
      </Link>
      <Link
        aria-current={
          !isOverview &&
          !isAgentManagement &&
          !isKnowledgeArticles &&
          !isKnowledgeCategories &&
          !isAiRoute
            ? "page"
            : undefined
        }
        className={deskNavItemClass}
        href="/desk/tickets"
        onClick={() => setMenuOpen(false)}
      >
        <Ticket aria-hidden="true" size={16} />
        <span>{t("tickets")}</span>
      </Link>
      {user.role === "admin" ? (
        <Link
          aria-current={isAgentManagement ? "page" : undefined}
          className={deskNavItemClass}
          href="/desk/agents"
          onClick={() => setMenuOpen(false)}
        >
          <Users aria-hidden="true" size={16} />
          <span>{t("agentManagement")}</span>
        </Link>
      ) : null}
      <Button
        aria-controls={`desk-knowledge-subnav-${instanceId}`}
        aria-expanded={knowledgeOpen}
        className={`${deskNavItemClass} w-full cursor-pointer justify-between border-0 bg-transparent text-left hover:bg-transparent hover:text-sidebar-link aria-expanded:bg-transparent aria-expanded:text-sidebar-link`}
        onClick={() => setKnowledgeOpen((open) => !open)}
        type="button"
        variant="ghost"
      >
        <span className="flex min-w-0 items-center gap-[9px]">
          <BookOpen aria-hidden="true" size={16} />
          <span>{t("knowledge")}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-3.5 transition-transform motion-reduce:transition-none ${knowledgeOpen ? "rotate-180" : ""}`}
        />
      </Button>
      {knowledgeOpen ? (
        <div
          className="my-0.5 mb-1 ml-[25px] grid gap-0.5 border-l border-[rgb(255_255_255/10%)] pl-2.5"
          id={`desk-knowledge-subnav-${instanceId}`}
        >
          <Link
            aria-current={isKnowledgeArticles ? "page" : undefined}
            className={deskSubNavItemClass}
            href="/desk/knowledge/articles"
            onClick={() => setMenuOpen(false)}
          >
            <span>{t("knowledgeArticles")}</span>
          </Link>
          {user.role === "admin" ? (
            <Link
              aria-current={isKnowledgeCategories ? "page" : undefined}
              className={deskSubNavItemClass}
              href="/desk/knowledge/categories"
              onClick={() => setMenuOpen(false)}
            >
              <span>{t("knowledgeCategories")}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
      {user.role === "admin" ? (
        <>
          <Button
            aria-controls={`desk-ai-subnav-${instanceId}`}
            aria-expanded={aiOpen}
            className={`${deskNavItemClass} w-full cursor-pointer justify-between border-0 bg-transparent text-left hover:bg-transparent hover:text-sidebar-link aria-expanded:bg-transparent aria-expanded:text-sidebar-link`}
            onClick={() => setAiOpen((open) => !open)}
            type="button"
            variant="ghost"
          >
            <span className="flex min-w-0 items-center gap-[9px]">
              <Sparkles aria-hidden="true" size={16} />
              <span>{t("aiAssistant")}</span>
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`size-3.5 transition-transform motion-reduce:transition-none ${aiOpen ? "rotate-180" : ""}`}
            />
          </Button>
          {aiOpen ? (
            // biome-ignore lint/a11y/useSemanticElements: Link group; fieldset is reserved for form controls.
            <div
              aria-label={t("aiNavLabel")}
              className="my-0.5 mb-1 ml-[25px] grid gap-0.5 border-l border-[rgb(255_255_255/10%)] pl-2.5"
              id={`desk-ai-subnav-${instanceId}`}
              role="group"
            >
              <Link
                aria-current={isAiAnalysis ? "page" : undefined}
                className={deskSubNavItemClass}
                href="/desk/ai/analysis"
                onClick={() => setMenuOpen(false)}
              >
                <Sparkles aria-hidden="true" size={13} />
                <span>{t("aiAnalysis")}</span>
              </Link>
              <Link
                aria-current={isAiVector ? "page" : undefined}
                className={deskSubNavItemClass}
                href="/desk/ai/vector"
                onClick={() => setMenuOpen(false)}
              >
                <Layers aria-hidden="true" size={13} />
                <span>{t("vectorProcessing")}</span>
              </Link>
            </div>
          ) : null}
        </>
      ) : null}
    </nav>
  );
  const deskSidebarContents = (instanceId: string) => (
    <>
      <Link
        aria-label={t("brandTaglineDesk")}
        className="workspace-brand flex w-fit items-center gap-[9px] px-2 pt-0.5 pb-0 text-sidebar-brand-ink no-underline"
        href="/desk/tickets"
        onClick={() => setMenuOpen(false)}
      >
        <span
          aria-hidden="true"
          className="workspace-brand__mark grid size-7 flex-none place-items-center rounded-[7px] bg-primary text-[14px] font-bold text-white"
        >
          S
        </span>
        <span className="workspace-brand__text text-[14.5px] font-semibold leading-[1.2] tracking-[-0.01em]">
          Support Desk Lite
          <small className="mt-px block text-[10.5px] font-medium uppercase tracking-[0.1em] text-sidebar-muted">
            {t("brandTaglineDesk")}
          </small>
        </span>
      </Link>
      <div className="workspace-chip mx-0.5 mt-[18px] mb-3.5 flex items-center gap-2 rounded-[8px] border border-sidebar-line bg-sidebar-2 px-[9px] py-2 text-[12px] text-sidebar-foreground">
        <Building2
          aria-hidden="true"
          className="flex-none text-sidebar-muted"
          size={15}
        />
        <span className="overflow-hidden text-ellipsis whitespace-nowrap">
          {t("workspaceName")}
        </span>
        <span
          aria-hidden="true"
          className="workspace-chip__dot ml-auto size-1.5 flex-none rounded-full bg-sidebar-online"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {deskNav(instanceId)}
      </div>
      <div className="desk-user-card flex items-center gap-[9px] border-t border-sidebar-line p-2">
        <span
          aria-hidden="true"
          className="workspace-avatar grid size-[30px] flex-none place-items-center rounded-full bg-sidebar-avatar text-[12px] font-semibold text-sidebar-avatar-ink"
        >
          {nameInitial}
        </span>
        <span className="desk-user-card__meta grid min-w-0 flex-1 gap-0.5">
          <span className="desk-user-card__name overflow-hidden text-ellipsis whitespace-nowrap text-[12.5px] font-semibold text-sidebar-name">
            {user.name}
          </span>
          <span className="desk-user-card__role overflow-hidden text-ellipsis whitespace-nowrap text-[11.5px] text-sidebar-muted">
            {roleLabel}
          </span>
          {signOutFailed ? (
            <span
              className="workspace-action-error text-[11px] text-danger"
              role="alert"
            >
              {t("signOutFailed")}
            </span>
          ) : null}
          {signOutPending ? (
            <span
              className="workspace-action-progress text-[12px] text-inherit"
              role="status"
            >
              {t("signingOut")}
            </span>
          ) : null}
        </span>
        <Button
          aria-label={signOutPending ? t("signingOut") : t("signOut")}
          aria-busy={signOutPending}
          className={iconButtonDarkClass}
          disabled={signOutPending}
          onClick={() => void signOut()}
          size="icon"
          type="button"
          variant="ghost"
        >
          {signOutPending ? (
            <LoaderCircle
              aria-hidden="true"
              className="request-spinner"
              size={15}
            />
          ) : (
            <LogOut aria-hidden="true" size={15} />
          )}
        </Button>
      </div>
    </>
  );

  return (
    <Sheet modal open={menuOpen} onOpenChange={setMenuOpen}>
      <div className="grid min-h-screen grid-cols-[236px_minmax(0,1fr)] [@media(max-width:1024px)]:grid-cols-1">
        <aside
          aria-label={t("deskNavLabel")}
          className={deskSidebarClasses}
          id="desk-sidebar"
        >
          {deskSidebarContents("desktop")}
        </aside>
        <SheetContent
          className="desk-sidebar is-open flex h-dvh w-[260px] flex-col border-r border-sidebar-border bg-sidebar px-3 pt-4 pb-3.5 text-sidebar-foreground shadow-[var(--drawer-shadow)]"
          id="desk-sidebar-mobile"
          render={<aside />}
          side="left"
          backdropClassName="desk-sidebar-scrim"
        >
          <SheetTitle className="sr-only">{t("deskNavLabel")}</SheetTitle>
          <SheetClose
            render={
              <Button
                aria-label={t("closeNavigation")}
                className={`${iconButtonDarkClass} absolute top-3 right-3 z-10`}
                size="icon"
                type="button"
                variant="ghost"
              />
            }
          >
            <X aria-hidden="true" size={18} />
          </SheetClose>
          {deskSidebarContents("mobile")}
        </SheetContent>
        <div className="flex min-w-0 flex-col">
          <header className="desk-topbar sticky top-0 z-30 flex min-h-14 items-center gap-3 border-b border-border bg-topbar px-6 backdrop-blur-[10px] [@media(max-width:820px)]:px-4">
            <SheetTrigger
              render={
                <Button
                  aria-controls="desk-sidebar-mobile"
                  aria-expanded={menuOpen}
                  aria-label={
                    menuOpen ? t("closeNavigation") : t("openNavigation")
                  }
                  className={`${iconButtonClass} desk-menu-button hidden [@media(max-width:1024px)]:grid`}
                  size="icon"
                  type="button"
                  variant="ghost"
                />
              }
            >
              {menuOpen ? (
                <X aria-hidden="true" size={19} />
              ) : (
                <Menu aria-hidden="true" size={19} />
              )}
            </SheetTrigger>
            {breadcrumb ?? (
              <span className="desk-topbar__current flex-none whitespace-nowrap text-[13px] font-medium text-[var(--ink-2)]">
                {isOverview
                  ? t("overview")
                  : isKnowledgeArticles || isKnowledgeCategories
                    ? t("knowledge")
                    : isAgentManagement
                      ? t("agentManagement")
                      : isAiAnalysis
                        ? t("aiAnalysis")
                        : isAiVector
                          ? t("vectorProcessing")
                          : t("tickets")}
              </span>
            )}
            <span className="desk-topbar__spacer flex-1" />
            {!user.businessWritesAllowed ? (
              <span className={demoModeIndicatorClass}>{t("demoMode")}</span>
            ) : null}
            <span className="desk-scope-tag inline-flex min-h-7 items-center gap-[5px] whitespace-nowrap rounded-full border border-border bg-card px-2 text-[11.5px] text-muted-foreground [@media(max-width:820px)]:min-w-0">
              <ShieldCheck
                aria-hidden="true"
                className="text-accent-foreground"
                size={13}
              />
              <span className="desk-scope-tag__label [@media(max-width:820px)]:min-w-0 [@media(max-width:820px)]:overflow-hidden [@media(max-width:820px)]:text-ellipsis">
                {t("role", { role: roleLabel, scope: roleScope })}
              </span>
            </span>
            <LanguageSwitch />
          </header>
          {children ?? (
            <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 pt-7 pb-14 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-11">
              <header className="desk-page-head mb-5">
                <h1 className="text-[clamp(22px,2.4vw,28px)] font-semibold leading-[1.25] tracking-[-0.02em] text-foreground">
                  {t("deskHeading")}
                </h1>
                <p className="mt-[5px] text-[14px] text-muted-foreground">
                  {t("deskIntro")}
                </p>
              </header>
              <section
                aria-label={t("tickets")}
                className="desk-empty-card grid min-h-[176px] place-content-center justify-items-center gap-[9px] rounded-[10px] border border-border bg-card text-center text-muted-foreground [&_p]:text-[13px] [&_svg]:text-[var(--muted-2)]"
              >
                <Ticket aria-hidden="true" size={24} />
                <p>{t("deskIntro")}</p>
              </section>
            </main>
          )}
        </div>
      </div>
    </Sheet>
  );
}
