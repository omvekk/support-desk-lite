"use client";

import type {
  TicketAssignableAgents,
  TicketCategory,
  TicketDetail,
  TicketPriority,
} from "@repo/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { clientEnv } from "@/config/env.client";
import { invalidateTicketData } from "../../query-keys";
import { updateTicketAssignee, updateTicketFields } from "../../requests";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;

/**
 * Owns editable ticket field/assignee writes plus their pending selections.
 * Category and priority selections deliberately survive a failed save so the
 * staff member can retry; assignee selections clear on both outcomes.
 */
export function useTicketFieldActions({
  ticketId,
  userId,
  staffData,
  staffAnalysis,
  assignableAgents,
}: {
  ticketId: string;
  userId: string;
  staffData: StaffDetail["ticket"] | null;
  staffAnalysis: StaffDetail["analysis"] | null;
  assignableAgents: TicketAssignableAgents | undefined;
}) {
  const queryClient = useQueryClient();
  const invalidateTicket = useCallback(
    () => invalidateTicketData(queryClient, userId, ticketId),
    [queryClient, ticketId, userId],
  );

  const [pendingAssignee, setPendingAssignee] = useState<{
    ticketId: string;
    assigneeId: string | null;
  } | null>(null);
  const [pendingCategory, setPendingCategory] = useState<TicketCategory | null>(
    null,
  );
  const [pendingPriority, setPendingPriority] = useState<TicketPriority | null>(
    null,
  );

  const assignmentMutation = useMutation({
    mutationFn: (assigneeId: string | null) =>
      updateTicketAssignee(clientEnv.NEXT_PUBLIC_API_URL, ticketId, {
        assigneeId,
      }),
    onSuccess: async () => {
      setPendingAssignee(null);
      await invalidateTicket();
    },
    onError: () => setPendingAssignee(null),
  });
  const categoryMutation = useMutation({
    mutationFn: (category: TicketCategory) =>
      updateTicketFields(clientEnv.NEXT_PUBLIC_API_URL, ticketId, { category }),
    onSuccess: async () => {
      setPendingCategory(null);
      await invalidateTicket();
    },
  });
  const priorityMutation = useMutation({
    mutationFn: (priority: TicketPriority) =>
      updateTicketFields(clientEnv.NEXT_PUBLIC_API_URL, ticketId, { priority }),
    onSuccess: async () => {
      setPendingPriority(null);
      await invalidateTicket();
    },
  });

  const selectedAssigneeId =
    pendingAssignee?.ticketId === ticketId
      ? pendingAssignee.assigneeId
      : (staffData?.assigneeId ?? null);
  const hasCurrentAssigneeOption = Boolean(
    staffData?.assigneeId &&
      !assignableAgents?.agents.some(
        (agent) => agent.id === staffData.assigneeId,
      ),
  );

  const assign = useCallback(
    (assigneeId: string | null) => {
      if (assigneeId === (staffData?.assigneeId ?? null)) return;
      setPendingAssignee({ ticketId, assigneeId });
      assignmentMutation.mutate(assigneeId);
    },
    [assignmentMutation, staffData?.assigneeId, ticketId],
  );

  const confirmCategory = useCallback(() => {
    if (!staffData) return;
    categoryMutation.mutate(pendingCategory ?? staffData.category);
  }, [categoryMutation, pendingCategory, staffData]);

  const confirmPriority = useCallback(() => {
    if (!staffData) return;
    priorityMutation.mutate(pendingPriority ?? staffData.priority);
  }, [pendingPriority, priorityMutation, staffData]);

  return {
    pendingAssignee,
    pendingCategory,
    pendingPriority,
    setPendingCategory,
    setPendingPriority,
    selectedAssigneeId,
    hasCurrentAssigneeOption,
    assignmentMutation,
    categoryMutation,
    priorityMutation,
    assign,
    confirmCategory,
    confirmPriority,
    categoryAnalysisSuggestion:
      staffAnalysis?.status === "completed"
        ? (staffAnalysis.category ?? null)
        : null,
    priorityAnalysisSuggestion:
      staffAnalysis?.status === "completed"
        ? (staffAnalysis.priority ?? null)
        : null,
  };
}
