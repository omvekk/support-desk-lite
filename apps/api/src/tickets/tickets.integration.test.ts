import {
  apiErrorResponseSchema,
  type CurrentUser,
  currentUserSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketMessagesSuccessResponseSchema,
} from '@repo/contracts';
import { createDbClient, ticketAnalysis, ticketMessage, user, userAccountStatus } from '@repo/db';
import { and, eq } from 'drizzle-orm';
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
  describe.skip('ticket creation and assignment integration', () => {});
} else {
  describe('ticket creation and assignment integration', () => {
    const primaryDb = createDbClient(testDatabaseUrl);
    const secondaryDb = createDbClient(testDatabaseUrl);
    const suffix = crypto.randomUUID();
    const customerId = `ticket-03-customer-${suffix}`;
    const otherCustomerId = `ticket-03-other-customer-${suffix}`;
    const disabledCustomerId = `ticket-03-disabled-customer-${suffix}`;
    const rollbackCustomerId = `ticket-03-rollback-customer-${suffix}`;
    const adminId = `ticket-03-admin-${suffix}`;
    const agentAId = `ticket-03-agent-a-${suffix}`;
    const agentBId = `ticket-03-agent-b-${suffix}`;
    const fixtures: CurrentUser[] = [
      {
        id: customerId,
        name: 'Ticket 03 Customer',
        email: `ticket-03-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: otherCustomerId,
        name: 'Ticket 03 Other Customer',
        email: `ticket-03-other-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: disabledCustomerId,
        name: 'Ticket 03 Disabled Customer',
        email: `ticket-03-disabled-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'disabled',
      },
      {
        id: rollbackCustomerId,
        name: 'Ticket 03 Rollback Customer',
        email: `ticket-03-rollback-customer-${suffix}@example.test`,
        role: 'customer',
        status: 'active',
      },
      {
        id: adminId,
        name: 'Ticket 03 Admin',
        email: `ticket-03-admin-${suffix}@example.test`,
        role: 'admin',
        status: 'active',
      },
      {
        id: agentAId,
        name: 'Ticket 03 Agent A',
        email: `ticket-03-agent-a-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
      {
        id: agentBId,
        name: 'Ticket 03 Agent B',
        email: `ticket-03-agent-b-${suffix}@example.test`,
        role: 'agent',
        status: 'active',
      },
    ];
    let activeAgentsBeforeTest: Array<{ id: string; status: 'active' | 'disabled' }> = [];
    let roundRobinBeforeTest: string | null | undefined;
    const createdTicketIds: string[] = [];
    let assignedTicketId: string | undefined;

    const currentUserResolver = async (request: Request): Promise<CurrentUser | null> => {
      const id = request.headers.get('x-ticket-03-user');
      if (!id) return null;
      const [record] = await primaryDb.db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          status: userAccountStatus,
        })
        .from(user)
        .where(and(eq(user.id, id), eq(userAccountStatus, 'active')))
        .limit(1);
      return record ? currentUserSchema.parse(record) : null;
    };

    const primaryApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: primaryDb.db },
    );
    const secondaryApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: secondaryDb.db },
    );
    const readOnlyApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: primaryDb.db, businessWritesAllowed: false },
    );
    let submissionSnapshot:
      | { ticketExists: boolean; analysisStatus: string | undefined }
      | undefined;
    const analysisQueue = {
      add: vi.fn(
        async (
          _name: 'analyze-ticket',
          data: { ticketId: string; submissionId: string },
          _options?: { jobId: string },
        ) => {
          const result = await primaryDb.pool.query<{
            ticket_exists: boolean;
            status: string | undefined;
          }>(
            `SELECT EXISTS (SELECT 1 FROM ticket WHERE id = $1) AS ticket_exists,
                  (SELECT status FROM ticket_analysis WHERE id = $2) AS status`,
            [data.ticketId, data.submissionId],
          );
          submissionSnapshot = {
            ticketExists: result.rows[0]?.ticket_exists ?? false,
            analysisStatus: result.rows[0]?.status,
          };
          return { id: data.submissionId };
        },
      ),
    };
    const submissionApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: primaryDb.db, analysisQueue },
    );
    const enqueueFailureApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      {
        database: primaryDb.db,
        analysisQueue: {
          add: vi.fn(async () => {
            throw new Error('redis unreachable');
          }),
        },
      },
    );
    const readOnlyQueue = { add: vi.fn(async () => ({ id: 'must-not-enqueue' })) };
    const readOnlySubmissionApp = createApp(
      webOrigin,
      async () => new Response(null, { status: 404 }),
      currentUserResolver,
      { database: primaryDb.db, businessWritesAllowed: false, analysisQueue: readOnlyQueue },
    );

    beforeAll(async () => {
      activeAgentsBeforeTest = await primaryDb.db
        .select({ id: user.id, status: userAccountStatus })
        .from(user)
        .where(eq(user.role, 'agent'));
      await primaryDb.db.update(user).set({ banned: true }).where(eq(user.role, 'agent'));
      await primaryDb.db.insert(user).values(
        fixtures.map((fixture) => ({
          ...userDatabaseFixture(fixture),
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      );
      const pointer = await primaryDb.pool.query<{ last_agent_id: string | null }>(
        'SELECT last_agent_id FROM round_robin_state WHERE id = 1',
      );
      roundRobinBeforeTest = pointer.rows[0]?.last_agent_id;
      await primaryDb.pool.query(
        'INSERT INTO round_robin_state (id, last_agent_id) VALUES (1, NULL) ON CONFLICT (id) DO UPDATE SET last_agent_id = NULL',
      );
    });

    afterAll(async () => {
      await primaryDb.pool.query('DROP TRIGGER IF EXISTS ticket_03_reject_event ON ticket_event');
      await primaryDb.pool.query('DROP FUNCTION IF EXISTS reject_ticket_03_event()');
      await primaryDb.pool.query('DELETE FROM ticket WHERE customer_id = $1', [customerId]);
      await primaryDb.pool.query('DELETE FROM "user" WHERE id = ANY($1::text[])', [
        fixtures.map((fixture) => fixture.id),
      ]);
      for (const agent of activeAgentsBeforeTest) {
        await primaryDb.db
          .update(user)
          .set({ banned: agent.status === 'disabled' })
          .where(eq(user.id, agent.id));
      }
      if (roundRobinBeforeTest === undefined) {
        await primaryDb.pool.query('DELETE FROM round_robin_state WHERE id = 1');
      } else {
        await primaryDb.pool.query('UPDATE round_robin_state SET last_agent_id = $1 WHERE id = 1', [
          roundRobinBeforeTest,
        ]);
      }
      await Promise.all([primaryDb.pool.end(), secondaryDb.pool.end()]);
    });

    it('assigns concurrent new tickets in fixed order across independent API connections', async () => {
      const submissions = Array.from({ length: 4 }, (_, index) => {
        const app = index % 2 === 0 ? primaryApp : secondaryApp;
        return app.request('/api/v1/tickets', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-ticket-03-user': customerId,
          },
          body: JSON.stringify({
            subject: `Independent connection request ${index + 1}`,
            description: `The report export failed during concurrent request ${index + 1}.`,
          }),
        });
      });

      const responses = await Promise.all(submissions);
      const created = await Promise.all(
        responses.map(async (response) => {
          expect(response.status).toBe(201);
          const body = ticketCreateSuccessResponseSchema.parse(await response.json());
          createdTicketIds.push(body.data.id);
          return body.data;
        }),
      );
      const details = await Promise.all(
        created.map(async (ticket) => {
          const response = await primaryApp.request(`/api/v1/tickets/${ticket.id}`, {
            headers: { 'x-ticket-03-user': adminId },
          });
          expect(response.status).toBe(200);
          return ticketDetailSuccessResponseSchema.parse(await response.json()).data;
        }),
      );

      expect(details.map((detail) => detail.viewerRole)).toEqual([
        'admin',
        'admin',
        'admin',
        'admin',
      ]);
      const orderedDetails = [...details].sort(
        (left, right) => Number(left.ticket.number.slice(3)) - Number(right.ticket.number.slice(3)),
      );
      const assignmentsInTicketOrder = orderedDetails.map((detail) =>
        detail.viewerRole === 'admin' ? detail.ticket.assigneeId : null,
      );
      expect(assignmentsInTicketOrder).toEqual([agentAId, agentBId, agentAId, agentBId]);
      const firstAssigned = [...details]
        .sort(
          (left, right) =>
            Number(left.ticket.number.slice(3)) - Number(right.ticket.number.slice(3)),
        )
        .at(0);
      if (firstAssigned?.viewerRole !== 'admin') {
        throw new Error('The first assigned ticket was not available to Admin');
      }
      assignedTicketId = firstAssigned.ticket.id;
    });

    it('keeps ticket access and detail fields inside each role’s authorized scope', async () => {
      if (!assignedTicketId) throw new Error('Concurrent creation test did not create a ticket');
      await primaryDb.db.insert(ticketMessage).values({
        ticketId: assignedTicketId,
        authorId: agentAId,
        visibility: 'internal',
        body: 'Internal note must stay out of Customer detail.',
      });

      const customerDetailResponse = await primaryApp.request(
        `/api/v1/tickets/${assignedTicketId}`,
        { headers: { 'x-ticket-03-user': customerId } },
      );
      const customerDetail = ticketDetailSuccessResponseSchema.parse(
        await customerDetailResponse.json(),
      ).data;
      expect(customerDetailResponse.status).toBe(200);
      expect(customerDetail.viewerRole).toBe('customer');
      if (customerDetail.viewerRole !== 'customer') {
        throw new Error('Customer detail returned a staff DTO');
      }
      expect(customerDetail.ticket.assigneeName).toBe('Ticket 03 Agent A');
      expect(customerDetail.ticket).not.toHaveProperty('assigneeId');
      expect(customerDetail.ticket).not.toHaveProperty('customerId');
      expect(customerDetail.ticket).not.toHaveProperty('priority');
      expect(customerDetail.ticket).not.toHaveProperty('categoryManuallyConfirmed');
      expect(customerDetail).not.toHaveProperty('analysis');
      expect(customerDetail.events.map((event) => event.type)).toEqual(['created']);
      expect(JSON.stringify(customerDetail)).not.toContain(agentAId);

      const customerMessagesResponse = await primaryApp.request(
        `/api/v1/tickets/${assignedTicketId}/messages?limit=10`,
        { headers: { 'x-ticket-03-user': customerId } },
      );
      const customerMessages = ticketMessagesSuccessResponseSchema.parse(
        await customerMessagesResponse.json(),
      ).data;
      expect(customerMessagesResponse.status).toBe(200);
      expect(customerMessages.messages).toHaveLength(1);
      expect(customerMessages.messages[0]).not.toHaveProperty('visibility');
      expect(customerMessages.messages[0]?.body).not.toContain('Internal note');

      const staffDetailResponse = await primaryApp.request(`/api/v1/tickets/${assignedTicketId}`, {
        headers: { 'x-ticket-03-user': agentAId },
      });
      const staffDetail = ticketDetailSuccessResponseSchema.parse(
        await staffDetailResponse.json(),
      ).data;
      expect(staffDetailResponse.status).toBe(200);
      expect(staffDetail.viewerRole).toBe('agent');
      if (staffDetail.viewerRole !== 'agent') {
        throw new Error('Agent detail returned a Customer DTO');
      }
      const staffMessagesResponse = await primaryApp.request(
        `/api/v1/tickets/${assignedTicketId}/messages?limit=10`,
        { headers: { 'x-ticket-03-user': agentAId } },
      );
      const staffMessages = ticketMessagesSuccessResponseSchema.parse(
        await staffMessagesResponse.json(),
      ).data;
      expect(staffMessagesResponse.status).toBe(200);
      expect(
        staffMessages.messages.map((message) =>
          'visibility' in message ? message.visibility : null,
        ),
      ).toEqual(['public', 'internal']);
      expect(staffDetail.events.map((event) => event.type)).toEqual(['created', 'assigned']);
      expect(staffDetail.analysis?.status).toBe('failed');
      expect(staffDetail.analysis?.basic.status).toBe('failed');
      if (staffDetail.analysis?.basic.status === 'failed') {
        expect(staffDetail.analysis.basic.failureReason).toBe('provider_unavailable');
      }

      const otherCustomerResponse = await primaryApp.request(
        `/api/v1/tickets/${assignedTicketId}`,
        { headers: { 'x-ticket-03-user': otherCustomerId } },
      );
      const otherAgentResponse = await primaryApp.request(`/api/v1/tickets/${assignedTicketId}`, {
        headers: { 'x-ticket-03-user': agentBId },
      });
      expect(otherCustomerResponse.status).toBe(404);
      expect(otherAgentResponse.status).toBe(404);
    });

    it('rejects unauthenticated, disabled, and non-Customer writes before any mutation', async () => {
      const payload = {
        subject: 'Request outside the Customer role',
        description: 'The form should reject writes from non-Customer accounts.',
      };
      const unauthenticated = await primaryApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const disabled = await primaryApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ticket-03-user': disabledCustomerId,
        },
        body: JSON.stringify(payload),
      });
      const agentWrite = await primaryApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': agentAId },
        body: JSON.stringify(payload),
      });
      const unauthenticatedBody = apiErrorResponseSchema.parse(await unauthenticated.json());
      const disabledBody = apiErrorResponseSchema.parse(await disabled.json());
      const agentBody = apiErrorResponseSchema.parse(await agentWrite.json());

      expect(unauthenticated.status).toBe(401);
      expect(unauthenticatedBody.error.code).toBe('UNAUTHORIZED');
      expect(disabled.status).toBe(401);
      expect(disabledBody.error.code).toBe('UNAUTHORIZED');
      expect(agentWrite.status).toBe(403);
      expect(agentBody.error.code).toBe('FORBIDDEN');
    });

    it('rejects business writes in read-only mode without creating a ticket', async () => {
      const before = await primaryDb.pool.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM ticket WHERE customer_id = $1',
        [customerId],
      );
      const response = await readOnlyApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ticket-03-user': customerId,
        },
        body: JSON.stringify({
          subject: 'Read-only mode prevents creation',
          description: 'No ticket should be created by a public read-only deployment.',
        }),
      });
      const error = apiErrorResponseSchema.parse(await response.json());
      const after = await primaryDb.pool.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM ticket WHERE customer_id = $1',
        [customerId],
      );

      expect(response.status).toBe(403);
      expect(error.error.code).toBe('READ_ONLY_MODE');
      expect(after.rows[0]?.count).toBe(before.rows[0]?.count);
    });

    it('commits the ticket and pending analysis before enqueueing only their identifiers', async () => {
      const response = await submissionApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': customerId },
        body: JSON.stringify({
          subject: 'Analyze a committed request',
          description: 'The export fails whenever I filter by date.',
        }),
      });
      expect(response.status).toBe(201);
      const created = ticketCreateSuccessResponseSchema.parse(await response.json()).data;
      createdTicketIds.push(created.id);
      expect(analysisQueue.add).toHaveBeenCalledTimes(1);
      const [name, payload, options] = analysisQueue.add.mock.calls[0] ?? [];
      expect(name).toBe('analyze-ticket');
      expect(payload).toEqual({ ticketId: created.id, submissionId: expect.any(String) });
      expect(Object.keys(payload ?? {}).sort()).toEqual(['submissionId', 'ticketId']);
      expect(options).toEqual({ jobId: payload?.submissionId });
      expect(submissionSnapshot).toEqual({ ticketExists: true, analysisStatus: 'pending' });
      const [analysis] = await primaryDb.db
        .select({ id: ticketAnalysis.id, status: ticketAnalysis.status })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.id, payload?.submissionId ?? ''));
      expect(analysis).toEqual({ id: payload?.submissionId, status: 'pending' });
    });

    it('keeps a created ticket and records sanitized failure when enqueueing fails', async () => {
      const response = await enqueueFailureApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': customerId },
        body: JSON.stringify({
          subject: 'Preserve the request during queue failure',
          description: 'Redis may be unavailable after the ticket commits.',
        }),
      });
      expect(response.status).toBe(201);
      const created = ticketCreateSuccessResponseSchema.parse(await response.json()).data;
      createdTicketIds.push(created.id);
      const [analysis] = await primaryDb.db
        .select({ status: ticketAnalysis.status, failureReason: ticketAnalysis.failureReason })
        .from(ticketAnalysis)
        .where(eq(ticketAnalysis.ticketId, created.id));
      expect(analysis).toEqual({ status: 'failed', failureReason: 'provider_unavailable' });
    });

    it.each([
      { status: 'processing' as const, failureReason: null },
      { status: 'completed' as const, failureReason: null },
      { status: 'failed' as const, failureReason: 'timed_out' as const },
    ])(
      'does not replace a $status analysis when enqueue failure is detected afterwards',
      async ({ status, failureReason }) => {
        const completedDuringEnqueueApp = createApp(
          webOrigin,
          async () => new Response(null, { status: 404 }),
          currentUserResolver,
          {
            database: primaryDb.db,
            analysisQueue: {
              add: vi.fn(async (_name, data) => {
                await primaryDb.db
                  .update(ticketAnalysis)
                  .set({ status, failureReason, finishedAt: new Date() })
                  .where(eq(ticketAnalysis.id, data.submissionId));
                throw new Error('redis unreachable after the stale callback');
              }),
            },
          },
        );
        const response = await completedDuringEnqueueApp.request('/api/v1/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': customerId },
          body: JSON.stringify({
            subject: 'Keep a superseded analysis when enqueueing fails',
            description: 'A stale enqueue failure must not replace newer analysis state.',
          }),
        });
        expect(response.status).toBe(201);
        const created = ticketCreateSuccessResponseSchema.parse(await response.json()).data;
        createdTicketIds.push(created.id);

        const [analysis] = await primaryDb.db
          .select({
            status: ticketAnalysis.status,
            failureReason: ticketAnalysis.failureReason,
          })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.ticketId, created.id));
        expect(analysis).toEqual({ status, failureReason });
      },
    );

    it('keeps the created ticket when failure persistence is unavailable', async () => {
      const failureTrigger = `ticket_01_${suffix.replaceAll('-', '').slice(0, 12)}_fail`;
      await primaryDb.pool.query(`
        CREATE OR REPLACE FUNCTION ${failureTrigger}() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.status = 'failed' AND EXISTS (
            SELECT 1 FROM ticket
            WHERE id = NEW.ticket_id AND customer_id = '${customerId}'
          ) THEN
            RAISE EXCEPTION 'ticket 01 failure persistence unavailable';
          END IF;
          RETURN NEW;
        END $$
      `);
      await primaryDb.pool.query(
        `CREATE TRIGGER ${failureTrigger} BEFORE UPDATE ON ticket_analysis FOR EACH ROW EXECUTE FUNCTION ${failureTrigger}()`,
      );

      try {
        const response = await enqueueFailureApp.request('/api/v1/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': customerId },
          body: JSON.stringify({
            subject: 'Preserve the request when failure persistence is unavailable',
            description: 'Redis and PostgreSQL may both be unavailable after the ticket commits.',
          }),
        });
        expect(response.status).toBe(201);
        const created = ticketCreateSuccessResponseSchema.parse(await response.json()).data;
        createdTicketIds.push(created.id);

        const [analysis] = await primaryDb.db
          .select({
            status: ticketAnalysis.status,
            failureReason: ticketAnalysis.failureReason,
          })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.ticketId, created.id));
        expect(analysis).toEqual({ status: 'pending', failureReason: null });
      } finally {
        await primaryDb.pool.query(`DROP TRIGGER IF EXISTS ${failureTrigger} ON ticket_analysis`);
        await primaryDb.pool.query(`DROP FUNCTION IF EXISTS ${failureTrigger}()`);
      }
    });

    it('blocks ticket creation before the queue in public read-only mode', async () => {
      const response = await readOnlySubmissionApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-ticket-03-user': customerId },
        body: JSON.stringify({
          subject: 'Read-only queue protection',
          description: 'Previously queued work must not be created by public mode.',
        }),
      });
      expect(response.status).toBe(403);
      expect(readOnlyQueue.add).not.toHaveBeenCalled();
    });

    it('rolls back the ticket, initial Public Reply, events, and Round Robin pointer together', async () => {
      const initialCount = await primaryDb.pool.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM ticket WHERE customer_id = $1',
        [rollbackCustomerId],
      );
      const initialPointer = await primaryDb.pool.query<{ last_agent_id: string | null }>(
        'SELECT last_agent_id FROM round_robin_state WHERE id = 1',
      );
      await primaryDb.pool.query(`
        CREATE OR REPLACE FUNCTION reject_ticket_03_event() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.actor_user_id LIKE 'ticket-03-rollback-%' THEN
            RAISE EXCEPTION 'ticket 03 rollback fixture';
          END IF;
          RETURN NEW;
        END $$
      `);
      await primaryDb.pool.query(
        'CREATE TRIGGER ticket_03_reject_event BEFORE INSERT ON ticket_event FOR EACH ROW EXECUTE FUNCTION reject_ticket_03_event()',
      );

      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      let response: Response;
      try {
        response = await primaryApp.request('/api/v1/tickets', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-ticket-03-user': rollbackCustomerId,
          },
          body: JSON.stringify({
            subject: 'Force the creation transaction to roll back',
            description: 'The Ticket Event trigger fails after the ticket and reply insert.',
          }),
        });
      } finally {
        await primaryDb.pool.query('DROP TRIGGER IF EXISTS ticket_03_reject_event ON ticket_event');
        await primaryDb.pool.query('DROP FUNCTION IF EXISTS reject_ticket_03_event()');
        errorSpy.mockRestore();
      }
      const error = apiErrorResponseSchema.parse(await response.json());

      const finalCount = await primaryDb.pool.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM ticket WHERE customer_id = $1',
        [rollbackCustomerId],
      );
      const finalPointer = await primaryDb.pool.query<{ last_agent_id: string | null }>(
        'SELECT last_agent_id FROM round_robin_state WHERE id = 1',
      );
      expect(response.status).toBe(500);
      expect(error.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(finalCount.rows[0]?.count).toBe(initialCount.rows[0]?.count);
      expect(finalPointer.rows[0]?.last_agent_id).toBe(initialPointer.rows[0]?.last_agent_id);
    });

    it('creates an unassigned ticket when every Agent is Disabled', async () => {
      await primaryDb.db.update(user).set({ banned: true }).where(eq(user.role, 'agent'));
      const response = await primaryApp.request('/api/v1/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-ticket-03-user': customerId,
        },
        body: JSON.stringify({
          subject: 'No active support agent is available',
          description: 'The ticket should persist without a current Assignee.',
        }),
      });
      expect(response.status).toBe(201);
      const created = ticketCreateSuccessResponseSchema.parse(await response.json()).data;
      createdTicketIds.push(created.id);

      const detailResponse = await primaryApp.request(`/api/v1/tickets/${created.id}`, {
        headers: { 'x-ticket-03-user': adminId },
      });
      const detail = ticketDetailSuccessResponseSchema.parse(await detailResponse.json()).data;
      expect(detail.viewerRole).toBe('admin');
      if (detail.viewerRole !== 'admin') {
        throw new Error('Admin detail returned a Customer DTO');
      }
      expect(detail.ticket.assigneeId).toBeNull();
      expect(detail.events.map((event) => event.type)).toEqual(['created']);
    });
  });
}
