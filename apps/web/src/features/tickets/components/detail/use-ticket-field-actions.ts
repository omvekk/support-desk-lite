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
import { runBusinessWriteGate } from "@/lib/business-write-gate";
import { invalidateTicketData } from "../../query-keys";
import { updateTicketAssignee, updateTicketFields } from "../../requests";
import type { TicketDemoAction } from "./ticket-demo-action";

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
  writesAllowed,
  onDemoActionBlocked,
}: {
  ticketId: string;
  userId: string;
  staffData: StaffDetail["ticket"] | null;
  staffAnalysis: StaffDetail["analysis"] | null;
  assignableAgents: TicketAssignableAgents | undefined;
  writesAllowed: boolean;
  onDemoActionBlocked: (action: TicketDemoAction) => void;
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
      runBusinessWriteGate(
        writesAllowed,
        () => {
          setPendingAssignee({ ticketId, assigneeId });
          assignmentMutation.mutate(assigneeId);
        },
        () => onDemoActionBlocked("assignment"),
      );
    },
    [
      assignmentMutation,
      onDemoActionBlocked,
      staffData?.assigneeId,
      ticketId,
      writesAllowed,
    ],
  );

  const confirmCategory = useCallback(() => {
    if (!staffData) return;
    runBusinessWriteGate(
      writesAllowed,
      () => categoryMutation.mutate(pendingCategory ?? staffData.category),
      () => onDemoActionBlocked("category"),
    );
  }, [
    categoryMutation,
    onDemoActionBlocked,
    pendingCategory,
    staffData,
    writesAllowed,
  ]);

  const confirmPriority = useCallback(() => {
    if (!staffData) return;
    runBusinessWriteGate(
      writesAllowed,
      () => priorityMutation.mutate(pendingPriority ?? staffData.priority),
      () => onDemoActionBlocked("priority"),
    );
  }, [
    onDemoActionBlocked,
    pendingPriority,
    priorityMutation,
    staffData,
    writesAllowed,
  ]);

  return {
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
      staffAnalysis?.basic.status === "completed"
        ? staffAnalysis.basic.category
        : null,
    priorityAnalysisSuggestion:
      staffAnalysis?.basic.status === "completed"
        ? staffAnalysis.basic.priority
        : null,
  };
}
