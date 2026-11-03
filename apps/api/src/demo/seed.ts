import { createHmac } from 'node:crypto';
import type { UserRole } from '@repo/contracts';
import { account, type DatabaseClient, user } from '@repo/db';
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';

type DemoIdentity = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password: string;
};

const displayedAccounts: DemoIdentity[] = [
  {
    id: 'demo-admin',
    name: '苏芮',
    email: 'su.rui@supportdesk.example',
    role: 'admin',
    password: 'support-demo',
  },
  {
    id: 'demo-agent-chen',
    name: '陈牧',
    email: 'chen.mu@supportdesk.example',
    role: 'agent',
    password: 'support-demo',
  },
  {
    id: 'demo-agent-xu',
    name: '许知远',
    email: 'xu.zhiyuan@supportdesk.example',
    role: 'agent',
    password: 'support-demo',
  },
  {
    id: 'demo-customer-lin',
    name: '林知夏',
    email: 'lin.zhixia@northwind.example',
    role: 'customer',
    password: 'support-demo',
  },
];

function privateCustomerPassword(secret: string): string {
  return createHmac('sha256', secret)
    .update('support-desk-lite/private-customer/credential/v1')
    .digest('base64url');
}

function demoIdentities(secret: string): DemoIdentity[] {
  return [
    ...displayedAccounts,
    {
      id: 'demo-customer-isolation',
      name: '周予安',
      email: 'isolation.customer@northwind.example',
      role: 'customer',
      password: privateCustomerPassword(secret),
    },
  ];
}

export async function seedDemoAccounts(
  database: DatabaseClient['db'],
  authSecret: string,
): Promise<void> {
  const identities = demoIdentities(authSecret);

  await database.transaction(async (transaction) => {
    for (const identity of identities) {
      const [existingUser] = await transaction
        .select({ id: user.id, name: user.name, role: user.role })
        .from(user)
        .where(eq(user.email, identity.email))
        .limit(1);

      let userId = identity.id;
      if (existingUser) {
        userId = existingUser.id;
        if (existingUser.name !== identity.name || existingUser.role !== identity.role) {
          await transaction
            .update(user)
            .set({ name: identity.name, role: identity.role, updatedAt: new Date() })
            .where(eq(user.id, existingUser.id));
        }
      } else {
        const now = new Date();
        await transaction.insert(user).values({
          id: identity.id,
          name: identity.name,
          email: identity.email,
          role: identity.role,
          status: 'active',
          emailVerified: true,
          createdAt: now,
          updatedAt: now,
        });
      }

      const [credentialAccount] = await transaction
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
        .limit(1);

      if (!credentialAccount) {
        const now = new Date();
        await transaction.insert(account).values({
          id: `${userId}-credential`,
          accountId: userId,
          providerId: 'credential',
          userId,
          password: await hashPassword(identity.password),
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  });
}
