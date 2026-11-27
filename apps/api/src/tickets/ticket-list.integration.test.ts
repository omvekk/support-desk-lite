import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  ticketListSuccessResponseSchema,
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
  describe.skip('role-scoped ticket list integration', () => {});
} else {
  describe('role-scoped ticket list integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-04-customer-${suffix}`;
    const otherCustomerId = `ticket-04-other-customer-${suffix}`;
    const disabledCustomerId = `ticket-04-disabled-customer-${suffix}`;
    const agentId = `ticket-04-agent-${suffix}`;
    const otherAgentId = `ticket-04-other-agent-${suffix}`;
    const idleAgentId = `ticket-04-idle-agent-${suffix}`;
    const adminId = `ticket-04-admin-${suffix}`;
    const users: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 04 Customer',
        email: `ticket-04-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherCustomerId,
        name: 'Ticket 04 Other Customer',
        email: `ticket-04-other-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: disabledCustomerId,
        name: 'Ticket 04 Disabled Customer',
        email: `ticket-04-disabled-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'disabled',
      },
      {
        id: agentId,
        name: 'Ticket 04 Agent',
        email: `ticket-04-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Ticket 04 Other Agent',
        email: `ticket-04-other-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: idleAgentId,
        name: 'Ticket 04 Idle Agent',
        email: `ticket-04-idle-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'Ticket 04 Admin',
        email: `ticket-04-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const scenario = {
      customerOlderSupportNewer: `Ticket 04 old customer clock ${suffix}`,
      customerNewerSupportOlder: `Ticket 04 new customer clock ${suffix}`,
      customerWaiting: `Ticket 04 waiting ${suffix}`,
      customerUnassigned: `Ticket 04 customer unassigned ${suffix}`,
      otherCustomerAssigned: `Ticket 04 other customer assigned ${suffix}`,
      otherAgentAssigned: `Ticket 04 other agent assigned ${suffix}`,
      globalUnassigned: `Ticket 04 global unassigned ${suffix}`,
    };
    const ticketIds: string[] = [];
    const idsBySubject = new Map<string, string>();

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-04-user');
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
    const app = createApp(webOrigin, authHandler, currentUserResolver, { database: database.db });
    const readOnlyApp = createApp(webOrigin, authHandler, currentUserResolver, {
      database: database.db,
      businessWritesAllowed: false,
    });

    async function getList(id: string, query = '') {
      const response = await app.request(`/api/v1/tickets${query}`, {
        headers: { 'x-ticket-04-user': id },
      });
      expect(response.status).toBe(200);
      return ticketListSuccessResponseSchema.parse(await response.json()).data;
    }

    async function getReadOnlyList(id: string, query = '') {
      const response = await readOnlyApp.request(`/api/v1/tickets${query}`, {
        headers: { 'x-ticket-04-user': id },
      });
      expect(response.status).toBe(200);
      return ticketListSuccessResponseSchema.parse(await response.json()).data;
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
            customerId,
            assigneeId: agentId,
            subject: scenario.customerOlderSupportNewer,
            status: 'open',
            category: 'technical',
            priority: 'high',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T08:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-03T08:00:00.000Z'),
          },
          {
            customerId,
            assigneeId: agentId,
            subject: scenario.customerNewerSupportOlder,
            status: 'open',
            category: 'billing',
            priority: 'medium',
            createdAt: new Date('2026-10-30T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-02T08:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-01T08:00:00.000Z'),
          },
          {
            customerId,
            assigneeId: agentId,
            subject: scenario.customerWaiting,
            status: 'waiting_customer',
            category: 'usage',
            priority: 'low',
            createdAt: new Date('2026-10-31T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T09:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-02T09:00:00.000Z'),
          },
          {
            customerId,
            assigneeId: null,
            subject: scenario.customerUnassigned,
            status: 'closed',
            category: 'other',
            priority: 'low',
            createdAt: new Date('2026-11-01T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-01T10:00:00.000Z'),
          },
          {
            customerId: otherCustomerId,
            assigneeId: agentId,
            subject: scenario.otherCustomerAssigned,
            status: 'resolved',
            category: 'feature',
            priority: 'high',
            createdAt: new Date('2026-11-01T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T11:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-02T11:00:00.000Z'),
          },
          {
            customerId: otherCustomerId,
            assigneeId: otherAgentId,
            subject: scenario.otherAgentAssigned,
            status: 'open',
            category: 'account',
            priority: 'medium',
            createdAt: new Date('2026-11-01T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T12:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-01T12:00:00.000Z'),
          },
          {
            customerId: otherCustomerId,
            assigneeId: null,
            subject: scenario.globalUnassigned,
            status: 'open',
            category: 'other',
            priority: 'low',
            createdAt: new Date('2026-11-01T08:00:00.000Z'),
            customerUpdatedAt: new Date('2026-11-01T13:00:00.000Z'),
            supportUpdatedAt: new Date('2026-11-01T13:00:00.000Z'),
          },
        ])
        .returning({ id: ticket.id, subject: ticket.subject });
      for (const row of inserted) {
        ticketIds.push(row.id);
        idsBySubject.set(row.subject, row.id);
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

    it('returns only the caller’s role scope, with scoped counts and role-specific fields', async () => {
      const customer = await getList(customerId);
      expect(customer.viewerRole).toBe('customer');
      expect(customer.items.map((item) => item.subject)).toEqual(
        expect.arrayContaining([
          scenario.customerOlderSupportNewer,
          scenario.customerNewerSupportOlder,
          scenario.customerWaiting,
          scenario.customerUnassigned,
        ]),
      );
      expect(customer.items).toHaveLength(4);
      expect(customer.counts).toEqual({
        all: 4,
        byStatus: {
          open: 2,
          in_progress: 0,
          waiting_customer: 1,
          resolved: 0,
          closed: 1,
        },
      });
      expect(Object.keys(customer.items[0] ?? {}).sort()).toEqual(
        ['assigneeName', 'createdAt', 'id', 'number', 'status', 'subject', 'updatedAt'].sort(),
      );
      expect(JSON.stringify(customer.items)).not.toContain(scenario.otherCustomerAssigned);
      const customerSearchLeak = await getList(
        customerId,
        `?search=${encodeURIComponent(scenario.otherAgentAssigned)}`,
      );
      expect(customerSearchLeak.items).toHaveLength(0);
      expect(customerSearchLeak.counts.all).toBe(0);

      const agent = await getList(agentId);
      expect(agent.viewerRole).toBe('agent');
      expect(agent.items.map((item) => item.subject)).toHaveLength(4);
      expect(agent.items.map((item) => item.subject)).toEqual(
        expect.arrayContaining([
          scenario.customerOlderSupportNewer,
          scenario.customerNewerSupportOlder,
          scenario.customerWaiting,
          scenario.otherCustomerAssigned,
        ]),
      );
      expect(JSON.stringify(agent.items)).not.toContain(scenario.otherAgentAssigned);
      expect(JSON.stringify(agent.items)).not.toContain(scenario.globalUnassigned);
      const agentSearchLeak = await getList(
        agentId,
        `?search=${encodeURIComponent(scenario.otherAgentAssigned)}`,
      );
      expect(agentSearchLeak.items).toHaveLength(0);
      expect(agentSearchLeak.counts.all).toBe(0);

      const admin = await getList(adminId);
      if (admin.viewerRole !== 'admin') throw new Error('The Admin list must return its role DTO');
      expect(admin.counts.all).toBe(7);
      expect(admin.items).toHaveLength(7);
      expect(admin.assigneeOptions).toEqual(
        expect.arrayContaining([
          { id: agentId, name: 'Ticket 04 Agent' },
          { id: otherAgentId, name: 'Ticket 04 Other Agent' },
          { id: idleAgentId, name: 'Ticket 04 Idle Agent' },
        ]),
      );
      expect(
        admin.items.find((item) => item.subject === scenario.globalUnassigned)?.assigneeId,
      ).toBe(null);
    });

    it('filters by status and paginates in the role-specific activity order', async () => {
      const customerPageOne = await getList(
        customerId,
        '?status=open&search=ticket%2004&page=1&pageSize=1',
      );
      const customerPageTwo = await getList(
        customerId,
        '?status=open&search=ticket%2004&page=2&pageSize=1',
      );
      expect(customerPageOne.pagination).toEqual({
        page: 1,
        pageSize: 1,
        totalItems: 2,
        totalPages: 2,
      });
      expect(customerPageOne.counts.all).toBe(4);
      expect(customerPageOne.items[0]?.subject).toBe(scenario.customerNewerSupportOlder);
      expect(customerPageTwo.items[0]?.subject).toBe(scenario.customerOlderSupportNewer);
      expect(customerPageOne.items[0]?.updatedAt).toBe('2026-11-02T08:00:00.000Z');
      expect(customerPageTwo.items[0]?.id).toBe(
        idsBySubject.get(scenario.customerOlderSupportNewer),
      );
      expect((await getList(customerId, '?status=open&page=1&pageSize=1')).items[0]?.id).toBe(
        customerPageOne.items[0]?.id,
      );

      const agentPageOne = await getList(
        agentId,
        '?status=open&search=ticket%2004&page=1&pageSize=1',
      );
      const agentPageTwo = await getList(
        agentId,
        '?status=open&search=ticket%2004&page=2&pageSize=1',
      );
      expect(agentPageOne.items[0]?.subject).toBe(scenario.customerOlderSupportNewer);
      expect(agentPageTwo.items[0]?.subject).toBe(scenario.customerNewerSupportOlder);
      expect(agentPageOne.items[0]?.updatedAt).toBe('2026-11-03T08:00:00.000Z');
      expect(agentPageOne.pagination.totalItems).toBe(2);

      const adminOpen = await getList(adminId, '?status=open&page=1&pageSize=2');
      expect(adminOpen.pagination).toMatchObject({ totalItems: 4, totalPages: 2 });
      expect(adminOpen.counts.all).toBe(7);
    });

    it('combines ticket filters before counting and pagination and searches by ticket number', async () => {
      const filtered = await getList(
        adminId,
        `?status=open&category=technical&priority=high&assigneeId=${agentId}&search=${encodeURIComponent('ticket 04 old customer clock')}&page=1&pageSize=1`,
      );
      expect(filtered.items.map((item) => item.subject)).toEqual([
        scenario.customerOlderSupportNewer,
      ]);
      expect(filtered.counts).toEqual({
        all: 1,
        byStatus: {
          open: 1,
          in_progress: 0,
          waiting_customer: 0,
          resolved: 0,
          closed: 0,
        },
      });
      expect(filtered.pagination).toEqual({
        page: 1,
        pageSize: 1,
        totalItems: 1,
        totalPages: 1,
      });

      const number = filtered.items[0]?.number;
      if (!number) throw new Error('The filtered ticket must include its public ticket number');
      const byNumber = await getList(
        adminId,
        `?search=${encodeURIComponent(number.toLowerCase())}`,
      );
      expect(byNumber.items.map((item) => item.number)).toContain(number);
    });

    it('allows role-scoped combined reads in public read-only mode', async () => {
      const customer = await getReadOnlyList(
        customerId,
        `?status=closed&search=${encodeURIComponent(scenario.customerUnassigned)}`,
      );
      expect(customer.items.map((item) => item.subject)).toEqual([scenario.customerUnassigned]);

      const agent = await getReadOnlyList(
        agentId,
        `?category=technical&priority=high&search=${encodeURIComponent(scenario.customerOlderSupportNewer)}`,
      );
      expect(agent.items.map((item) => item.subject)).toEqual([scenario.customerOlderSupportNewer]);

      const admin = await getReadOnlyList(
        adminId,
        `?assigneeId=${agentId}&search=${encodeURIComponent(scenario.customerOlderSupportNewer)}`,
      );
      if (admin.viewerRole !== 'admin') {
        throw new Error('Admin list requests must return the Admin DTO');
      }
      expect(admin.items.map((item) => item.subject)).toEqual([scenario.customerOlderSupportNewer]);
    });

    it('rejects list filters that are outside the caller’s role', async () => {
      const customerCategory = await app.request('/api/v1/tickets?category=technical', {
        headers: { 'x-ticket-04-user': customerId },
      });
      expect(customerCategory.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await customerCategory.json()).error.code).toBe(
        'FORBIDDEN',
      );

      const agentAssignee = await app.request(`/api/v1/tickets?assigneeId=${otherAgentId}`, {
        headers: { 'x-ticket-04-user': agentId },
      });
      expect(agentAssignee.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await agentAssignee.json()).error.code).toBe('FORBIDDEN');
    });

    it('paginates Admin unassigned filters while keeping counts scoped to the other filters', async () => {
      const pageOne = await getList(adminId, '?assigneeId=unassigned&page=1&pageSize=1');
      const pageTwo = await getList(adminId, '?assigneeId=unassigned&page=2&pageSize=1');

      if (pageOne.viewerRole !== 'admin' || pageTwo.viewerRole !== 'admin') {
        throw new Error('Admin list requests must return the Admin DTO');
      }
      expect(pageOne.counts).toEqual({
        all: 2,
        byStatus: {
          open: 1,
          in_progress: 0,
          waiting_customer: 0,
          resolved: 0,
          closed: 1,
        },
      });
      expect(pageOne.pagination).toEqual({
        page: 1,
        pageSize: 1,
        totalItems: 2,
        totalPages: 2,
      });
      expect(pageOne.items[0]?.assigneeId).toBe(null);
      expect(pageTwo.items[0]?.subject).toBe(scenario.customerUnassigned);
      expect(pageTwo.items[0]?.assigneeId).toBe(null);
    });

    it('shows a reassigned ticket to its new Agent and hides it from the former Agent', async () => {
      const ticketId = idsBySubject.get(scenario.customerNewerSupportOlder);
      if (!ticketId) throw new Error('The reassignment fixture ticket must exist');

      const reassignment = await app.request(`/api/v1/tickets/${ticketId}/assignee`, {
        method: 'PATCH',
        headers: { 'x-ticket-04-user': adminId, 'content-type': 'application/json' },
        body: JSON.stringify({ assigneeId: otherAgentId }),
      });
      expect(reassignment.status).toBe(200);

      const search = `?search=${encodeURIComponent(scenario.customerNewerSupportOlder)}`;
      const formerAgent = await getList(agentId, search);
      const newAgent = await getList(otherAgentId, search);
      const filteredAdmin = await getList(
        adminId,
        `?assigneeId=${otherAgentId}&search=${encodeURIComponent(scenario.customerNewerSupportOlder)}`,
      );

      expect(formerAgent.items).toHaveLength(0);
      expect(newAgent.items.map((item) => item.subject)).toEqual([
        scenario.customerNewerSupportOlder,
      ]);
      if (filteredAdmin.viewerRole !== 'admin') {
        throw new Error('Admin list requests must return the Admin DTO');
      }
      expect(filteredAdmin.items[0]?.assigneeId).toBe(otherAgentId);
    });

    it('rejects unauthenticated, disabled, and malformed list query access', async () => {
      const anonymous = await app.request('/api/v1/tickets');
      expect(anonymous.status).toBe(401);
      const disabled = await app.request('/api/v1/tickets', {
        headers: { 'x-ticket-04-user': disabledCustomerId },
      });
      expect(disabled.status).toBe(401);
      const unsupported = await app.request('/api/v1/tickets?page=0', {
        headers: { 'x-ticket-04-user': customerId },
      });
      expect(unsupported.status).toBe(400);
      expect(apiErrorResponseSchema.parse(await unsupported.json()).error.code).toBe(
        'VALIDATION_ERROR',
      );

      const readOnlyList = await readOnlyApp.request('/api/v1/tickets', {
        headers: { 'x-ticket-04-user': customerId },
      });
      expect(readOnlyList.status).toBe(200);
      expect(ticketListSuccessResponseSchema.parse(await readOnlyList.json()).data.viewerRole).toBe(
        'customer',
      );
    });
  });
}
