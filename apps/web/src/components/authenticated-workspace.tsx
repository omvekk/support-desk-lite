"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  ShieldCheck,
  Ticket,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LanguageSwitch } from "@/components/language-switch";
import { Button } from "@/components/ui/button";
import { clearAccountScopedCache } from "@/features/auth/account-cache";
import { authClient } from "@/features/auth/auth-client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { workspaceDestinationForRole } from "@/features/auth/workspace-destination";
import { ApiHttpError } from "@/lib/api/http-client";
import "./authenticated-workspace.css";

type WorkspaceKind = "customer" | "support";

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
      <main aria-live="polite" className="workspace-loading" role="status">
        {signOutPending
          ? t("signingOut")
          : currentUser.isError
            ? t("loadingError")
            : t("loading")}
        {currentUser.isError && !signOutPending ? (
          <Button
            className="workspace-primary-link"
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
  const isKnowledgeArticles = pathname.startsWith("/desk/knowledge/articles");
  const isKnowledgeCategories = pathname === "/desk/knowledge/categories";

  if (isCustomer) {
    return (
      <div className="flex min-h-screen flex-col">
        <header className="portal-nav">
          <div className="mx-auto flex min-h-[62px] w-full max-w-[1080px] items-center gap-5 px-6 max-[820px]:gap-3 max-[820px]:px-4">
            <Link
              aria-label={t("brandTaglinePortal")}
              className="workspace-brand workspace-brand--portal"
              href="/portal/tickets"
            >
              <span aria-hidden="true" className="workspace-brand__mark">
                S
              </span>
              <span className="workspace-brand__text">
                Support Desk Lite
                <small>{t("brandTaglinePortal")}</small>
              </span>
            </Link>
            <nav aria-label={t("portalNavLabel")} className="portal-nav__links">
              <Link aria-current="page" href="/portal/tickets">
                {t("myTickets")}
              </Link>
            </nav>
            <span className="portal-nav__spacer" />
            <div className="portal-user">
              <span
                aria-hidden="true"
                className="workspace-avatar workspace-avatar--customer"
              >
                {nameInitial}
              </span>
              <span className="portal-user__name">{user.name}</span>
              {signOutFailed ? (
                <span className="workspace-action-error" role="alert">
                  {t("signOutFailed")}
                </span>
              ) : null}
              <Button
                aria-label={signOutPending ? t("signingOut") : t("signOut")}
                aria-busy={signOutPending}
                className="workspace-icon-button"
                disabled={signOutPending}
                onClick={() => void signOut()}
                type="button"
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
                  role="status"
                  className="workspace-action-progress max-[620px]:sr-only"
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
            <div className="portal-head">
              <div>
                <h1>{t("portalHeading")}</h1>
                <p className="portal-sub">{t("portalIntro")}</p>
              </div>
              {user.businessWritesAllowed ? (
                <Link
                  className="workspace-primary-link"
                  href="/portal/tickets/new"
                >
                  {t("newTicket")}
                </Link>
              ) : null}
            </div>
            <section aria-label={t("myTickets")} className="portal-empty-card">
              <Ticket aria-hidden="true" size={24} />
              <p>{t("portalIntro")}</p>
            </section>
          </main>
        )}
      </div>
    );
  }

  const sidebarClasses = menuOpen ? "desk-sidebar is-open" : "desk-sidebar";
  const deskNav = (
    <nav aria-label={t("deskNavLabel")} className="desk-nav">
      <p className="desk-nav__label">{t("workspace")}</p>
      <Link
        aria-current={isOverview ? "page" : undefined}
        className="desk-nav__item"
        href="/desk/overview"
        onClick={() => setMenuOpen(false)}
      >
        <LayoutDashboard aria-hidden="true" size={16} />
        <span>{t("overview")}</span>
      </Link>
      <Link
        aria-current={
          !isOverview && !isKnowledgeArticles && !isKnowledgeCategories
            ? "page"
            : undefined
        }
        className="desk-nav__item"
        href="/desk/tickets"
        onClick={() => setMenuOpen(false)}
      >
        <Ticket aria-hidden="true" size={16} />
        <span>{t("tickets")}</span>
      </Link>
      <button
        aria-controls="desk-knowledge-subnav"
        aria-expanded={knowledgeOpen}
        className="desk-nav__item w-full cursor-pointer justify-between border-0 bg-transparent text-left"
        onClick={() => setKnowledgeOpen((open) => !open)}
        type="button"
      >
        <span className="flex min-w-0 items-center gap-[9px]">
          <BookOpen aria-hidden="true" size={16} />
          <span>{t("knowledge")}</span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-3.5 transition-transform ${knowledgeOpen ? "rotate-180" : ""}`}
        />
      </button>
      {knowledgeOpen ? (
        <div
          className="my-0.5 mb-1 ml-[25px] grid gap-0.5 border-l border-white/10 pl-2.5"
          id="desk-knowledge-subnav"
        >
          <Link
            aria-current={isKnowledgeArticles ? "page" : undefined}
            className="desk-nav__item desk-nav__item--sub !ml-0 !h-[30px] !pl-2.5 !text-[13px]"
            href="/desk/knowledge/articles"
            onClick={() => setMenuOpen(false)}
          >
            <span>{t("knowledgeArticles")}</span>
          </Link>
          {user.role === "admin" ? (
            <Link
              aria-current={isKnowledgeCategories ? "page" : undefined}
              className="desk-nav__item desk-nav__item--sub !ml-0 !h-[30px] !pl-2.5 !text-[13px]"
              href="/desk/knowledge/categories"
              onClick={() => setMenuOpen(false)}
            >
              <span>{t("knowledgeCategories")}</span>
            </Link>
          ) : null}
        </div>
      ) : null}
    </nav>
  );

  return (
    <div className="grid min-h-screen grid-cols-[236px_minmax(0,1fr)] max-[1024px]:grid-cols-1">
      <aside
        aria-label={t("deskNavLabel")}
        className={sidebarClasses}
        id="desk-sidebar"
      >
        <Link
          aria-label={t("brandTaglineDesk")}
          className="workspace-brand"
          href="/desk/tickets"
        >
          <span aria-hidden="true" className="workspace-brand__mark">
            S
          </span>
          <span className="workspace-brand__text">
            Support Desk Lite
            <small>{t("brandTaglineDesk")}</small>
          </span>
        </Link>
        <div className="workspace-chip">
          <Building2 aria-hidden="true" size={15} />
          <span>{t("workspaceName")}</span>
          <span aria-hidden="true" className="workspace-chip__dot" />
        </div>
        {deskNav}
        <div className="desk-sidebar__spacer" />
        <div className="desk-demo-note">
          <strong>{t("fictionalData")}</strong>
          {t("fictionalDataDescription")}
        </div>
        <div className="desk-user-card">
          <span aria-hidden="true" className="workspace-avatar">
            {nameInitial}
          </span>
          <span className="desk-user-card__meta">
            <span className="desk-user-card__name">{user.name}</span>
            <span className="desk-user-card__role">{roleLabel}</span>
            {signOutFailed ? (
              <span className="workspace-action-error" role="alert">
                {t("signOutFailed")}
              </span>
            ) : null}
            {signOutPending ? (
              <span role="status" className="workspace-action-progress">
                {t("signingOut")}
              </span>
            ) : null}
          </span>
          <Button
            aria-label={signOutPending ? t("signingOut") : t("signOut")}
            aria-busy={signOutPending}
            className="workspace-icon-button workspace-icon-button--dark"
            disabled={signOutPending}
            onClick={() => void signOut()}
            type="button"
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
      </aside>
      {menuOpen ? (
        <Button
          aria-label={t("closeNavigation")}
          className="desk-sidebar-scrim"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      ) : null}
      <div className="flex min-w-0 flex-col">
        <header className="desk-topbar">
          <Button
            aria-controls="desk-sidebar"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t("closeNavigation") : t("openNavigation")}
            className="workspace-icon-button desk-menu-button"
            onClick={() => setMenuOpen(!menuOpen)}
            type="button"
          >
            {menuOpen ? (
              <X aria-hidden="true" size={19} />
            ) : (
              <Menu aria-hidden="true" size={19} />
            )}
          </Button>
          {breadcrumb ?? (
            <span className="desk-topbar__current">
              {isOverview
                ? t("overview")
                : isKnowledgeArticles || isKnowledgeCategories
                  ? t("knowledge")
                  : t("tickets")}
            </span>
          )}
          <span className="desk-topbar__spacer" />
          <span className="desk-scope-tag">
            <ShieldCheck aria-hidden="true" size={13} />
            <span className="desk-scope-tag__label">
              {t("role", { role: roleLabel, scope: roleScope })}
            </span>
          </span>
          <LanguageSwitch />
        </header>
        {children ?? (
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 pt-7 pb-14 max-[820px]:px-4 max-[820px]:pt-[22px] max-[820px]:pb-11">
            <header className="desk-page-head">
              <h1>{t("deskHeading")}</h1>
              <p>{t("deskIntro")}</p>
            </header>
            <section aria-label={t("tickets")} className="desk-empty-card">
              <Ticket aria-hidden="true" size={24} />
              <p>{t("deskIntro")}</p>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}
