import { agentAccountCreateRequestSchema } from '@repo/contracts';
import type { DatabaseClient, DatabaseTransaction } from '@repo/db';
import { user } from '@repo/db';
import { sql } from 'drizzle-orm';
import type { AuthInstance } from './index.js';

type Database = DatabaseClient['db'];

export interface FirstAdminTerminal {
  isInteractive: boolean;
  readEmail(): Promise<string>;
  readPassword(prompt: string): Promise<string>;
}

export type FirstAdminInitializationResult =
  | { status: 'initialized' }
  | {
      status: 'rejected';
      reason:
        | 'not_interactive'
        | 'demo_mode'
        | 'already_initialized'
        | 'password_mismatch'
        | 'invalid_credentials'
        | 'email_in_use'
        | 'failed';
    };

interface FirstAdminInitializationOptions {
  database: Database;
  auth: AuthInstance;
  businessWritesAllowed: boolean;
  terminal: FirstAdminTerminal;
  write(message: string): void;
}

function isUniqueConstraintViolation(error: unknown): boolean {
  const visited = new Set<object>();
  let current: unknown = error;
  while (typeof current === 'object' && current !== null && !visited.has(current)) {
    visited.add(current);
    if ('code' in current && current.code === '23505') return true;
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

async function hasAdmin(database: Database | DatabaseTransaction): Promise<boolean> {
  const [existingAdmin] = await database
    .select({ id: user.id })
    .from(user)
    .where(sql`${user.role} = 'admin'`)
    .limit(1);
  return existingAdmin !== undefined;
}

async function createFirstAdmin(
  database: Database,
  auth: AuthInstance,
  email: string,
  password: string,
): Promise<'created' | 'already_initialized' | 'email_in_use' | 'failed'> {
  try {
    await database.transaction(async (transaction) => {
      if (await hasAdmin(transaction)) throw new Error('first_admin_already_initialized');

      const [existingUser] = await transaction
        .select({ id: user.id })
        .from(user)
        .where(sql`lower(${user.email}) = ${email}`)
        .limit(1);
      if (existingUser) throw new Error('first_admin_email_in_use');

      const transactionAuth = auth.forDatabaseTransaction(transaction);
      const authContext = await transactionAuth.$context;
      const createdUser = await authContext.internalAdapter.createUser(
        { name: 'Admin', email, role: 'admin', banned: false, emailVerified: false },
        { method: 'admin' },
      );
      const passwordHash = await authContext.password.hash(password);
      await authContext.internalAdapter.linkAccount({
        providerId: 'credential',
        accountId: createdUser.id,
        userId: createdUser.id,
        password: passwordHash,
      });
    });
    return 'created';
  } catch (error) {
    if (error instanceof Error && error.message === 'first_admin_already_initialized') {
      return 'already_initialized';
    }
    if (error instanceof Error && error.message === 'first_admin_email_in_use') {
      return 'email_in_use';
    }
    if (isUniqueConstraintViolation(error)) {
      const [racingUser] = await database
        .select({ id: user.id })
        .from(user)
        .where(sql`lower(${user.email}) = ${email}`)
        .limit(1);
      if (racingUser) return 'email_in_use';
    }
    return 'failed';
  }
}

function reject(
  write: (message: string) => void,
  reason: Extract<FirstAdminInitializationResult, { status: 'rejected' }>['reason'],
): FirstAdminInitializationResult {
  const messages: Record<typeof reason, string> = {
    not_interactive: 'Admin initialization requires an interactive terminal.',
    demo_mode: 'Admin initialization is available only in full-business mode.',
    already_initialized: 'An Admin has already been initialized.',
    password_mismatch: 'The passwords do not match.',
    invalid_credentials: 'Enter a valid email and a password of 8 to 128 characters.',
    email_in_use: 'That login email is already in use.',
    failed: 'Admin initialization failed; no account was created.',
  };
  write(messages[reason]);
  return { status: 'rejected', reason };
}

export async function runFirstAdminInitializer({
  database,
  auth,
  businessWritesAllowed,
  terminal,
  write,
}: FirstAdminInitializationOptions): Promise<FirstAdminInitializationResult> {
  if (!terminal.isInteractive) return reject(write, 'not_interactive');
  if (!businessWritesAllowed) return reject(write, 'demo_mode');

  try {
    if (await hasAdmin(database)) return reject(write, 'already_initialized');
  } catch {
    return reject(write, 'failed');
  }

  let email: string;
  let password: string;
  let confirmation: string;
  try {
    email = await terminal.readEmail();
    password = await terminal.readPassword('Password (8-128 characters): ');
    confirmation = await terminal.readPassword('Confirm password: ');
  } catch {
    return reject(write, 'failed');
  }

  if (password !== confirmation) return reject(write, 'password_mismatch');

  const credentials = agentAccountCreateRequestSchema.safeParse({
    name: 'Admin',
    email,
    password,
  });
  if (!credentials.success) return reject(write, 'invalid_credentials');

  const outcome = await createFirstAdmin(
    database,
    auth,
    credentials.data.email,
    credentials.data.password,
  );
  if (outcome === 'already_initialized') return reject(write, outcome);
  if (outcome === 'email_in_use') return reject(write, outcome);
  if (outcome === 'failed') return reject(write, outcome);

  write('The initial Admin account is ready. Sign in through the normal login page.');
  return { status: 'initialized' };
}
