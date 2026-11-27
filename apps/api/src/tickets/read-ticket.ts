import {
  type CurrentUser,
  type TicketDetail,
  ticketDetailSchema,
  ticketStatusSchema,
} from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketAnalysis, ticketEvent, user } from '@repo/db';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { presentStaffTicketAnalysis } from './present-staff-ticket-analysis.js';
import type { TicketResource } from './read-ticket-resource.js';

const assigneeUser = alias(user, 'ticket_assignee');
const eventActor = alias(user, 'event_actor');
const eventAssignee = alias(user, 'event_assignee');
const eventPreviousAssignee = alias(user, 'event_previous_assignee');

export type ScopedTicketDetail = {
  resource: TicketResource;
  detail: TicketDetail;
};

export async function readTicketDetail(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
): Promise<ScopedTicketDetail | null> {
  const scope = [eq(ticket.id, ticketId)];
  if (currentUser.role === 'customer') scope.push(eq(ticket.customerId, currentUser.id));
  if (currentUser.role === 'agent') scope.push(eq(ticket.assigneeId, currentUser.id));

  const [record] = await database
    .select({
      id: ticket.id,
      number: ticket.number,
      subject: ticket.subject,
      status: ticket.status,
      category: ticket.category,
      priority: ticket.priority,
      categoryManuallyConfirmed: ticket.categoryManuallyConfirmed,
      priorityManuallyConfirmed: ticket.priorityManuallyConfirmed,
      customerId: ticket.customerId,
      customerName: user.name,
      assigneeId: ticket.assigneeId,
      assigneeName: assigneeUser.name,
      createdAt: ticket.createdAt,
      customerUpdatedAt: ticket.customerUpdatedAt,
      supportUpdatedAt: ticket.supportUpdatedAt,
    })
    .from(ticket)
    .innerJoin(user, eq(ticket.customerId, user.id))
    .leftJoin(assigneeUser, eq(ticket.assigneeId, assigneeUser.id))
    .where(and(...scope))
    .limit(1);
  if (!record) return null;

  const resource = {
    id: record.id,
    customerId: record.customerId,
    assigneeId: record.assigneeId,
    status: record.status,
  };

  const visibleEvents = await database
    .select({
      id: ticketEvent.id,
      type: ticketEvent.type,
      createdAt: ticketEvent.createdAt,
      previousValue: ticketEvent.previousValue,
      newValue: ticketEvent.newValue,
      actorName: eventActor.name,
      previousAssigneeName: eventPreviousAssignee.name,
      assigneeName: eventAssignee.name,
    })
    .from(ticketEvent)
    .leftJoin(eventActor, eq(ticketEvent.actorUserId, eventActor.id))
    .leftJoin(eventPreviousAssignee, eq(ticketEvent.previousValue, eventPreviousAssignee.id))
    .leftJoin(eventAssignee, eq(ticketEvent.newValue, eventAssignee.id))
    .where(
      and(
        eq(ticketEvent.ticketId, ticketId),
        ...(currentUser.role === 'customer'
          ? [inArray(ticketEvent.type, ['created', 'status_changed'])]
          : []),
      ),
    )
    .orderBy(asc(ticketEvent.createdAt), asc(ticketEvent.id));

  const [latestAnalysis] =
    currentUser.role === 'customer'
      ? []
      : await database
          .select({
            id: ticketAnalysis.id,
            status: ticketAnalysis.status,
            category: ticketAnalysis.category,
            priority: ticketAnalysis.priority,
            summary: ticketAnalysis.summary,
            suggestedReply: ticketAnalysis.suggestedReply,
            failureReason: ticketAnalysis.failureReason,
            replyFailureReason: ticketAnalysis.replyFailureReason,
            replyStatus: ticketAnalysis.replyStatus,
            basicCompletedAt: ticketAnalysis.basicCompletedAt,
            createdAt: ticketAnalysis.createdAt,
            startedAt: ticketAnalysis.startedAt,
            finishedAt: ticketAnalysis.finishedAt,
          })
          .from(ticketAnalysis)
          .where(eq(ticketAnalysis.ticketId, ticketId))
          .orderBy(desc(ticketAnalysis.createdAt), desc(ticketAnalysis.id))
          .limit(1);

  const formattedNumber = `SD-${String(record.number).padStart(4, '0')}`;
  const commonTicket = {
    id: record.id,
    number: formattedNumber,
    subject: record.subject,
    status: record.status,
    category: record.category,
    createdAt: record.createdAt.toISOString(),
    updatedAt: (currentUser.role === 'customer'
      ? record.customerUpdatedAt
      : record.supportUpdatedAt
    ).toISOString(),
    assigneeName: record.assigneeName,
  };

  const detail =
    currentUser.role === 'customer'
      ? ticketDetailSchema.parse({
          viewerRole: 'customer',
          ticket: commonTicket,
          events: visibleEvents.map((event) => ({
            id: event.id,
            type: event.type,
            createdAt: event.createdAt.toISOString(),
            ...(event.type === 'status_changed'
              ? {
                  previousValue: ticketStatusSchema.parse(event.previousValue),
                  newValue: ticketStatusSchema.parse(event.newValue),
                }
              : {}),
          })),
        })
      : ticketDetailSchema.parse({
          viewerRole: currentUser.role,
          analysis: latestAnalysis
            ? presentStaffTicketAnalysis({
                submissionId: latestAnalysis.id,
                status: latestAnalysis.status,
                category: latestAnalysis.category,
                priority: latestAnalysis.priority,
                summary: latestAnalysis.summary,
                suggestedReply: latestAnalysis.suggestedReply,
                failureReason: latestAnalysis.failureReason,
                replyFailureReason: latestAnalysis.replyFailureReason,
                replyStatus: latestAnalysis.replyStatus,
                basicCompletedAt: latestAnalysis.basicCompletedAt?.toISOString() ?? null,
                createdAt: latestAnalysis.createdAt.toISOString(),
                startedAt: latestAnalysis.startedAt?.toISOString() ?? null,
                finishedAt: latestAnalysis.finishedAt?.toISOString() ?? null,
              })
            : null,
          ticket: {
            ...commonTicket,
            priority: record.priority,
            categoryManuallyConfirmed: record.categoryManuallyConfirmed,
            priorityManuallyConfirmed: record.priorityManuallyConfirmed,
            customerId: record.customerId,
            customerName: record.customerName,
            assigneeId: record.assigneeId,
          },
          events: visibleEvents.map((event) => ({
            id: event.id,
            type: event.type,
            createdAt: event.createdAt.toISOString(),
            ...(event.type === 'assigned'
              ? {
                  previousAssigneeName: event.previousAssigneeName,
                  assigneeName: event.assigneeName,
                }
              : {}),
            ...(event.type === 'agent_disabled'
              ? {
                  actorName: event.actorName,
                  formerAssigneeName: event.previousAssigneeName,
                  reason: 'agent_disabled' as const,
                }
              : {}),
            ...(event.type === 'status_changed'
              ? {
                  previousValue: ticketStatusSchema.parse(event.previousValue),
                  newValue: ticketStatusSchema.parse(event.newValue),
                }
              : {}),
          })),
        });

  return { resource, detail };
}
