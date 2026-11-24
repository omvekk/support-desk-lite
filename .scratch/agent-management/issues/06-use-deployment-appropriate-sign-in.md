# 06: Use deployment-appropriate sign-in

**What to build:** Users in full-business mode start with a blank sign-in form. Visitors in the public read-only Demo keep the existing demo sign-in experience.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Source:** [Agent Management Spec](../spec.md), especially User Stories 31–32 and the deployment mode decisions. [Existing role destinations and session flow](../../support-desk-mvp/issues/18-login-navigation.md).

**Design references:** [Full-business sign-in](../../../prototypes/login-full.html), [public Demo sign-in](../../../prototypes/login.html), and [DESIGN](../../../DESIGN.md#客服管理原型). Both HTML pages reference the existing application sign-in route. Verify session and role behavior in the application test environment.

**Review setup:** Use an isolated API with Better Auth rate limiting temporarily disabled. Skip dedicated limiter tests. [Feature-wide review and merge requirements](../spec.md#review-and-merge-readiness)

- [ ] In full-business mode, sign-in starts with empty email and password fields and the demo account cards are absent. A user can sign in by entering valid account credentials.
- [ ] Public read-only Demo keeps the existing account cards and prefill behavior. Selecting a card fills the credentials and signing in still requires the normal submit action.
- [ ] Login presentation follows trusted deployment configuration before authentication. Both modes retain existing session checking, request feedback, role destinations, and direct navigation to permitted pages. Public read-only mode continues to enforce its existing write boundaries.
- [ ] Use account-neutral copy in full-business sign-in and preserve the existing authentication error contract. Treat the prototype comparison links and its disabled-account-specific error as review aids.
- [ ] Use representative browser sign-ins in both modes to verify form contents, card selection, successful submission, and the expected role destination. Compare available prototype behavior in English and Simplified Chinese at desktop and narrow widths.
- [ ] Update the sign-in guidance in [DESIGN](../../../DESIGN.md#登录提交与跳转2026-11-04-确认) and [architecture](../../../docs/architecture.md) to describe both delivered modes. Document the configuration and operator-visible sign-in behavior in [environment](../../../docs/environment.md) and [deployment](../../../docs/deployment.md), including any deployment inputs introduced by the implementation.
