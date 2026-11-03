import { describe, expect, it } from 'vitest';
import {
  apiErrorResponseSchema,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateRequestSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
} from './schemas.js';

describe('ticket assignment contracts', () => {
  it('exposes only the minimal eligible Agent identity', () => {
    const response = {
      success: true,
      data: {
        agents: [{ id: 'demo-agent-chen', name: '陈牧' }],
      },
      meta: { requestId: 'request-assignees' },
    };

    expect(ticketAssignableAgentsSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketAssignableAgentsSuccessResponseSchema.safeParse({
        ...response,
        data: {
          agents: [
            {
              id: 'demo-agent-chen',
              name: '陈牧',
              email: 'chen.mu@supportdesk.example',
              role: 'agent',
            },
          ],
        },
      }).success,
    ).toBe(false);
  });

  it('accepts only an active Agent id or null for unassignment', () => {
    expect(ticketAssigneeUpdateRequestSchema.parse({ assigneeId: 'demo-agent-chen' })).toEqual({
      assigneeId: 'demo-agent-chen',
    });
    expect(ticketAssigneeUpdateRequestSchema.parse({ assigneeId: null })).toEqual({
      assigneeId: null,
    });
    expect(ticketAssigneeUpdateRequestSchema.safeParse({ assigneeId: 42 }).success).toBe(false);
    expect(
      ticketAssigneeUpdateRequestSchema.safeParse({
        assigneeId: 'demo-agent-chen',
        role: 'admin',
      }).success,
    ).toBe(false);
  });

  it('returns a UTC assignment result and a stable ineligible-target error', () => {
    const response = {
      success: true,
      data: {
        ticketId: '4515d64b-79bb-423d-a4d9-b97050342a47',
        assigneeId: null,
        assigneeName: null,
        updatedAt: '2026-11-03T12:34:56.000Z',
      },
      meta: { requestId: 'request-unassign' },
    };

    expect(ticketAssigneeUpdateSuccessResponseSchema.parse(response)).toEqual(response);
    expect(
      ticketAssigneeUpdateSuccessResponseSchema.safeParse({
        ...response,
        data: { ...response.data, roundRobinPointer: 'demo-agent-chen' },
      }).success,
    ).toBe(false);
    expect(
      apiErrorResponseSchema.parse({
        success: false,
        error: { code: 'INVALID_ASSIGNEE', message: 'Only Active Agents may be assigned' },
        meta: { requestId: 'request-invalid-assignee' },
      }).error.code,
    ).toBe('INVALID_ASSIGNEE');
  });
});
