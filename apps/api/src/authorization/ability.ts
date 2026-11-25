import {
  AbilityBuilder,
  createMongoAbility,
  type ForcedSubject,
  type MongoAbility,
} from '@casl/ability';
import type { CurrentUser } from '@repo/contracts';

export type BusinessAction =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'reply'
  | 'addInternalNote'
  | 'changeStatus'
  | 'assign'
  | 'updateFields'
  | 'resubmitAnalysis'
  | 'close'
  | 'activate'
  | 'enable'
  | 'disable';

export type CurrentUserSubject = ForcedSubject<'CurrentUser'> & { id: string };
export type KnowledgeCategorySubject = ForcedSubject<'KnowledgeCategory'> & { id: string };
export type KnowledgeArticleSubject = ForcedSubject<'KnowledgeArticle'> & {
  id: string;
  publicationState: 'draft' | 'published' | 'archived';
};
export type ProviderConfigurationSubject = ForcedSubject<'ProviderConfiguration'> & {
  id: string;
  providerType: 'analysis' | 'embedding';
  isDefault: boolean;
};
export type TicketSubject = ForcedSubject<'Ticket'> & {
  id: string;
  customerId: string;
  assigneeId: string | null;
  status: string;
};
export type TicketMessageSubject = ForcedSubject<'TicketMessage'> & {
  id: string;
  ticketId: string;
  authorId: string;
  visibility: 'public' | 'internal';
};

export type BusinessSubject =
  | 'CurrentUser'
  | CurrentUserSubject
  | 'SupportOverview'
  | 'KnowledgeCategory'
  | KnowledgeCategorySubject
  | 'KnowledgeArticle'
  | KnowledgeArticleSubject
  | 'ProviderConfiguration'
  | ProviderConfigurationSubject
  | 'AgentAccount'
  | 'Ticket'
  | TicketSubject
  | 'TicketMessage'
  | TicketMessageSubject;
export type BusinessAbility = MongoAbility<[BusinessAction, BusinessSubject]>;

export function defineBusinessAbility(user: Pick<CurrentUser, 'id' | 'role'>): BusinessAbility {
  const { can, cannot, build } = new AbilityBuilder<BusinessAbility>(createMongoAbility);

  switch (user.role) {
    case 'customer':
      can('read', 'CurrentUser', { id: user.id });
      can('create', 'Ticket');
      can('read', 'Ticket', { customerId: user.id });
      can('reply', 'Ticket', { customerId: user.id });
      can('close', 'Ticket', { customerId: user.id, status: 'resolved' });
      break;
    case 'agent':
      can('read', 'CurrentUser', { id: user.id });
      can('read', 'SupportOverview');
      can('read', 'KnowledgeCategory');
      can('read', 'KnowledgeArticle', { publicationState: 'published' });
      can('read', 'Ticket', { assigneeId: user.id });
      can('reply', 'Ticket', { assigneeId: user.id });
      can('addInternalNote', 'Ticket', { assigneeId: user.id });
      can('changeStatus', 'Ticket', { assigneeId: user.id });
      can('updateFields', 'Ticket', { assigneeId: user.id });
      can('resubmitAnalysis', 'Ticket', { assigneeId: user.id });
      break;
    case 'admin':
      can('read', 'CurrentUser', { id: user.id });
      can('read', 'SupportOverview');
      can('read', 'AgentAccount');
      can('create', 'AgentAccount');
      can('update', 'AgentAccount');
      can('enable', 'AgentAccount');
      can('disable', 'AgentAccount');
      can('read', 'KnowledgeCategory');
      can('create', 'KnowledgeCategory');
      can('update', 'KnowledgeCategory');
      can('delete', 'KnowledgeCategory');
      can('read', 'KnowledgeArticle');
      can('create', 'KnowledgeArticle');
      can('update', 'KnowledgeArticle');
      can('read', 'ProviderConfiguration');
      can('create', 'ProviderConfiguration');
      can('update', 'ProviderConfiguration');
      can('activate', 'ProviderConfiguration');
      can('read', 'Ticket');
      can('reply', 'Ticket');
      can('addInternalNote', 'Ticket');
      can('changeStatus', 'Ticket');
      can('assign', 'Ticket');
      can('updateFields', 'Ticket');
      can('resubmitAnalysis', 'Ticket');
      break;
  }

  cannot('reply', 'Ticket', { status: 'closed' });
  cannot('addInternalNote', 'Ticket', { status: 'closed' });
  cannot('changeStatus', 'Ticket', { status: 'closed' });
  cannot('updateFields', 'Ticket', { status: 'closed' });
  cannot('resubmitAnalysis', 'Ticket', { status: 'closed' });
  cannot('update', 'ProviderConfiguration', { isDefault: true });

  return build();
}
