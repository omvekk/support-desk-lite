import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  ticketDetailSuccessResponseSchema,
  ticketInternalNoteSuccessResponseSchema,
  ticketListSuccessResponseSchema,
  ticketMessagesSuccessResponseSchema,
  ticketPublicReplySuccessResponseSchema,
  ticketStateChangeSuccessResponseSchema,
} from '@repo/contracts';
import {
  createDbClient,
  ticket,
  ticketEvent,
  ticketMessage,
  user,
  userAccountStatus,
} from '@repo/db';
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
  describe.skip('ticket message integration', () => {});
} else {
  describe('ticket message integration', () => {
    const database = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-05-customer-${suffix}`;
    const otherCustomerId = `ticket-05-other-customer-${suffix}`;
    const disabledCustomerId = `ticket-05-disabled-customer-${suffix}`;
    const agentId = `ticket-05-agent-${suffix}`;
    const disabledAgentId = `ticket-05-disabled-agent-${suffix}`;
    const otherAgentId = `ticket-05-other-agent-${suffix}`;
    const adminId = `ticket-05-admin-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 05 Customer',
        email: `ticket-05-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherCustomerId,
        name: 'Ticket 05 Other Customer',
        email: `ticket-05-other-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: disabledCustomerId,
        name: 'Ticket 05 Disabled Customer',
        email: `ticket-05-disabled-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'disabled',
      },
      {
        id: agentId,
        name: 'Ticket 05 Agent',
        email: `ticket-05-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: disabledAgentId,
        name: 'Ticket 05 Disabled Agent',
        email: `ticket-05-disabled-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'disabled',
      },
      {
        id: otherAgentId,
        name: 'Ticket 05 Other Agent',
        email: `ticket-05-other-agent-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: adminId,
        name: 'Ticket 05 Admin',
        email: `ticket-05-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
    ];
    const ticketIds: string[] = [];

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-05-user');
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

    async function createFixtureTicket(
      ownerId = customerId,
      assigneeId: string | null = agentId,
      status: 'open' | 'in_progress' | 'waiting_customer' | 'resolved' | 'closed' = 'open',
    ) {
      const earlier = new Date('2026-11-01T10:00:00.000Z');
      const [created] = await database.db
        .insert(ticket)
        .values({
          customerId: ownerId,
          assigneeId,
          subject: 'Public reply integration fixture',
          status,
          category: 'other',
          priority: 'medium',
          createdAt: earlier,
          customerUpdatedAt: earlier,
          supportUpdatedAt: earlier,
        })
        .returning({ id: ticket.id });
      if (!created) throw new Error('Fixture ticket was not created');
      ticketIds.push(created.id);
      await database.db.insert(ticketEvent).values({
        ticketId: created.id,
        type: 'created',
        actorUserId: ownerId,
        createdAt: earlier,
      });
      if (assigneeId) {
        await database.db.insert(ticketEvent).values({
          ticketId: created.id,
          type: 'assigned',
          previousValue: null,
          newValue: assigneeId,
          createdAt: new Date(earlier.getTime() + 1),
        });
      }
      return created.id;
    }

    async function addMessage(
      ticketId: string,
      authorId: string,
      body: string,
      createdAt: Date,
      visibility: 'public' | 'internal' = 'public',
    ) {
      return database.db
        .insert(ticketMessage)
        .values({
          ticketId,
          authorId,
          visibility,
          body,
          createdAt,
        })
        .returning({ id: ticketMessage.id });
    }

    function userHeaders(id: string) {
      return { 'x-ticket-05-user': id };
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

    it('reads stable public message pages without exposing notes or other ticket scopes', async () => {
      const ticketId = await createFixtureTicket();
      const createdAt = new Date('2026-11-02T10:00:00.000Z');
      await Promise.all([
        addMessage(ticketId, customerId, 'Earlier customer reply', createdAt),
        addMessage(
          ticketId,
          agentId,
          'Earlier public agent reply',
          new Date(createdAt.getTime() + 1000),
        ),
        addMessage(
          ticketId,
          customerId,
          'Recent customer reply',
          new Date(createdAt.getTime() + 2000),
        ),
        addMessage(
          ticketId,
          agentId,
          'Recent public agent reply',
          new Date(createdAt.getTime() + 3000),
        ),
        addMessage(
          ticketId,
          agentId,
          'Internal support note',
          new Date(createdAt.getTime() + 3500),
          'internal',
        ),
      ]);

      const firstPageResponse = await app.request(`/api/v1/tickets/${ticketId}/messages?limit=2`, {
        headers: userHeaders(customerId),
      });
      expect(firstPageResponse.status).toBe(200);
      const firstPage = ticketMessagesSuccessResponseSchema.parse(
        await firstPageResponse.json(),
      ).data;
      expect(firstPage.viewerRole).toBe('customer');
      expect(firstPage.messages.map(({ body }) => body)).toHaveLength(2);
      expect(firstPage.messages.every((message) => !('visibility' in message))).toBe(true);
      expect(firstPage.page.hasOlder).toBe(true);
      expect(firstPage.page.nextCursor).not.toBeNull();

      await addMessage(
        ticketId,
        customerId,
        'New reply after the first page',
        new Date(createdAt.getTime() + 5000),
      );
      const cursor = firstPage.page.nextCursor;
      if (!cursor) throw new Error('First message page did not include its cursor');
      const olderPageResponse = await app.request(
        `/api/v1/tickets/${ticketId}/messages?limit=2&beforeCreatedAt=${encodeURIComponent(cursor.createdAt)}&beforeId=${cursor.id}`,
        { headers: userHeaders(customerId) },
      );
      expect(olderPageResponse.status).toBe(200);
      const olderPage = ticketMessagesSuccessResponseSchema.parse(
        await olderPageResponse.json(),
      ).data;
      const pageMessageIds = new Set(firstPage.messages.map(({ id }) => id));
      expect(olderPage.messages.every(({ id }) => !pageMessageIds.has(id))).toBe(true);
      expect(olderPage.messages.map(({ body }) => body)).toEqual([
        'Earlier customer reply',
        'Earlier public agent reply',
      ]);
      expect(olderPage.page.hasOlder).toBe(false);
      expect(olderPage.page.nextCursor).toBeNull();
      expect(JSON.stringify(firstPage)).not.toContain('Internal support note');

      const staffResponse = await app.request(`/api/v1/tickets/${ticketId}/messages?limit=10`, {
        headers: userHeaders(agentId),
      });
      const staffPage = ticketMessagesSuccessResponseSchema.parse(await staffResponse.json()).data;
      expect(staffPage.viewerRole).toBe('agent');
      expect(staffPage.messages.some((message) => message.body === 'Internal support note')).toBe(
        true,
      );
      expect(
        staffPage.messages.some(
          (message) => 'visibility' in message && message.visibility === 'internal',
        ),
      ).toBe(true);

      const otherCustomerTicketId = await createFixtureTicket(otherCustomerId);
      const outOfScope = await app.request(`/api/v1/tickets/${otherCustomerTicketId}/messages`, {
        headers: userHeaders(customerId),
      });
      expect(outOfScope.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await outOfScope.json()).error.code).toBe('NOT_FOUND');
      const otherAgent = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        headers: userHeaders(otherAgentId),
      });
      expect(otherAgent.status).toBe(404);
    });

    it('rejects invalid message cursors and disabled or unauthenticated readers', async () => {
      const ticketId = await createFixtureTicket();
      const invalidCursor = await app.request(
        `/api/v1/tickets/${ticketId}/messages?beforeId=${crypto.randomUUID()}`,
        { headers: userHeaders(customerId) },
      );
      expect(invalidCursor.status).toBe(400);
      expect(apiErrorResponseSchema.parse(await invalidCursor.json()).error.code).toBe(
        'VALIDATION_ERROR',
      );

      const anonymous = await app.request(`/api/v1/tickets/${ticketId}/messages`);
      expect(anonymous.status).toBe(401);
      const disabled = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        headers: userHeaders(disabledCustomerId),
      });
      expect(disabled.status).toBe(401);
    });

    it.each([
      { startingStatus: 'open' as const, expectedStatus: 'open' as const },
      { startingStatus: 'in_progress' as const, expectedStatus: 'in_progress' as const },
      { startingStatus: 'waiting_customer' as const, expectedStatus: 'in_progress' as const },
      { startingStatus: 'resolved' as const, expectedStatus: 'in_progress' as const },
    ])(
      'stores an owning Customer public reply and applies the $startingStatus reopen rule',
      async ({ startingStatus, expectedStatus }) => {
        const ticketId = await createFixtureTicket(customerId, agentId, startingStatus);
        const [before] = await database.db
          .select({
            customerUpdatedAt: ticket.customerUpdatedAt,
            supportUpdatedAt: ticket.supportUpdatedAt,
          })
          .from(ticket)
          .where(eq(ticket.id, ticketId))
          .limit(1);
        if (!before) throw new Error('Fixture ticket was not found');

        const response = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
          method: 'POST',
          headers: {
            ...userHeaders(customerId),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ body: 'Please check the export again.' }),
        });
        expect(response.status).toBe(201);
        const reply = ticketPublicReplySuccessResponseSchema.parse(await response.json()).data;
        expect(reply).toMatchObject({
          authorName: 'Ticket 05 Customer',
          authorRole: 'customer',
          body: 'Please check the export again.',
          status: expectedStatus,
        });
        expect(reply.updatedAt).toMatch(/Z$/);

        const [after] = await database.db
          .select({
            status: ticket.status,
            customerUpdatedAt: ticket.customerUpdatedAt,
            supportUpdatedAt: ticket.supportUpdatedAt,
          })
          .from(ticket)
          .where(eq(ticket.id, ticketId))
          .limit(1);
        expect(after?.status).toBe(expectedStatus);
        expect(after?.customerUpdatedAt.getTime()).toBeGreaterThan(
          before.customerUpdatedAt.getTime(),
        );
        expect(after?.supportUpdatedAt.getTime()).toBeGreaterThan(
          before.supportUpdatedAt.getTime(),
        );

        const messages = await database.db
          .select({ body: ticketMessage.body, visibility: ticketMessage.visibility })
          .from(ticketMessage)
          .where(eq(ticketMessage.ticketId, ticketId));
        expect(messages).toHaveLength(1);
        expect(messages[0]).toMatchObject({
          body: 'Please check the export again.',
          visibility: 'public',
        });

        const statusEvents = await database.db
          .select({ previousValue: ticketEvent.previousValue, newValue: ticketEvent.newValue })
          .from(ticketEvent)
          .where(and(eq(ticketEvent.ticketId, ticketId), eq(ticketEvent.type, 'status_changed')));
        if (startingStatus === expectedStatus) {
          expect(statusEvents).toEqual([]);
        } else {
          expect(statusEvents).toEqual([
            { previousValue: startingStatus, newValue: expectedStatus },
          ]);
        }
      },
    );

    it('allows current staff to send a reply without changing state and preserves scoped events', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'waiting_customer');
      const agentReply = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'We are checking the export issue now.' }),
      });
      expect(agentReply.status).toBe(201);
      expect(
        ticketPublicReplySuccessResponseSchema.parse(await agentReply.json()).data.status,
      ).toBe('waiting_customer');

      const unassignedTicket = await createFixtureTicket(otherCustomerId, null, 'open');
      const adminReply = await app.request(`/api/v1/tickets/${unassignedTicket}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(adminId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'I will take ownership of this request.' }),
      });
      expect(adminReply.status).toBe(201);

      const customerActivityAt = new Date('2026-11-02T12:00:00.000Z');
      const supportActivityAt = new Date('2026-11-02T13:00:00.000Z');
      await database.db
        .update(ticket)
        .set({ customerUpdatedAt: customerActivityAt, supportUpdatedAt: supportActivityAt })
        .where(eq(ticket.id, ticketId));

      const customerDetail = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: userHeaders(customerId),
      });
      const customerTicket = ticketDetailSuccessResponseSchema.parse(
        await customerDetail.json(),
      ).data;
      expect(customerTicket.ticket.updatedAt).toBe(customerActivityAt.toISOString());
      const customerEvents = customerTicket.events;
      expect(customerEvents.every((event) => event.type !== 'assigned')).toBe(true);
      const staffDetail = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: userHeaders(agentId),
      });
      const staffTicket = ticketDetailSuccessResponseSchema.parse(await staffDetail.json()).data;
      expect(staffTicket.ticket.updatedAt).toBe(supportActivityAt.toISOString());
      expect(staffTicket.events.some((event) => event.type === 'assigned')).toBe(true);
    });

    it('rechecks the current Agent assignment when reading and replying', async () => {
      const ticketId = await createFixtureTicket();
      await database.db
        .update(ticket)
        .set({ assigneeId: otherAgentId })
        .where(eq(ticket.id, ticketId));

      const formerAgentRead = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        headers: userHeaders(agentId),
      });
      expect(formerAgentRead.status).toBe(404);
      const formerAgentReply = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'This reply uses a stale assignment.' }),
      });
      expect(formerAgentReply.status).toBe(404);

      const newAgentReply = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(otherAgentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'The current owner can reply.' }),
      });
      expect(newAgentReply.status).toBe(201);
    });

    it('rejects Closed replies and read-only writes without changing business data', async () => {
      const closedTicketId = await createFixtureTicket(customerId, agentId, 'closed');
      const [closedBefore] = await database.db
        .select({ customerUpdatedAt: ticket.customerUpdatedAt, status: ticket.status })
        .from(ticket)
        .where(eq(ticket.id, closedTicketId))
        .limit(1);
      if (!closedBefore) throw new Error('Fixture ticket was not found');
      const closedReply = await app.request(`/api/v1/tickets/${closedTicketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(customerId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'This ticket is closed.' }),
      });
      expect(closedReply.status).toBe(409);
      expect(apiErrorResponseSchema.parse(await closedReply.json()).error.code).toBe('CONFLICT');

      const openTicketId = await createFixtureTicket();
      const readonlyReply = await readOnlyApp.request(`/api/v1/tickets/${openTicketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(customerId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'This public write is disabled.' }),
      });
      expect(readonlyReply.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readonlyReply.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );
      const hiddenReadonlyReply = await readOnlyApp.request(
        `/api/v1/tickets/${openTicketId}/messages`,
        {
          method: 'POST',
          headers: { ...userHeaders(otherCustomerId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: 'This resource is out of scope.' }),
        },
      );
      expect(hiddenReadonlyReply.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await hiddenReadonlyReply.json()).error.code).toBe(
        'NOT_FOUND',
      );

      const messages = await database.db
        .select({ id: ticketMessage.id })
        .from(ticketMessage)
        .where(inArray(ticketMessage.ticketId, [closedTicketId, openTicketId]));
      expect(messages).toEqual([]);
      const [closedAfter] = await database.db
        .select({ customerUpdatedAt: ticket.customerUpdatedAt, status: ticket.status })
        .from(ticket)
        .where(eq(ticket.id, closedTicketId))
        .limit(1);
      expect(closedAfter).toEqual(closedBefore);
    });

    it('rolls back the public message, status event, and both clocks when message insertion fails', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'resolved');
      const functionName = `ticket_05_reject_reply_${suffix.replaceAll('-', '')}`;
      const triggerName = `ticket_05_reject_reply_${suffix.replaceAll('-', '')}`;
      const [before] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      if (!before) throw new Error('Fixture ticket was not found');

      try {
        await database.pool.query(`
          CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF NEW.ticket_id = '${ticketId}'::uuid THEN
              RAISE EXCEPTION 'ticket 05 integration rollback';
            END IF;
            RETURN NEW;
          END;
          $$
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerName}
          BEFORE INSERT ON ticket_message
          FOR EACH ROW EXECUTE FUNCTION ${functionName}()
        `);

        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
          const response = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
            method: 'POST',
            headers: { ...userHeaders(customerId), 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: 'This reply triggers a rollback.' }),
          });
          expect(response.status).toBe(500);
          expect(apiErrorResponseSchema.parse(await response.json()).error.code).toBe(
            'INTERNAL_SERVER_ERROR',
          );
        } finally {
          errorSpy.mockRestore();
        }
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ticket_message`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${functionName}()`);
      }

      const [after] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      expect(after).toEqual(before);
      expect(
        await database.db
          .select({ id: ticketMessage.id })
          .from(ticketMessage)
          .where(eq(ticketMessage.ticketId, ticketId)),
      ).toEqual([]);
      expect(
        await database.db
          .select({ id: ticketEvent.id })
          .from(ticketEvent)
          .where(and(eq(ticketEvent.ticketId, ticketId), eq(ticketEvent.type, 'status_changed'))),
      ).toEqual([]);
    });

    it('stores Internal Notes for assigned staff and Admin without changing Customer-visible data', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'waiting_customer');
      const [before] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      if (!before) throw new Error('Fixture ticket was not found');

      const customerListBefore = ticketListSuccessResponseSchema.parse(
        await (await app.request('/api/v1/tickets', { headers: userHeaders(customerId) })).json(),
      ).data;
      const staffListBefore = ticketListSuccessResponseSchema.parse(
        await (await app.request('/api/v1/tickets', { headers: userHeaders(agentId) })).json(),
      ).data;
      const noteBody = 'Please check the worker retry path with engineering.';
      const response = await app.request(`/api/v1/tickets/${ticketId}/internal-notes`, {
        method: 'POST',
        headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: noteBody }),
      });
      expect(response.status).toBe(201);
      expect(
        ticketInternalNoteSuccessResponseSchema.parse(await response.json()).data,
      ).toMatchObject({
        authorName: 'Ticket 05 Agent',
        authorRole: 'agent',
        body: noteBody,
        visibility: 'internal',
      });

      const [after] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      expect(after?.status).toBe(before.status);
      expect(after?.customerUpdatedAt).toEqual(before.customerUpdatedAt);
      expect(after?.supportUpdatedAt.getTime()).toBeGreaterThan(before.supportUpdatedAt.getTime());

      const customerPageResponse = await app.request(
        `/api/v1/tickets/${ticketId}/messages?limit=10`,
        { headers: userHeaders(customerId) },
      );
      const customerPage = ticketMessagesSuccessResponseSchema.parse(
        await customerPageResponse.json(),
      ).data;
      expect(customerPage.viewerRole).toBe('customer');
      expect(customerPage.messages).toEqual([]);
      expect(JSON.stringify(customerPage)).not.toContain(noteBody);
      expect(customerPage.messages.every((message) => !('visibility' in message))).toBe(true);

      const staffPageResponse = await app.request(`/api/v1/tickets/${ticketId}/messages?limit=10`, {
        headers: userHeaders(agentId),
      });
      const staffPage = ticketMessagesSuccessResponseSchema.parse(
        await staffPageResponse.json(),
      ).data;
      expect(staffPage.viewerRole).toBe('agent');
      expect(staffPage.messages).toContainEqual(
        expect.objectContaining({ body: noteBody, visibility: 'internal' }),
      );

      const customerDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
        ).json(),
      ).data;
      expect(customerDetail.events.map((event) => event.type)).toEqual(['created']);
      expect(JSON.stringify(customerDetail)).not.toContain(noteBody);

      const customerListAfter = ticketListSuccessResponseSchema.parse(
        await (await app.request('/api/v1/tickets', { headers: userHeaders(customerId) })).json(),
      ).data;
      const staffListAfter = ticketListSuccessResponseSchema.parse(
        await (await app.request('/api/v1/tickets', { headers: userHeaders(agentId) })).json(),
      ).data;
      expect(customerListAfter.counts).toEqual(customerListBefore.counts);
      expect(staffListAfter.counts).toEqual(staffListBefore.counts);

      const unassignedTicketId = await createFixtureTicket(otherCustomerId, null, 'open');
      const adminNote = await app.request(`/api/v1/tickets/${unassignedTicketId}/internal-notes`, {
        method: 'POST',
        headers: { ...userHeaders(adminId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'I reviewed this unassigned issue.' }),
      });
      expect(adminNote.status).toBe(201);
      expect(
        ticketInternalNoteSuccessResponseSchema.parse(await adminNote.json()).data,
      ).toMatchObject({ authorRole: 'admin', visibility: 'internal' });
    });

    it('rejects Customer, cross-scope, former-Assignee, and Disabled Internal Note writes', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'open');
      const noteBody = 'This note must stay within support.';
      const post = (userId: string, targetTicketId = ticketId) =>
        app.request(`/api/v1/tickets/${targetTicketId}/internal-notes`, {
          method: 'POST',
          headers: { ...userHeaders(userId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: noteBody }),
        });

      const customer = await post(customerId);
      expect(customer.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await customer.json()).error.code).toBe('FORBIDDEN');

      const otherCustomerTicketId = await createFixtureTicket(otherCustomerId, agentId, 'open');
      const crossCustomer = await post(customerId, otherCustomerTicketId);
      expect(crossCustomer.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await crossCustomer.json()).error.code).toBe('NOT_FOUND');

      const otherAgent = await post(otherAgentId);
      expect(otherAgent.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await otherAgent.json()).error.code).toBe('NOT_FOUND');

      await database.db
        .update(ticket)
        .set({ assigneeId: otherAgentId })
        .where(eq(ticket.id, ticketId));
      const formerAssignee = await post(agentId);
      expect(formerAssignee.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await formerAssignee.json()).error.code).toBe(
        'NOT_FOUND',
      );

      const disabledTicketId = await createFixtureTicket(customerId, disabledAgentId, 'open');
      const disabledAgent = await post(disabledAgentId, disabledTicketId);
      expect(disabledAgent.status).toBe(401);
      expect(apiErrorResponseSchema.parse(await disabledAgent.json()).error.code).toBe(
        'UNAUTHORIZED',
      );

      const notes = await database.db
        .select({ body: ticketMessage.body })
        .from(ticketMessage)
        .where(
          inArray(ticketMessage.ticketId, [ticketId, otherCustomerTicketId, disabledTicketId]),
        );
      expect(notes).toEqual([]);
    });

    it('rejects Internal Notes on Closed and read-only tickets without changing ticket data', async () => {
      const closedTicketId = await createFixtureTicket(customerId, agentId, 'closed');
      const openTicketId = await createFixtureTicket(customerId, agentId, 'open');
      const before = await database.db
        .select({
          id: ticket.id,
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(inArray(ticket.id, [closedTicketId, openTicketId]))
        .orderBy(ticket.id);
      const post = (targetApp: typeof app, ticketId: string) =>
        targetApp.request(`/api/v1/tickets/${ticketId}/internal-notes`, {
          method: 'POST',
          headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: 'This note must not persist.' }),
        });

      const closed = await post(app, closedTicketId);
      expect(closed.status).toBe(409);
      expect(apiErrorResponseSchema.parse(await closed.json()).error.code).toBe('CONFLICT');

      const readOnly = await post(readOnlyApp, openTicketId);
      expect(readOnly.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readOnly.json()).error.code).toBe('READ_ONLY_MODE');

      const after = await database.db
        .select({
          id: ticket.id,
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(inArray(ticket.id, [closedTicketId, openTicketId]))
        .orderBy(ticket.id);
      expect(after).toEqual(before);
      expect(
        await database.db
          .select({ id: ticketMessage.id })
          .from(ticketMessage)
          .where(inArray(ticketMessage.ticketId, [closedTicketId, openTicketId])),
      ).toEqual([]);
    });

    it('rolls back an Internal Note and Support activity clock when message insertion fails', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'open');
      const functionName = `ticket_06_reject_note_${suffix.replaceAll('-', '')}`;
      const triggerName = `ticket_06_reject_note_${suffix.replaceAll('-', '')}`;
      const [before] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      if (!before) throw new Error('Fixture ticket was not found');

      try {
        await database.pool.query(`
          CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF NEW.ticket_id = '${ticketId}'::uuid AND NEW.visibility = 'internal' THEN
              RAISE EXCEPTION 'ticket 06 integration rollback';
            END IF;
            RETURN NEW;
          END;
          $$
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerName}
          BEFORE INSERT ON ticket_message
          FOR EACH ROW EXECUTE FUNCTION ${functionName}()
        `);

        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
          const response = await app.request(`/api/v1/tickets/${ticketId}/internal-notes`, {
            method: 'POST',
            headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: 'This note must roll back.' }),
          });
          expect(response.status).toBe(500);
          expect(apiErrorResponseSchema.parse(await response.json()).error.code).toBe(
            'INTERNAL_SERVER_ERROR',
          );
        } finally {
          errorSpy.mockRestore();
        }
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ticket_message`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${functionName}()`);
      }

      const [after] = await database.db
        .select({
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(eq(ticket.id, ticketId))
        .limit(1);
      expect(after).toEqual(before);
      expect(
        await database.db
          .select({ id: ticketMessage.id })
          .from(ticketMessage)
          .where(eq(ticketMessage.ticketId, ticketId)),
      ).toEqual([]);
      expect(
        await database.db
          .select({ id: ticketEvent.id })
          .from(ticketEvent)
          .where(and(eq(ticketEvent.ticketId, ticketId), eq(ticketEvent.type, 'status_changed'))),
      ).toEqual([]);
    });

    it('lets assigned staff start work and records the visible state event without a message', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'open');
      const response = await app.request(`/api/v1/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'in_progress' }),
      });

      expect(response.status).toBe(200);
      const change = ticketStateChangeSuccessResponseSchema.parse(await response.json()).data;
      expect(change).toMatchObject({
        id: ticketId,
        previousStatus: 'open',
        status: 'in_progress',
      });

      const detailResponse = await app.request(`/api/v1/tickets/${ticketId}`, {
        headers: userHeaders(customerId),
      });
      const detail = ticketDetailSuccessResponseSchema.parse(await detailResponse.json()).data;
      expect(detail.ticket.status).toBe('in_progress');
      expect(detail.ticket.updatedAt).toBe(change.updatedAt);
      expect(detail.events).toContainEqual(
        expect.objectContaining({
          type: 'status_changed',
          previousValue: 'open',
          newValue: 'in_progress',
        }),
      );
      const staffDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(agentId) })
        ).json(),
      ).data;
      expect(staffDetail.ticket.updatedAt).toBe(change.updatedAt);

      const messagesResponse = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
        headers: userHeaders(customerId),
      });
      expect(
        ticketMessagesSuccessResponseSchema.parse(await messagesResponse.json()).data.messages,
      ).toEqual([]);
    });

    it.each([
      { startingStatus: 'waiting_customer' as const, actorId: agentId, assigneeId: agentId },
      { startingStatus: 'resolved' as const, actorId: adminId, assigneeId: null },
    ])(
      'allows support to resume a $startingStatus ticket without adding a message',
      async ({ startingStatus, actorId, assigneeId }) => {
        const ticketId = await createFixtureTicket(customerId, assigneeId, startingStatus);
        const response = await app.request(`/api/v1/tickets/${ticketId}/status`, {
          method: 'PATCH',
          headers: { ...userHeaders(actorId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'in_progress' }),
        });
        expect(response.status).toBe(200);
        const change = ticketStateChangeSuccessResponseSchema.parse(await response.json()).data;
        expect(change).toMatchObject({
          previousStatus: startingStatus,
          status: 'in_progress',
        });

        const detail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
          ).json(),
        ).data;
        expect(detail.ticket.status).toBe('in_progress');
        expect(detail.events).toContainEqual(
          expect.objectContaining({
            type: 'status_changed',
            previousValue: startingStatus,
            newValue: 'in_progress',
          }),
        );
        expect(
          ticketMessagesSuccessResponseSchema.parse(
            await (
              await app.request(`/api/v1/tickets/${ticketId}/messages`, {
                headers: userHeaders(customerId),
              })
            ).json(),
          ).data.messages,
        ).toEqual([]);
      },
    );

    it('rechecks the current Agent assignment for direct status changes', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'open');
      await database.db
        .update(ticket)
        .set({ assigneeId: otherAgentId })
        .where(eq(ticket.id, ticketId));

      const formerAgent = await app.request(`/api/v1/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'in_progress' }),
      });
      expect(formerAgent.status).toBe(404);
      expect(apiErrorResponseSchema.parse(await formerAgent.json()).error.code).toBe('NOT_FOUND');

      const detail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
        ).json(),
      ).data;
      expect(detail.ticket.status).toBe('open');
      expect(detail.events.filter((event) => event.type === 'status_changed')).toEqual([]);
    });

    it('rejects invalid, repeated, closed, unauthorized, and read-only direct status changes', async () => {
      const openTicketId = await createFixtureTicket(customerId, agentId, 'open');
      const inProgressTicketId = await createFixtureTicket(customerId, agentId, 'in_progress');
      const closedTicketId = await createFixtureTicket(customerId, agentId, 'closed');
      const postStatus = (ticketId: string, actorId: string, status: string, targetApp = app) =>
        targetApp.request(`/api/v1/tickets/${ticketId}/status`, {
          method: 'PATCH',
          headers: { ...userHeaders(actorId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });

      const repeated = await postStatus(inProgressTicketId, agentId, 'in_progress');
      expect(repeated.status).toBe(409);
      const illegalTarget = await postStatus(openTicketId, agentId, 'waiting_customer');
      expect(illegalTarget.status).toBe(400);
      expect(apiErrorResponseSchema.parse(await illegalTarget.json()).error.code).toBe(
        'VALIDATION_ERROR',
      );
      const closed = await postStatus(closedTicketId, agentId, 'in_progress');
      expect(closed.status).toBe(409);
      const customer = await postStatus(openTicketId, customerId, 'in_progress');
      expect(customer.status).toBe(403);
      const otherCustomer = await postStatus(openTicketId, otherCustomerId, 'in_progress');
      expect(otherCustomer.status).toBe(404);
      const otherAgent = await postStatus(openTicketId, otherAgentId, 'in_progress');
      expect(otherAgent.status).toBe(404);
      const disabledAgent = await postStatus(openTicketId, disabledAgentId, 'in_progress');
      expect(disabledAgent.status).toBe(401);
      const readOnly = await postStatus(openTicketId, adminId, 'in_progress', readOnlyApp);
      expect(readOnly.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readOnly.json()).error.code).toBe('READ_ONLY_MODE');

      const currentState = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${openTicketId}`, { headers: userHeaders(customerId) })
        ).json(),
      ).data;
      expect(currentState.ticket.status).toBe('open');
      expect(currentState.events.filter((event) => event.type === 'status_changed')).toEqual([]);
    });

    it('rolls back reply-and-status, direct status, and Customer closure when the state event cannot persist', async () => {
      const replyTicketId = await createFixtureTicket(customerId, agentId, 'open');
      const statusTicketId = await createFixtureTicket(customerId, agentId, 'open');
      const closeTicketId = await createFixtureTicket(customerId, agentId, 'resolved');
      const guardedTicketIds = [replyTicketId, statusTicketId, closeTicketId];
      const values = guardedTicketIds.map((id) => `'${id}'::uuid`).join(', ');
      const functionName = `ticket_07_reject_state_event_${suffix.replaceAll('-', '')}`;
      const triggerName = `ticket_07_reject_state_event_${suffix.replaceAll('-', '')}`;
      const before = await database.db
        .select({
          id: ticket.id,
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(inArray(ticket.id, guardedTicketIds));

      try {
        await database.pool.query(`
          CREATE FUNCTION ${functionName}() RETURNS trigger LANGUAGE plpgsql AS $$
          BEGIN
            IF NEW.type = 'status_changed' AND NEW.ticket_id IN (${values}) THEN
              RAISE EXCEPTION 'ticket 07 integration state event rollback';
            END IF;
            RETURN NEW;
          END;
          $$
        `);
        await database.pool.query(`
          CREATE TRIGGER ${triggerName}
          BEFORE INSERT ON ticket_event
          FOR EACH ROW EXECUTE FUNCTION ${functionName}()
        `);

        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        try {
          const replyAndResolve = await app.request(`/api/v1/tickets/${replyTicketId}/messages`, {
            method: 'POST',
            headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
            body: JSON.stringify({
              body: 'This resolve reply must roll back.',
              intent: 'resolved',
            }),
          });
          expect(replyAndResolve.status).toBe(500);

          const status = await app.request(`/api/v1/tickets/${statusTicketId}/status`, {
            method: 'PATCH',
            headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'in_progress' }),
          });
          expect(status.status).toBe(500);

          const close = await app.request(`/api/v1/tickets/${closeTicketId}/close`, {
            method: 'POST',
            headers: userHeaders(customerId),
          });
          expect(close.status).toBe(500);
        } finally {
          errorSpy.mockRestore();
        }
      } finally {
        await database.pool.query(`DROP TRIGGER IF EXISTS ${triggerName} ON ticket_event`);
        await database.pool.query(`DROP FUNCTION IF EXISTS ${functionName}()`);
      }

      const after = await database.db
        .select({
          id: ticket.id,
          status: ticket.status,
          customerUpdatedAt: ticket.customerUpdatedAt,
          supportUpdatedAt: ticket.supportUpdatedAt,
        })
        .from(ticket)
        .where(inArray(ticket.id, guardedTicketIds));
      expect(after).toEqual(before);

      for (const ticketId of guardedTicketIds) {
        const detail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
          ).json(),
        ).data;
        expect(detail.events.filter((event) => event.type === 'status_changed')).toEqual([]);
        const messages = ticketMessagesSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}/messages`, {
              headers: userHeaders(customerId),
            })
          ).json(),
        ).data.messages;
        expect(messages).toEqual([]);
      }
    });

    it.each([
      {
        startingStatus: 'open' as const,
        intent: 'waiting_customer' as const,
        expectedStatus: 'waiting_customer' as const,
        actorId: agentId,
        assigneeId: agentId,
      },
      {
        startingStatus: 'open' as const,
        intent: 'resolved' as const,
        expectedStatus: 'resolved' as const,
        actorId: adminId,
        assigneeId: null,
      },
      {
        startingStatus: 'in_progress' as const,
        intent: 'waiting_customer' as const,
        expectedStatus: 'waiting_customer' as const,
        actorId: agentId,
        assigneeId: agentId,
      },
      {
        startingStatus: 'in_progress' as const,
        intent: 'resolved' as const,
        expectedStatus: 'resolved' as const,
        actorId: adminId,
        assigneeId: null,
      },
      {
        startingStatus: 'waiting_customer' as const,
        intent: 'resolved' as const,
        expectedStatus: 'resolved' as const,
        actorId: agentId,
        assigneeId: agentId,
      },
    ])(
      'commits a new Public Reply with $startingStatus → $expectedStatus atomically',
      async ({ startingStatus, intent, expectedStatus, actorId, assigneeId }) => {
        const ticketId = await createFixtureTicket(customerId, assigneeId, startingStatus);
        const response = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
          method: 'POST',
          headers: { ...userHeaders(actorId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: 'Here is the latest customer-facing update.', intent }),
        });
        expect(response.status).toBe(201);
        const reply = ticketPublicReplySuccessResponseSchema.parse(await response.json()).data;
        expect(reply.status).toBe(expectedStatus);

        const detailResponse = await app.request(`/api/v1/tickets/${ticketId}`, {
          headers: userHeaders(customerId),
        });
        const detail = ticketDetailSuccessResponseSchema.parse(await detailResponse.json()).data;
        expect(detail.ticket.status).toBe(expectedStatus);
        expect(detail.ticket.updatedAt).toBe(reply.updatedAt);
        expect(detail.events).toContainEqual(
          expect.objectContaining({
            type: 'status_changed',
            previousValue: startingStatus,
            newValue: expectedStatus,
          }),
        );
        const staffDetail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(actorId) })
          ).json(),
        ).data;
        expect(staffDetail.ticket.updatedAt).toBe(reply.updatedAt);
        const messages = ticketMessagesSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}/messages`, {
              headers: userHeaders(customerId),
            })
          ).json(),
        ).data.messages;
        expect(messages).toHaveLength(1);
        expect(messages[0]?.body).toBe('Here is the latest customer-facing update.');
      },
    );

    it.each([
      { startingStatus: 'waiting_customer' as const, intent: 'waiting_customer' as const },
      { startingStatus: 'resolved' as const, intent: 'waiting_customer' as const },
      { startingStatus: 'resolved' as const, intent: 'resolved' as const },
      { startingStatus: 'closed' as const, intent: 'resolved' as const },
    ])(
      'rejects Staff reply-and-$intent from $startingStatus without a partial write',
      async ({ startingStatus, intent }) => {
        const ticketId = await createFixtureTicket(customerId, agentId, startingStatus);
        const response = await app.request(`/api/v1/tickets/${ticketId}/messages`, {
          method: 'POST',
          headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: 'This unsupported transition must not save.', intent }),
        });
        expect(response.status).toBe(409);
        expect(apiErrorResponseSchema.parse(await response.json()).error.code).toBe('CONFLICT');

        const detail = ticketDetailSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
          ).json(),
        ).data;
        expect(detail.ticket.status).toBe(startingStatus);
        const messages = ticketMessagesSuccessResponseSchema.parse(
          await (
            await app.request(`/api/v1/tickets/${ticketId}/messages`, {
              headers: userHeaders(customerId),
            })
          ).json(),
        ).data.messages;
        expect(messages).toEqual([]);
      },
    );

    it('does not accept Customer-supplied Staff reply intents and enforces the complete closure boundary', async () => {
      const openTicketId = await createFixtureTicket(customerId, agentId, 'open');
      const customerIntent = await app.request(`/api/v1/tickets/${openTicketId}/messages`, {
        method: 'POST',
        headers: { ...userHeaders(customerId), 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: 'Customers cannot transition directly.', intent: 'resolved' }),
      });
      expect(customerIntent.status).toBe(403);

      const resolvedTicketId = await createFixtureTicket(customerId, agentId, 'resolved');
      const adminClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(adminId),
      });
      expect(adminClose.status).toBe(403);
      const agentClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(agentId),
      });
      expect(agentClose.status).toBe(403);

      const otherCustomerClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(otherCustomerId),
      });
      expect(otherCustomerClose.status).toBe(404);

      const ownerClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(customerId),
      });
      expect(ownerClose.status).toBe(200);
      const closedChange = ticketStateChangeSuccessResponseSchema.parse(
        await ownerClose.json(),
      ).data;
      expect(closedChange).toMatchObject({
        previousStatus: 'resolved',
        status: 'closed',
      });
      const closedDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${resolvedTicketId}`, {
            headers: userHeaders(customerId),
          })
        ).json(),
      ).data;
      expect(closedDetail.ticket.status).toBe('closed');
      expect(closedDetail.ticket.updatedAt).toBe(closedChange.updatedAt);
      const closedStaffDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${resolvedTicketId}`, {
            headers: userHeaders(adminId),
          })
        ).json(),
      ).data;
      expect(closedStaffDetail.ticket.updatedAt).toBe(closedChange.updatedAt);
      expect(closedDetail.events).toContainEqual(
        expect.objectContaining({
          type: 'status_changed',
          previousValue: 'resolved',
          newValue: 'closed',
        }),
      );
      const repeatClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(customerId),
      });
      expect(repeatClose.status).toBe(409);

      const wrongStateClose = await app.request(`/api/v1/tickets/${openTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(customerId),
      });
      expect(wrongStateClose.status).toBe(409);

      const disabledClose = await app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
        method: 'POST',
        headers: userHeaders(disabledCustomerId),
      });
      expect(disabledClose.status).toBe(401);

      const readonlyCloseTicketId = await createFixtureTicket(customerId, agentId, 'resolved');
      const readonlyClose = await readOnlyApp.request(
        `/api/v1/tickets/${readonlyCloseTicketId}/close`,
        {
          method: 'POST',
          headers: userHeaders(customerId),
        },
      );
      expect(readonlyClose.status).toBe(403);
      expect(apiErrorResponseSchema.parse(await readonlyClose.json()).error.code).toBe(
        'READ_ONLY_MODE',
      );
    });

    it('serializes concurrent reply-and-resolve requests and preserves only one message and transition', async () => {
      const ticketId = await createFixtureTicket(customerId, agentId, 'open');
      const postResolve = () =>
        app.request(`/api/v1/tickets/${ticketId}/messages`, {
          method: 'POST',
          headers: { ...userHeaders(agentId), 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: 'Resolving this request.', intent: 'resolved' }),
        });
      const responses = await Promise.all([postResolve(), postResolve()]);
      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);

      const detail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${ticketId}`, { headers: userHeaders(customerId) })
        ).json(),
      ).data;
      expect(detail.ticket.status).toBe('resolved');
      expect(
        detail.events.filter(
          (event) => event.type === 'status_changed' && event.newValue === 'resolved',
        ),
      ).toHaveLength(1);
      const messages = ticketMessagesSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${ticketId}/messages`, {
            headers: userHeaders(customerId),
          })
        ).json(),
      ).data.messages;
      expect(messages).toHaveLength(1);

      const resolvedTicketId = await createFixtureTicket(customerId, agentId, 'resolved');
      const close = () =>
        app.request(`/api/v1/tickets/${resolvedTicketId}/close`, {
          method: 'POST',
          headers: userHeaders(customerId),
        });
      const closeResponses = await Promise.all([close(), close()]);
      expect(closeResponses.map((response) => response.status).sort()).toEqual([200, 409]);
      const closedDetail = ticketDetailSuccessResponseSchema.parse(
        await (
          await app.request(`/api/v1/tickets/${resolvedTicketId}`, {
            headers: userHeaders(customerId),
          })
        ).json(),
      ).data;
      expect(closedDetail.ticket.status).toBe('closed');
      expect(
        closedDetail.events.filter(
          (event) => event.type === 'status_changed' && event.newValue === 'closed',
        ),
      ).toHaveLength(1);
    });
  });
}
