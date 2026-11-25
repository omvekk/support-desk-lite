import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  supportOverviewSuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, ticket, user, userAccountStatus } from '@repo/db';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { userDatabaseFixture } from '../testing/user-database-fixture.js';

function getTestDatabaseUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;

  const url = new URL(value);
  if (
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.port !== '55432' ||
    url.pathname !== '/support_desk_test' ||
    url.username !== 'support_desk_test'
  ) {
    throw new Error(
      'TEST_DATABASE_URL must point to the isolated support-desk-test Compose database on 127.0.0.1:55432.',
    );
  }

  return value;
}

const testDatabaseUrl = getTestDatabaseUrl(process.env.TEST_DATABASE_URL);
const webOrigin = 'http://localhost:3410';

if (!testDatabaseUrl) {
  describe.skip('role-appropriate support overview integration', () => {});
} else {
  describe('role-appropriate support overview integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-15-customer-${suffix}`;
    const otherCustomerId = `ticket-15-other-customer-${suffix}`;
    const agentId = `ticket-15-agent-${suffix}`;
    const otherAgentId = `ticket-15-other-agent-${suffix}`;
    const adminId = `ticket-15-admin-${suffix}`;
    const disabledAgentId = `ticket-15-disabled-agent-${suffix}`;
    const users: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 15 Customer',
        email: `ticket-15-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherCustomerId,
        name: 'Ticket 15 Other Customer',
        email: `ticket-15-other-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Ticket 15 Agent',
        email: `ticket-15-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Ticket 15 Other Agent',
        email: `ticket-15-other-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'Ticket 15 Admin',
        email: `ticket-15-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Ticket 15 Disabled Agent',
        email: `ticket-15-disabled-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
    ];
    const ticketIdPrefix = crypto.randomUUID().slice(0, 24);
    const ticketIdFor = (value: number) =>
      `${ticketIdPrefix}${value.toString(16).padStart(12, '0')}`;
    const scenario = {
      ownOpenHigh: `Ticket 15 assigned Open high ${suffix}`,
      ownInProgress: `Ticket 15 assigned In Progress ${suffix}`,
      ownWaitingHigh: `Ticket 15 assigned Waiting high ${suffix}`,
      ownResolvedHigh: `Ticket 15 assigned Resolved high ${suffix}`,
      ownClosedHigh: `Ticket 15 assigned Closed high ${suffix}`,
      otherCustomerResolvedHigh: `Ticket 15 other Customer assigned ${suffix}`,
      otherAgentOpenHigh: `Ticket 15 other Agent assigned ${suffix}`,
      unassignedOpen: `Ticket 15 unassigned Open ${suffix}`,
    };
    const ticketIds: string[] = [];
    const ticketIdBySubject = new Map<string, string>();

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-15-user');
      if (!id) return null;
      const [record] = await database.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(eq(user.id, id))
        .limit(1);
      return record ? currentUserSchema.parse(record) : null;
    };
    const authHandler = async () => new Response(null, { status: 404 });
    const app = createApp(webOrigin, authHandler, currentUserResolver, {
      database: database.db,
    });
    const readOnlyApp = createApp(webOrigin, authHandler, currentUserResolver, {
      database: database.db,
      businessWritesAllowed: false,
    });

    async function getOverview(id: string, query = '') {
      const response = await app.request(`/api/v1/overview${query}`, {
        headers: { 'x-ticket-15-user': id },
      });
      expect(response.status).toBe(200);
      return supportOverviewSuccessResponseSchema.parse(await response.json()).data;
    }

    beforeAll(async () => {
      await database.db.insert(user).values(
        users.map((entry) => ({
          ...userDatabaseFixture(entry),
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      );

      const inserted = await database.db
        .insert(ticket)
        .values([
          {
            id: ticketIdFor(2),
            customerId,
            assigneeId: agentId,
            subject: scenario.ownOpenHigh,
            status: 'open',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T14:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T11:00:00.000Z'),
          },
          {
            id: ticketIdFor(3),
            customerId,
            assigneeId: agentId,
            subject: scenario.ownInProgress,
            status: 'in_progress',
            priority: 'medium',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T08:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T12:00:00.000Z'),
          },
          {
            id: ticketIdFor(4),
            customerId,
            assigneeId: agentId,
            subject: scenario.ownWaitingHigh,
            status: 'waiting_customer',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T13:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T11:00:00.000Z'),
          },
          {
            id: ticketIdFor(5),
            customerId,
            assigneeId: agentId,
            subject: scenario.ownResolvedHigh,
            status: 'resolved',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T10:30:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T09:00:00.000Z'),
          },
          {
            id: ticketIdFor(6),
            customerId,
            assigneeId: agentId,
            subject: scenario.ownClosedHigh,
            status: 'closed',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T14:30:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T08:00:00.000Z'),
          },
          {
            id: ticketIdFor(7),
            customerId: otherCustomerId,
            assigneeId: agentId,
            subject: scenario.otherCustomerResolvedHigh,
            status: 'resolved',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T07:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T10:00:00.000Z'),
          },
          {
            id: ticketIdFor(8),
            customerId: otherCustomerId,
            assigneeId: otherAgentId,
            subject: scenario.otherAgentOpenHigh,
            status: 'open',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T15:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T15:00:00.000Z'),
          },
          {
            id: ticketIdFor(9),
            customerId: otherCustomerId,
            assigneeId: null,
            subject: scenario.unassignedOpen,
            status: 'open',
            priority: 'medium',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-03T14:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T14:00:00.000Z'),
          },
        ])
        .returning({ id: ticket.id, subject: ticket.subject });
      for (const row of inserted) {
        ticketIds.push(row.id);
        ticketIdBySubject.set(row.subject, row.id);
      }
    });

    afterAll(async () => {
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          users.map((entry) => entry.id),
        ),
      );
      await database.pool.end();
    });

    it('aggregates Agent counts and lists by current assignment and support activity', async () => {
      const overview = await getOverview(agentId, `?role=admin&userId=${adminId}`);
      expect(overview).toMatchObject({
        viewerRole: 'agent',
        counts: { open: 1, in_progress: 1, waiting_customer: 1, resolved: 2 },
      });
      if (overview.viewerRole !== 'agent') throw new Error('Expected Agent overview');

      expect(overview.recentTickets.map((item) => item.subject)).toEqual([
        scenario.ownInProgress,
        scenario.ownWaitingHigh,
        scenario.ownOpenHigh,
        scenario.otherCustomerResolvedHigh,
        scenario.ownResolvedHigh,
      ]);
      expect(overview.highPriorityTickets.map((item) => item.subject)).toEqual([
        scenario.ownWaitingHigh,
        scenario.ownOpenHigh,
        scenario.otherCustomerResolvedHigh,
        scenario.ownResolvedHigh,
        scenario.ownClosedHigh,
      ]);
      expect(
        overview.recentTickets.some((item) => item.subject === scenario.otherAgentOpenHigh),
      ).toBe(false);
      expect(overview.highPriorityTickets.every((item) => item.priority === 'high')).toBe(true);
      expect(overview.recentTickets.map((item) => item.updatedAt)).toEqual([
        '2026-11-03T12:00:00.000Z',
        '2026-11-03T11:00:00.000Z',
        '2026-11-03T11:00:00.000Z',
        '2026-11-03T10:00:00.000Z',
        '2026-11-03T09:00:00.000Z',
      ]);
      const waitingId = ticketIdBySubject.get(scenario.ownWaitingHigh);
      const openId = ticketIdBySubject.get(scenario.ownOpenHigh);
      expect(waitingId).toBeDefined();
      expect(openId).toBeDefined();
      if (!waitingId || !openId) throw new Error('Expected ticket fixture IDs');
      expect(waitingId > openId).toBe(true);
    });

    it('returns Admin global counts and the current unassigned tickets', async () => {
      const overview = await getOverview(adminId);
      expect(overview).toMatchObject({
        viewerRole: 'admin',
        counts: { open: 3, in_progress: 1, waiting_customer: 1, resolved: 2 },
        unassignedCount: 1,
      });
      if (overview.viewerRole !== 'admin') throw new Error('Expected Admin overview');
      expect(overview.unassignedTickets.map((item) => item.subject)).toEqual([
        scenario.unassignedOpen,
      ]);
    });

    it('rejects unauthenticated, Disabled, and Customer callers and permits authorized read-only access', async () => {
      const unauthenticated = await app.request('/api/v1/overview');
      expect(unauthenticated.status).toBe(401);
      expect(apiErrorResponseSchema.parse(await unauthenticated.json()).error.code).toBe(
        'UNAUTHORIZED',
      );

      const disabled = await app.request('/api/v1/overview', {
        headers: { 'x-ticket-15-user': disabledAgentId },
      });
      expect(disabled.status).toBe(401);
      expect(apiErrorResponseSchema.parse(await disabled.json()).error.code).toBe('UNAUTHORIZED');

      const customer = await app.request('/api/v1/overview', {
        headers: { 'x-ticket-15-user': customerId },
      });
      expect(customer.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await customer.json()).error.code).toBe('FORBIDDEN');

      const readOnly = await readOnlyApp.request('/api/v1/overview', {
        headers: { 'x-ticket-15-user': adminId },
      });
      expect(readOnly.status).toBe(200);
      expect(supportOverviewSuccessResponseSchema.parse(await readOnly.json()).data).toMatchObject({
        viewerRole: 'admin',
      });
    });
  });
}
