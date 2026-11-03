import { describe, expect, it } from 'vitest';
import {
  type ApiHealthResponse,
  type ApiSuccessResponse,
  apiErrorResponseSchema,
  apiHealthQuerySchema,
  apiHealthResponseSchema,
  apiHealthSuccessResponseSchema,
  currentUserSchema,
  currentUserSuccessResponseSchema,
} from './index.js';

describe('API contracts', () => {
  it('validates the API health query', () => {
    expect(apiHealthQuerySchema.parse({ verbose: 'false' })).toEqual({ verbose: 'false' });
    expect(apiHealthQuerySchema.safeParse({ verbose: 'sometimes' }).success).toBe(false);
  });

  it('validates endpoint data and the shared success envelope', () => {
    const value: ApiHealthResponse = { status: 'ok', apiVersion: 'v1' };
    const response: ApiSuccessResponse<ApiHealthResponse> = {
      success: true,
      data: value,
      meta: { requestId: 'request-123' },
    };

    expect(apiHealthResponseSchema.parse(value)).toEqual(value);
    expect(apiHealthSuccessResponseSchema.parse(response)).toEqual(response);
    expect(apiHealthSuccessResponseSchema.safeParse({ success: false, data: value }).success).toBe(
      false,
    );
  });

  it('validates shared error responses and structured validation issues', () => {
    const response = {
      success: false as const,
      error: {
        code: 'VALIDATION_ERROR' as const,
        message: 'Invalid request parameters',
        issues: [
          {
            source: 'json' as const,
            path: ['items', 0, 'name'],
            code: 'invalid_type' as const,
            message: 'Invalid value type',
          },
        ],
      },
      meta: { requestId: 'request-123' },
    };

    expect(apiErrorResponseSchema.parse(response)).toEqual(response);
    expect(
      apiErrorResponseSchema.safeParse({ ...response, error: { code: 'UNKNOWN' } }).success,
    ).toBe(false);
  });

  it('validates the server-controlled current-user role and status contract', () => {
    const currentUser = {
      id: 'user-123',
      name: 'Lin Zhixia',
      email: 'lin@example.test',
      role: 'customer',
      status: 'active',
    } as const;

    expect(currentUserSchema.parse(currentUser)).toEqual(currentUser);
    expect(
      currentUserSuccessResponseSchema.parse({
        success: true,
        data: currentUser,
        meta: { requestId: 'request-123' },
      }),
    ).toMatchObject({ data: currentUser });
    expect(currentUserSchema.safeParse({ ...currentUser, role: 'owner' }).success).toBe(false);
    expect(currentUserSchema.safeParse({ ...currentUser, status: 'suspended' }).success).toBe(
      false,
    );
  });
});
