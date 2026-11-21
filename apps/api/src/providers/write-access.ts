import type { CurrentUser } from '@repo/contracts';
import { type DatabaseClient, user } from '@repo/db';
import { and, eq } from 'drizzle-orm';

export type ProviderWriteTransaction = Parameters<
  Parameters<DatabaseClient['db']['transaction']>[0]
>[0];

export type ProviderWriteAccessResult =
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | null;

/**
 * Re-reads the authenticated identity inside the write transaction and applies
 * the read-only business mode. Provider writes never trust session claims for
 * account status.
 */
export async function checkProviderWriteAccess(
  transaction: ProviderWriteTransaction,
  currentUser: CurrentUser,
  businessWritesAllowed: boolean,
): Promise<ProviderWriteAccessResult> {
  const [activeUser] = await transaction
    .select({ id: user.id })
    .from(user)
    .where(
      and(eq(user.id, currentUser.id), eq(user.role, currentUser.role), eq(user.status, 'active')),
    )
    .for('share')
    .limit(1);
  if (!activeUser) return { status: 'inactive_user' };
  if (!businessWritesAllowed) return { status: 'read_only' };
  return null;
}
