import {
  apiErrorResponseSchema,
  type CurrentUser,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, roundRobinState, ticket, ticketEvent, user } from '@repo/db';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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
  describe.skip('ticket assignment integration', () => {});
} else {
  describe('ticket assignment integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-08-customer-${suffix}`;
    const adminId = `ticket-08-admin-${suffix}`;
    const activeAgentId = `ticket-08-agent-${suffix}`;
    const replacementAgentId = `ticket-08-replacement-${suffix}`;
    const disabledAgentId = `ticket-08-disabled-${suffix}`;
    const users: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 08 Customer',
        email: `ticket-08-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: adminId,
        name: 'Ticket 08 Admin',
        email: `ticket-08-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: activeAgentId,
        name: 'Ticket 08 Active Agent',
        email: `ticket-08-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: replacementAgentId,
        name: 'Ticket 08 Replacement Agent',
        email: `ticket-08-replacement-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Ticket 08 Disabled Agent',
        email: `ticket-08-disabled-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
    ];
    const ticketIds: string[] = [];
    const initialActivity = new Date('2026-11-01T10:00:00.000Z');
    let roundRobinBeforeAll:
      | {
          id: number;
          lastAgentId: string | null;
          updatedAt: Date;
        }
      | undefined;

    const resolveCurrentUser = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-08-user');
      if (!id) return null;
      return users.find((entry) => entry.id === id) ?? null;
    };
    const authHandler = async () => new Response(null, { status: 404 });
    const app = createApp(webOrigin, authHandler, resolveCurrentUser, {
      database: database.db,
    });
    const readOnlyApp = createApp(webOrigin, authHandler, resolveCurrentUser, {
      database: database.db,
      businessWritesAllowed: false,
    });

    function headers(id: string) {
      return { 'x-ticket-08-user': id };
    }

    async function createTicketFixture(
      assigneeId: string | null = null,
      status: 'open' | 'closed' = 'open',
    ) {
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId,
          assigneeId,
          subject: 'Ticket 08 assignment integration fixture',
          status,
          category: 'other',
          priority: 'medium',
          createdAt: initialActivity,
          customerUpdatedAt: initialActivity,
          supportUpdatedAt: initialActivity,
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error('Ticket 08 fixture was not created');
      ticketIds.push(created.id);
      return created.id;
    }

    async function patchAssignee(ticketId: string, userId: string, assigneeId: string | null) {
      return app.request(`/api/v1/tickets/${ticketId}/assignee`, {
        method: 'PATCH',
        headers: { ...headers(userId), 'content-type': 'application/json' },
        body: JSON.stringify({ assigneeId }),
      });
    }

    beforeAll(async () => {
      [roundRobinBeforeAll] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      await database.db
        .insert(roundRobinState)
        .values({
          id: 1,
          lastAgentId: `ticket-08-pointer-${suffix}`,
          updatedAt: initialActivity,
        })
        .onConflictDoUpdate({
          target: roundRobinState.id,
          set: { lastAgentId: `ticket-08-pointer-${suffix}`, updatedAt: initialActivity },
        });
      await database.db.insert(user).values(
        users.map((entry) => ({
          ...userDatabaseFixture(entry),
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
          users.map(({ id }) => id),
        ),
      );
      if (roundRobinBeforeAll) {
        await database.db
          .update(roundRobinState)
          .set({
            lastAgentId: roundRobinBeforeAll.lastAgentId,
            updatedAt: roundRobinBeforeAll.updatedAt,
          })
          .where(eq(roundRobinState.id, roundRobinBeforeAll.id));
      } else {
        await database.db.delete(roundRobinState).where(eq(roundRobinState.id, 1));
      }
      await database.pool.end();
    });

    it('lists only minimal Active Agent choices and atomically assigns or unassigns an Open ticket', async () => {
      const ticketId = await createTicketFixture();
      const assigneesResponse = await app.request(`/api/v1/tickets/${ticketId}/assignees`, {
        headers: headers(adminId),
      });
      expect(assigneesResponse.status).toBe(200);
      const assignees = ticketAssignableAgentsSuccessResponseSchema.parse(
        await assigneesResponse.json(),
      ).data;
      expect(assignees.agents).toContainEqual({
        id: activeAgentId,
        name: 'Ticket 08 Active Agent',
      });
      expect(assignees.agents).toContainEqual({
        id: replacementAgentId,
        name: 'Ticket 08 Replacement Agent',
      });
      expect(assignees.agents.some((agent) => agent.id === disabledAgentId)).toBe(false);
      expect(Object.keys(assignees.agents[0] ?? {}).sort()).toEqual(['id', 'name']);

      const before = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .then((rows) => rows[0]);
      const [roundRobinBefore] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));

      const assignResponse = await patchAssignee(ticketId, adminId, activeAgentId);
      expect(assignResponse.status).toBe(200);
      expect(
        ticketAssigneeUpdateSuccessResponseSchema.parse(await assignResponse.json()).data,
      ).toEqual(
        expect.objectContaining({
          ticketId,
          assigneeId: activeAgentId,
          assigneeName: 'Ticket 08 Active Agent',
        }),
      );

      const afterAssign = await database.db
        .select({
          assigneeId: ticket.assigneeId,
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .then((rows) => rows[0]);
      expect(afterAssign?.assigneeId).toBe(activeAgentId);
      expect(afterAssign?.status).toBe(before?.status);
      expect(afterAssign?.customerUpdatedAt).toEqual(before?.customerUpdatedAt);
      expect(afterAssign?.supportUpdatedAt.getTime()).toBeGreaterThan(
        before?.supportUpdatedAt.getTime() ?? 0,
      );
      const [roundRobinAfter] = await database.db
        .select()
        .from(roundRobinState)
        .where(eq(roundRobinState.id, 1));
      expect(roundRobinAfter ?? null).toEqual(roundRobinBefore ?? null);

      const agentAssigneesResponse = await app.request(`/api/v1/tickets/${ticketId}/assignees`, {
        headers: headers(activeAgentId),
      });
      expect(agentAssigneesResponse.status).toBe(403);
      expect((await patchAssignee(ticketId, activeAgentId, replacementAgentId)).status).toBe(403);
      const customerAssigneesResponse = await app.request(`/api/v1/tickets/${ticketId}/assignees`, {
        headers: headers(customerId),
      });
      expect(customerAssigneesResponse.status).toBe(403);
      expect((await patchAssignee(ticketId, customerId, null)).status).toBe(403);

      const adminDetailResponse = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(adminId),
      });
      const adminDetail = ticketDetailSuccessResponseSchema.parse(
        await adminDetailResponse.json(),
      ).data;
      expect(adminDetail.viewerRole).toBe('admin');
      if (adminDetail.viewerRole === 'admin') {
        expect(adminDetail.events).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              type: 'assigned',
              previousAssigneeName: null,
              assigneeName: 'Ticket 08 Active Agent',
            }),
          ]),
        );
      }

      const customerDetailResponse = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(customerId),
      });
      const customerPayload = await customerDetailResponse.json();
      const customerDetail = ticketDetailSuccessResponseSchema.parse(customerPayload).data;
      expect(customerDetail.viewerRole).toBe('customer');
      const customerPayloadText = JSON.stringify(customerPayload);
      expect(customerPayloadText).not.toContain('previousAssigneeName');
      expect(customerPayloadText).not.toContain('"type":"assigned"');

      const invalidDisabledTarget = await patchAssignee(ticketId, adminId, disabledAgentId);
      expect(invalidDisabledTarget.status).toBe(422);
      expect(apiErrorResponseSchema.parse(await invalidDisabledTarget.json()).error.code).toBe(
        'INVALID_ASSIGNEE',
      );
      const invalidCustomerTarget = await patchAssignee(ticketId, adminId, customerId);
      expect(invalidCustomerTarget.status).toBe(422);
      const invalidAdminTarget = await patchAssignee(ticketId, adminId, adminId);
      expect(invalidAdminTarget.status).toBe(422);

      const unassignResponse = await patchAssignee(ticketId, adminId, null);
      expect(unassignResponse.status).toBe(200);
      expect(
        ticketAssigneeUpdateSuccessResponseSchema.parse(await unassignResponse.json()).data,
      ).toEqual(expect.objectContaining({ ticketId, assigneeId: null, assigneeName: null }));

      const events = await database.db
        .select({ previousValue: ticketEvent.previousValue, newValue: ticketEvent.newValue })
        .from(ticketEvent)
        .where(and(eq(ticketEvent.ticketId, ticketId), eq(ticketEvent.type, 'assigned')));
      expect(events).toEqual([
        { previousValue: null, newValue: activeAgentId },
        { previousValue: activeAgentId, newValue: null },
      ]);
    });

    it('transfers from a Disabled current Agent to an Active Agent and revokes the former Agent immediately', async () => {
      const ticketId = await createTicketFixture(disabledAgentId);
      const assigneesResponse = await app.request(`/api/v1/tickets/${ticketId}/assignees`, {
        headers: headers(adminId),
      });
      const assignees = ticketAssignableAgentsSuccessResponseSchema.parse(
        await assigneesResponse.json(),
      ).data;
      expect(assignees.agents.some((agent) => agent.id === disabledAgentId)).toBe(false);

      const transferResponse = await patchAssignee(ticketId, adminId, replacementAgentId);
      expect(transferResponse.status).toBe(200);
      const adminDetailResponse = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(adminId),
      });
      const detail = ticketDetailSuccessResponseSchema.parse(await adminDetailResponse.json()).data;
      if (detail.viewerRole === 'admin') {
        expect(detail.events).toContainEqual(
          expect.objectContaining({
            type: 'assigned',
            previousAssigneeName: 'Ticket 08 Disabled Agent',
            assigneeName: 'Ticket 08 Replacement Agent',
          }),
        );
      }

      const formerAgentDetail = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(activeAgentId),
      });
      expect(formerAgentDetail.status).toBe(404);
    });

    it('removes a former Active Agent from list, detail, conversation, and both write scopes after transfer', async () => {
      const ticketId = await createTicketFixture(activeAgentId);
      const transferResponse = await patchAssignee(ticketId, adminId, replacementAgentId);
      expect(transferResponse.status).toBe(200);

      const formerListResponse = await app.request('/api/v1/tickets?page=1&pageSize=10', {
        headers: headers(activeAgentId),
      });
      const formerList = await formerListResponse.json();
      expect(JSON.stringify(formerList)).not.toContain(ticketId);

      const formerDetail = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(activeAgentId),
      });
      expect(formerDetail.status).toBe(404);
      const formerMessages = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        headers: headers(activeAgentId),
      });
      expect(formerMessages.status).toBe(404);
      const formerInternalNote = await app.request(`/api/v1/tickets/${ticketId}/internal-notes`, {
        method: 'POST',
        headers: { ...headers(activeAgentId), 'content-type': 'application/json' },
        body: JSON.stringify({ body: 'Stale former Agent note' }),
      });
      expect(formerInternalNote.status).toBe(404);
      const formerPublicReply = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: { ...headers(activeAgentId), 'content-type': 'application/json' },
        body: JSON.stringify({ body: 'Stale former Agent reply' }),
      });
      expect(formerPublicReply.status).toBe(404);

      const replacementDetail = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: headers(replacementAgentId),
      });
      expect(replacementDetail.status).toBe(200);
    });

    it('serializes reassignment against stale former-Agent public and internal writes', async () => {
      const ticketId = await createTicketFixture(activeAgentId);
      const lockClass = 42_008;
      const lockObject = Math.floor(Math.random() * 1_000_000_000) + 1;
      const lockClient = await database.pool.connect();
      const ticketIdLiteral = `'${ticketId}'::uuid`;

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ticket08_gate_assignment()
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
          CREATE TRIGGER ticket08_gate_assignment_trigger
          BEFORE UPDATE ON ticket
          FOR EACH ROW
          WHEN (OLD.id = ${ticketIdLiteral} AND NEW.assignee_id IS DISTINCT FROM OLD.assignee_id)
          EXECUTE FUNCTION ticket08_gate_assignment();
        `);
        await lockClient.query('SELECT pg_advisory_lock($1, $2)', [lockClass, lockObject]);

        const assignmentPromise = patchAssignee(ticketId, adminId, replacementAgentId);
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
        }, 'assignment transaction to wait at the test gate');

        const formerNotePromise = app.request(`/api/v1/tickets/${ticketId}/internal-notes`, {
          method: 'POST',
          headers: { ...headers(activeAgentId), 'content-type': 'application/json' },
          body: JSON.stringify({ body: 'Concurrent stale Agent note' }),
        });
        const formerReplyPromise = app.request(`/api/v1/tickets/${ticketId}/messages`, {
          method: 'POST',
          headers: { ...headers(activeAgentId), 'content-type': 'application/json' },
          body: JSON.stringify({ body: 'Concurrent stale Agent reply' }),
        });
        await waitForDatabaseCondition(async () => {
          const result = await database.pool.query(
            `SELECT count(*)::int AS count
                 FROM pg_stat_activity
                WHERE datname = current_database()
                  AND wait_event_type = 'Lock'`,
          );
          return (result.rows[0]?.count ?? 0) >= 2;
        }, 'both former-Agent writes to wait behind the assignment row lock');

        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        const [assignmentResponse, noteResponse, replyResponse] = await Promise.all([
          assignmentPromise,
          formerNotePromise,
          formerReplyPromise,
        ]);
        expect(assignmentResponse.status).toBe(200);
        expect(noteResponse.status).toBe(404);
        expect(replyResponse.status).toBe(404);
      } finally {
        await lockClient.query('SELECT pg_advisory_unlock($1, $2)', [lockClass, lockObject]);
        lockClient.release();
        await database.pool.query(
          'DROP TRIGGER IF EXISTS ticket08_gate_assignment_trigger ON ticket',
        );
        await database.pool.query('DROP FUNCTION IF EXISTS ticket08_gate_assignment()');
      }
    });

    it('rolls back the assignment and Support clock if its internal event cannot be inserted', async () => {
      const ticketId = await createTicketFixture();
      const ticketIdLiteral = `'${ticketId}'::uuid`;
      const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});

      try {
        await database.pool.query(`
          CREATE OR REPLACE FUNCTION ticket08_reject_assignment_event()
          RETURNS trigger
          LANGUAGE plpgsql
          AS $$
          BEGIN
            RAISE EXCEPTION 'ticket 08 assignment event gate';
          END;
          $$;
        `);
        await database.pool.query(`
          CREATE TRIGGER ticket08_reject_assignment_event_trigger
          BEFORE INSERT ON ticket_event
          FOR EACH ROW
          WHEN (NEW.ticket_id = ${ticketIdLiteral} AND NEW.type = 'assigned')
          EXECUTE FUNCTION ticket08_reject_assignment_event();
        `);

        const response = await patchAssignee(ticketId, adminId, activeAgentId);
        expect(response.status).toBe(500);

        const [after] = await database.db
          .select({ assigneeId: ticket.assigneeId, supportUpdatedAt: ticket.supportUpdatedAt })
          .from(ticket)
          .where(eq(ticket.id, ticketId));
        expect(after?.assigneeId).toBeNull();
        expect(after?.supportUpdatedAt).toEqual(initialActivity);
        const events = await database.db
          .select({ id: ticketEvent.id })
          .from(ticketEvent)
          .where(and(eq(ticketEvent.ticketId, ticketId), eq(ticketEvent.type, 'assigned')));
        expect(events).toHaveLength(0);
      } finally {
        errorLog.mockRestore();
        await database.pool.query(
          'DROP TRIGGER IF EXISTS ticket08_reject_assignment_event_trigger ON ticket_event',
        );
        await database.pool.query('DROP FUNCTION IF EXISTS ticket08_reject_assignment_event()');
      }
    });

    it('rejects Closed tickets and read-only assignment writes', async () => {
      const closedTicketId = await createTicketFixture(null, 'closed');
      const closedResponse = await patchAssignee(closedTicketId, adminId, activeAgentId);
      expect(closedResponse.status).toBe(409);

      const openTicketId = await createTicketFixture();
      const readOnlyResponse = await readOnlyApp.request(
        `/api/v1/tickets/${openTicketId}/assignee`,
        {
          method: 'PATCH',
          headers: { ...headers(adminId), 'content-type': 'application/json' },
          body: JSON.stringify({ assigneeId: activeAgentId }),
        },
      );
      expect(readOnlyResponse.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readOnlyResponse.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );
      const [unchanged] = await database.db
        .select({ assigneeId: ticket.assigneeId })
        .from(ticket)
        .where(eq(ticket.id, openTicketId));
      expect(unchanged?.assigneeId).toBeNull();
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
