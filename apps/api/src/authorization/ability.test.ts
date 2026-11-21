import { subject } from '@casl/ability';
import { describe, expect, it } from 'vitest';
import { defineBusinessAbility } from './ability.js';

describe('API business ability', () => {
  it('limits knowledge category management to Admin while Agent can read categories', () => {
    const agent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });

    expect(agent.can('read', 'KnowledgeCategory')).toBe(true);
    expect(admin.can('read', 'KnowledgeCategory')).toBe(true);
    expect(customer.can('read', 'KnowledgeCategory')).toBe(false);

    expect(agent.can('create', 'KnowledgeCategory')).toBe(false);
    expect(admin.can('create', 'KnowledgeCategory')).toBe(true);
    expect(admin.can('update', 'KnowledgeCategory')).toBe(true);
    expect(admin.can('delete', 'KnowledgeCategory')).toBe(true);
  });
  it('limits knowledge article draft management to Admin while Agent reads published only', () => {
    const agent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });

    expect(agent.can('create', 'KnowledgeArticle')).toBe(false);
    expect(admin.can('create', 'KnowledgeArticle')).toBe(true);
    expect(admin.can('update', 'KnowledgeArticle')).toBe(true);
    expect(
      customer.can(
        'read',
        subject('KnowledgeArticle', { id: 'a', publicationState: 'published' as const }),
      ),
    ).toBe(false);
    expect(
      agent.can(
        'read',
        subject('KnowledgeArticle', { id: 'a', publicationState: 'published' as const }),
      ),
    ).toBe(true);
    expect(
      agent.can(
        'read',
        subject('KnowledgeArticle', { id: 'a', publicationState: 'draft' as const }),
      ),
    ).toBe(false);
    expect(
      admin.can(
        'read',
        subject('KnowledgeArticle', { id: 'a', publicationState: 'draft' as const }),
      ),
    ).toBe(true);
  });

  it('allows only Agent and Admin users to read the Support Overview', () => {
    const agent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });

    expect(agent.can('read', 'SupportOverview')).toBe(true);
    expect(admin.can('read', 'SupportOverview')).toBe(true);
    expect(customer.can('read', 'SupportOverview')).toBe(false);
  });

  it('limits current-user reads to the authenticated user', () => {
    const ability = defineBusinessAbility({ id: 'agent-123', role: 'agent' });

    expect(ability.can('read', subject('CurrentUser', { id: 'agent-123' }))).toBe(true);
    expect(ability.can('read', subject('CurrentUser', { id: 'other-user' }))).toBe(false);
  });

  it('limits Customer ticket creation and reads to the owning Customer', () => {
    const ability = defineBusinessAbility({ id: 'customer-123', role: 'customer' });

    expect(ability.can('create', 'Ticket')).toBe(true);
    expect(
      ability.can(
        'read',
        subject('Ticket', {
          id: 'ticket-123',
          customerId: 'customer-123',
          assigneeId: null,
          status: 'open',
        }),
      ),
    ).toBe(true);
    expect(
      ability.can(
        'read',
        subject('Ticket', {
          id: 'ticket-123',
          customerId: 'other-customer',
          assigneeId: null,
          status: 'open',
        }),
      ),
    ).toBe(false);
  });

  it('limits Agent ticket reads to current assignment while Admin can read unassigned tickets', () => {
    const ticketData = {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'open',
    };
    const agentAbility = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgentAbility = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const adminAbility = defineBusinessAbility({ id: 'admin-123', role: 'admin' });
    const assignedTicket = subject('Ticket', ticketData);
    const unassignedTicket = subject('Ticket', { ...ticketData, assigneeId: null });

    expect(agentAbility.can('read', assignedTicket)).toBe(true);
    expect(otherAgentAbility.can('read', assignedTicket)).toBe(false);
    expect(adminAbility.can('read', unassignedTicket)).toBe(true);
  });

  it('allows public replies only within the caller role scope and excludes Closed tickets', () => {
    const ticketData = {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'open',
    };
    const ownTicket = subject('Ticket', ticketData);
    const unassignedTicket = subject('Ticket', { ...ticketData, assigneeId: null });
    const closedTicket = subject('Ticket', { ...ticketData, status: 'closed' });
    const customerAbility = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const otherCustomerAbility = defineBusinessAbility({ id: 'customer-456', role: 'customer' });
    const agentAbility = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgentAbility = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const adminAbility = defineBusinessAbility({ id: 'admin-123', role: 'admin' });

    expect(customerAbility.can('reply', ownTicket)).toBe(true);
    expect(otherCustomerAbility.can('reply', ownTicket)).toBe(false);
    expect(agentAbility.can('reply', ownTicket)).toBe(true);
    expect(otherAgentAbility.can('reply', ownTicket)).toBe(false);
    expect(adminAbility.can('reply', unassignedTicket)).toBe(true);
    expect(customerAbility.can('reply', closedTicket)).toBe(false);
    expect(agentAbility.can('reply', closedTicket)).toBe(false);
    expect(adminAbility.can('reply', closedTicket)).toBe(false);
  });

  it('allows Internal Notes to authorized staff only on non-Closed tickets', () => {
    const ticketData = {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'open',
    };
    const ownTicket = subject('Ticket', ticketData);
    const unassignedTicket = subject('Ticket', { ...ticketData, assigneeId: null });
    const otherAssignment = subject('Ticket', { ...ticketData, assigneeId: 'agent-456' });
    const closedTicket = subject('Ticket', { ...ticketData, status: 'closed' });
    const customerAbility = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const agentAbility = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgentAbility = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const adminAbility = defineBusinessAbility({ id: 'admin-123', role: 'admin' });

    expect(customerAbility.can('addInternalNote', ownTicket)).toBe(false);
    expect(agentAbility.can('addInternalNote', ownTicket)).toBe(true);
    expect(otherAgentAbility.can('addInternalNote', ownTicket)).toBe(false);
    expect(agentAbility.can('addInternalNote', otherAssignment)).toBe(false);
    expect(adminAbility.can('addInternalNote', unassignedTicket)).toBe(true);
    expect(agentAbility.can('addInternalNote', closedTicket)).toBe(false);
    expect(adminAbility.can('addInternalNote', closedTicket)).toBe(false);
  });

  it('allows only Admins and the current assigned Agent to update fields on open tickets', () => {
    const assigned = subject('Ticket', {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'open',
    });
    const unassigned = subject('Ticket', {
      id: 'ticket-456',
      customerId: 'customer-123',
      assigneeId: null,
      status: 'open',
    });
    const closed = subject('Ticket', { ...assigned, status: 'closed' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const assignedAgent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgent = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });

    expect(customer.can('updateFields', assigned)).toBe(false);
    expect(assignedAgent.can('updateFields', assigned)).toBe(true);
    expect(otherAgent.can('updateFields', assigned)).toBe(false);
    expect(assignedAgent.can('updateFields', unassigned)).toBe(false);
    expect(admin.can('updateFields', unassigned)).toBe(true);
    expect(admin.can('updateFields', closed)).toBe(false);
    expect(assignedAgent.can('updateFields', closed)).toBe(false);
  });

  it('allows only Admins and the current assigned Agent to resubmit analysis before closure', () => {
    const assigned = subject('Ticket', {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'resolved',
    });
    const unassigned = subject('Ticket', {
      id: 'ticket-456',
      customerId: 'customer-123',
      assigneeId: null,
      status: 'open',
    });
    const closed = subject('Ticket', { ...assigned, status: 'closed' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const assignedAgent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgent = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });

    expect(customer.can('resubmitAnalysis', assigned)).toBe(false);
    expect(assignedAgent.can('resubmitAnalysis', assigned)).toBe(true);
    expect(otherAgent.can('resubmitAnalysis', assigned)).toBe(false);
    expect(assignedAgent.can('resubmitAnalysis', unassigned)).toBe(false);
    expect(admin.can('resubmitAnalysis', unassigned)).toBe(true);
    expect(admin.can('resubmitAnalysis', closed)).toBe(false);
    expect(assignedAgent.can('resubmitAnalysis', closed)).toBe(false);
  });

  it('limits state changes to authorized support and closure to the owning Customer of a Resolved ticket', () => {
    const ticketData = {
      id: 'ticket-123',
      customerId: 'customer-123',
      assigneeId: 'agent-123',
      status: 'resolved',
    };
    const resolved = subject('Ticket', ticketData);
    const open = subject('Ticket', { ...ticketData, status: 'open' });
    const closed = subject('Ticket', { ...ticketData, status: 'closed' });
    const unassigned = subject('Ticket', { ...ticketData, assigneeId: null });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const otherCustomer = defineBusinessAbility({ id: 'customer-456', role: 'customer' });
    const agent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const otherAgent = defineBusinessAbility({ id: 'agent-456', role: 'agent' });
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });

    expect(agent.can('changeStatus', resolved)).toBe(true);
    expect(otherAgent.can('changeStatus', resolved)).toBe(false);
    expect(admin.can('changeStatus', unassigned)).toBe(true);
    expect(customer.can('changeStatus', resolved)).toBe(false);
    expect(agent.can('changeStatus', closed)).toBe(false);
    expect(admin.can('changeStatus', closed)).toBe(false);

    expect(customer.can('close', resolved)).toBe(true);
    expect(customer.can('close', open)).toBe(false);
    expect(otherCustomer.can('close', resolved)).toBe(false);
    expect(agent.can('close', resolved)).toBe(false);
    expect(admin.can('close', resolved)).toBe(false);
  });

  it('limits provider configuration management to Admin and protects the current default from edits', () => {
    const admin = defineBusinessAbility({ id: 'admin-123', role: 'admin' });
    const agent = defineBusinessAbility({ id: 'agent-123', role: 'agent' });
    const customer = defineBusinessAbility({ id: 'customer-123', role: 'customer' });
    const inactive = subject('ProviderConfiguration', {
      id: 'provider-123',
      providerType: 'analysis' as const,
      isDefault: false,
    });
    const currentDefault = subject('ProviderConfiguration', {
      id: 'provider-456',
      providerType: 'analysis' as const,
      isDefault: true,
    });

    expect(admin.can('read', 'ProviderConfiguration')).toBe(true);
    expect(admin.can('create', 'ProviderConfiguration')).toBe(true);
    expect(admin.can('activate', 'ProviderConfiguration')).toBe(true);
    expect(admin.can('update', inactive)).toBe(true);
    expect(admin.can('update', currentDefault)).toBe(false);

    expect(agent.can('read', 'ProviderConfiguration')).toBe(false);
    expect(agent.can('create', 'ProviderConfiguration')).toBe(false);
    expect(agent.can('update', inactive)).toBe(false);
    expect(agent.can('activate', 'ProviderConfiguration')).toBe(false);
    expect(customer.can('read', 'ProviderConfiguration')).toBe(false);
  });
});
