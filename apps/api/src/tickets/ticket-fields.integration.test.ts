import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  ticketDetailSuccessResponseSchema,
  ticketFieldsUpdateSuccessResponseSchema,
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
  describe.skip('ticket field update integration', () => {});
} else {
  describe('ticket field update integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-09-customer-${suffix}`;
    const otherCustomerId = `ticket-09-other-customer-${suffix}`;
    const agentId = `ticket-09-agent-${suffix}`;
    const otherAgentId = `ticket-09-other-agent-${suffix}`;
    const disabledAgentId = `ticket-09-disabled-agent-${suffix}`;
    const adminId = `ticket-09-admin-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 09 Customer',
        email: `ticket-09-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherCustomerId,
        name: 'Ticket 09 Other Customer',
        email: `ticket-09-other-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: agentId,
        name: 'Ticket 09 Agent',
        email: `ticket-09-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: otherAgentId,
        name: 'Ticket 09 Other Agent',
        email: `ticket-09-other-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Ticket 09 Disabled Agent',
        email: `ticket-09-disabled-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: adminId,
        name: 'Ticket 09 Admin',
        email: `ticket-09-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const ticketIds: string[] = [];
    const initialActivity = new Date('2026-11-01T10:00:00.000Z');

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-09-user');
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
    const app = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: database.db },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: database.db, businessWritesAllowed: false },
    );

    async function createTicketFixture(
      options: {
        customerId?: string;
        assigneeId?: string | null;
        status?: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed';
        category?: 'account' | 'usage' | 'technical' | 'billing' | 'feature' | 'other';
        priority?: 'low' | 'medium' | 'high';
        categoryManuallyConfirmed?: boolean;
        priorityManuallyConfirmed?: boolean;
      } = {},
    ) {
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId: options.customerId ?? customerId,
          assigneeId: options.assigneeId === undefined ? agentId : options.assigneeId,
          subject: 'Manual category and priority fixture',
          status: options.status ?? 'open',
          category: options.category ?? 'other',
          priority: options.priority ?? 'medium',
          categoryManuallyConfirmed: options.categoryManuallyConfirmed ?? false,
          priorityManuallyConfirmed: options.priorityManuallyConfirmed ?? false,
          createdAt: initialActivity,
          customerUpdatedAt: initialActivity,
          supportUpdatedAt: initialActivity,
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error('Fixture ticket was not created');
      ticketIds.push(created.id);
      return created.id;
    }

    function headers(id: string) {
      return { 'x-ticket-09-user': id };
    }

    async function readTicket(ticketId: string, userId: string) {
      const response = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(userId),
      });
      expect(response.status).toBe(200);
      return ticketDetailSuccessResponseSchema.parse(await response.json()).data;
    }

    async function patchFields(ticketId: string, userId: string, body: unknown) {
      return app.request(`/api/v1/tickets/${ticketId}/fields`, {
        method: 'PATCH',
        headers: { ...headers(userId), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    }

    beforeAll(async () => {
      await database.db.insert(user).values(
        fixtures.map((fixture) => ({
          ...userDatabaseFixture(fixture),
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      );
    });

    afterAll(async () => {
      if (ticketIds.length > 0) {
        await database.db.delete(ticket).where(inArray(ticket.id, ticketIds));
      }
      await database.db.delete(user).where(
        inArray(
          user.id,
          fixtures.map(({ id }) => id),
        ),
      );
      await database.pool.end();
    });

    it('confirms an unchanged category for Admin without confirming priority or customer activity', async () => {
      const ticketId = await createTicketFixture();
      const adminBefore = await readTicket(ticketId, adminId);
      const customerBefore = await readTicket(ticketId, customerId);
      if (adminBefore.viewerRole !== 'admin' || customerBefore.viewerRole !== 'customer') {
        throw new Error('Fixture returned an unexpected ticket detail role');
      }
      expect(adminBefore.ticket).toMatchObject({
        category: 'other',
        priority: 'medium',
        categoryManuallyConfirmed: false,
        priorityManuallyConfirmed: false,
      });

      const response = await app.request(`/api/v1/tickets/${ticketId}/fields`, {
        method: 'PATCH',
        headers: { ...headers(adminId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'other' }),
      });
      expect(response.status).toBe(200);
      const update = ticketFieldsUpdateSuccessResponseSchema.parse(await response.json()).data;
      expect(update).toMatchObject({
        ticketId,
        category: 'other',
        priority: 'medium',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
      });

      const adminAfter = await readTicket(ticketId, adminId);
      const customerAfter = await readTicket(ticketId, customerId);
      if (adminAfter.viewerRole !== 'admin' || customerAfter.viewerRole !== 'customer') {
        throw new Error('Fixture returned an unexpected ticket detail role');
      }
      expect(adminAfter.ticket).toMatchObject({
        category: 'other',
        priority: 'medium',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
      });
      expect(adminAfter.ticket.updatedAt).toBe(update.updatedAt);
      expect(customerAfter.ticket.updatedAt).toBe(customerBefore.ticket.updatedAt);
      expect(customerAfter.ticket).not.toHaveProperty('categoryManuallyConfirmed');
      expect(customerAfter.ticket).not.toHaveProperty('priorityManuallyConfirmed');
      expect(adminAfter.events).toEqual(adminBefore.events);
      expect(customerAfter.events).toEqual(customerBefore.events);
      const [stored] = await database.db
        .select({ supportUpdatedAt: ticket.supportUpdatedAt })
        .from(ticket)
        .where(eq(ticket.id, ticketId));
      expect(stored?.supportUpdatedAt.getTime()).toBeGreaterThan(initialActivity.getTime());
    });

    it('confirms only explicitly submitted fields for the assigned Agent, including unchanged values', async () => {
      const ticketId = await createTicketFixture({ category: 'billing', priority: 'medium' });
      const categoryResponse = await patchFields(ticketId, agentId, { category: 'billing' });
      expect(categoryResponse.status).toBe(200);
      expect(
        ticketFieldsUpdateSuccessResponseSchema.parse(await categoryResponse.json()).data,
      ).toMatchObject({
        category: 'billing',
        priority: 'medium',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: false,
      });

      const priorityResponse = await patchFields(ticketId, agentId, { priority: 'high' });
      expect(priorityResponse.status).toBe(200);
      expect(
        ticketFieldsUpdateSuccessResponseSchema.parse(await priorityResponse.json()).data,
      ).toMatchObject({
        category: 'billing',
        priority: 'high',
        categoryManuallyConfirmed: true,
        priorityManuallyConfirmed: true,
      });
    });

    it('validates the partial request strictly and does not change fields on invalid input', async () => {
      const ticketId = await createTicketFixture();
      for (const requestBody of [
        {},
        { category: 'other-category' },
        { priority: 'urgent' },
        { categoryManuallyConfirmed: true },
        { category: 'other', categoryManuallyConfirmed: true },
      ]) {
        const response = await patchFields(ticketId, adminId, requestBody);
        expect(response.status).toBe(400);
        expect(apiErrorResponseSchema.parse(await response.json()).success).toBe(false);
      }
      const [unchanged] = await database.db
        .select({
          category: ticket.category,
          priority: ticket.priority,
          categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
          priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId));
      expect(unchanged).toMatchObject({
        category: 'other',
        priority: 'medium',
        categoryManuallyConfirmed: false,
        priorityManuallyConfirmed: false,
        supportUpdatedAt: initialActivity,
      });
    });

    it('enforces role, assignment, Active account, Closed, and read-only restrictions', async () => {
      const openTicketId = await createTicketFixture();
      expect((await patchFields(openTicketId, customerId, { category: 'account' })).status).toBe(
        403,
      );
      expect(
        (
          await patchFields(
            await createTicketFixture({ customerId: otherCustomerId }),
            customerId,
            { category: 'account' },
          )
        ).status,
      ).toBe(404);
      expect((await patchFields(openTicketId, otherAgentId, { category: 'account' })).status).toBe(
        404,
      );
      expect(
        (await patchFields(openTicketId, disabledAgentId, { category: 'account' })).status,
      ).toBe(401);
      expect(
        (
          await app.request(`/api/v1/tickets/${openTicketId}/fields`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ category: 'account' }),
          })
        ).status,
      ).toBe(401);

      const closedTicketId = await createTicketFixture({ status: 'closed' });
      expect((await patchFields(closedTicketId, adminId, { category: 'account' })).status).toBe(
        409,
      );
      const readOnlyResponse = await readOnlyApp.request(`/api/v1/tickets/${openTicketId}/fields`, {
        method: 'PATCH',
        headers: { ...headers(adminId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: 'account' }),
      });
      expect(readOnlyResponse.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readOnlyResponse.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );
      const [unchanged] = await database.db
        .select({
          category: ticket.category,
          categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
        })
        .from(ticket)
        .where(eq(ticket.id, openTicketId));
      expect(unchanged).toEqual({ category: 'other', categoryManuallyConfirmed: false });
    });

    it('rejects a former Agent field update waiting behind an Admin reassignment', async () => {
      const ticketId = await createTicketFixture();
      const lockClass = 42_009;
      const lockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const lockClient = await database.pool.connect();
      const ticketIdLiteral = `'${ticketId}'::uuid`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ticket09_gate_assignment()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            PERFORM pg_advisory_xact_lock(${lockClass}, ${lockObject});
            RETURN NEW;
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ticket09_gate_assignment_trigger
          BEFORE UPDATE ON ticket
          FOR EACH ROW
          WHEN (OLD.id = ${ticketIdLiteral} AND NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
          EXECUTE FUNCTION ticket09_gate_assignment();
        `);
        await lockClient.query('SELECT pg_advisory_lock($1, $2)', [lockClass, lockObject]);

        const assignmentPromise = app.request(`/api/v1/tickets/${ticketId}/assignee`, {
          method: 'PATCH',
          headers: { ...headers(adminId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ assigneeId: otherAgentId }),
        });
        await waitForDatabaseCondition(async () => {
          const result = await database.pool.query(
            `SELECT count(*)::int AS count
               FROM pg_locks
              WHERE locktype = 'advisory'
                AND classid = $1
                AND objid = $2
                AND NOT granted`,
            [lockClass, lockObject],
          );
          return (result.rows[0]?.count ?? 0) > 0;
        }, 'assignment transaction to wait at the advisory gate');

        const fieldPromise = patchFields(ticketId, agentId, { category: 'billing' });
        await waitForDatabaseCondition(async () => {
          const result = await database.pool.query(
            `SELECT count(*)::int AS count
               FROM pg_stat_activity
              WHERE datname = current_database()
                AND wait_event_type = 'Lock'`,
          );
          return (result.rows[0]?.count ?? 0) > 0;
        }, 'former Agent field update to wait behind reassignment');

        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        const [assignmentResponse, fieldResponse] = await Promise.all([
          assignmentPromise,
          fieldPromise,
        ]);
        expect(assignmentResponse.status).toBe(200);
        expect(fieldResponse.status).toBe(404);
        const [after] = await database.db
          .select({
            assigneeId: ticket.assigneeId,
            category: ticket.category,
            categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
          })
          .from(ticket)
          .where(eq(ticket.id, ticketId));
        expect(after).toEqual({
          assigneeId: otherAgentId,
          category: 'other',
          categoryManuallyConfirmed: false,
        });
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        lockClient.release();
        await database.pool.query(
          'DROP TRIGGER IF EXISTS ticket09_gate_assignment_trigger ON ticket',
        );
        await database.pool.query('DROP FUNCTION IF EXISTS ticket09_gate_assignment()');
      }
    });

    async function waitForDatabaseCondition(
      condition: () => Promise<boolean>,
      description: string,
    ) {
      for (let attempt = 0; attempt < 100; attempt += 1) {
        if (await condition()) return;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      throw new Error(`Timed out waiting for ${description}`);
    }
  });
}
