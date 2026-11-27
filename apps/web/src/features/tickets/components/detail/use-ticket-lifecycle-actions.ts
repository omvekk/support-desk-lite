"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { clientEnv } from "@/config/env.client";
import { runBusinessWriteGate } from "@/lib/business-write-gate";
import { invalidateTicketData } from "../../query-keys";
import {
  closeResolvedTicket,
  resubmitTicketAnalysis,
  startOrReopenTicket,
} from "../../requests";
import type { TicketDemoAction } from "./ticket-demo-action";

/**
 * Owns ticket lifecycle writes and their refresh contracts. Closing is
 * dialog-coupled: the caller supplies what should happen after success.
 */
export function useTicketLifecycleActions({
  ticketId,
  userId,
  writesAllowed,
  onDemoActionBlocked,
  onTicketClosed,
  onAnalysisRefetch,
}: {
  ticketId: string;
  userId: string;
  writesAllowed: boolean;
  onDemoActionBlocked: (action: TicketDemoAction) => void;
  onTicketClosed: () => void;
  onAnalysisRefetch: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const invalidateTicket = useCallback(
    () => invalidateTicketData(queryClient, userId, ticketId),
    [queryClient, ticketId, userId],
  );

  const statusMutation = useMutation({
    mutationFn: () =>
      startOrReopenTicket(clientEnv.NEXT_PUBLIC_API_URL, ticketId, {
        status: "in_progress",
      }),
    onSuccess: invalidateTicket,
  });
  const closeMutation = useMutation({
    mutationFn: () =>
      closeResolvedTicket(clientEnv.NEXT_PUBLIC_API_URL, ticketId),
    onSuccess: async () => {
      onTicketClosed();
      await invalidateTicket();
    },
  });
  const resubmitAnalysisMutation = useMutation({
    mutationFn: () =>
      resubmitTicketAnalysis(clientEnv.NEXT_PUBLIC_API_URL, ticketId),
    onSuccess: async () => {
      await onAnalysisRefetch();
    },
    onError: async () => {
      await onAnalysisRefetch();
    },
  });

  const reopenTicket = useCallback(
    () =>
      runBusinessWriteGate(
        writesAllowed,
        () => statusMutation.mutate(),
        () => onDemoActionBlocked("status"),
      ),
    [onDemoActionBlocked, statusMutation, writesAllowed],
  );
  const closeTicket = useCallback(
    () =>
      runBusinessWriteGate(
        writesAllowed,
        () => closeMutation.mutate(),
        () => onDemoActionBlocked("closure"),
      ),
    [closeMutation, onDemoActionBlocked, writesAllowed],
  );
  const retryAnalysis = useCallback(
    () =>
      runBusinessWriteGate(
        writesAllowed,
        () => resubmitAnalysisMutation.mutate(),
        () => onDemoActionBlocked("analysis"),
      ),
    [onDemoActionBlocked, resubmitAnalysisMutation, writesAllowed],
  );

  return {
    statusMutation,
    closeMutation,
    resubmitAnalysisMutation,
    reopenTicket,
    closeTicket,
    retryAnalysis,
  };
}
