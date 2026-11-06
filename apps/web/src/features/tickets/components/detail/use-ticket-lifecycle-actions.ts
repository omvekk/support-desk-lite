"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { clientEnv } from "@/config/env.client";
import { invalidateTicketData } from "../../query-keys";
import {
  closeResolvedTicket,
  resubmitTicketAnalysis,
  startOrReopenTicket,
} from "../../requests";

/**
 * Owns ticket lifecycle writes and their refresh contracts. Closing is
 * dialog-coupled: the caller supplies what should happen after success.
 */
export function useTicketLifecycleActions({
  ticketId,
  userId,
  onTicketClosed,
  onAnalysisRefetch,
}: {
  ticketId: string;
  userId: string;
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

  return {
    statusMutation,
    closeMutation,
    resubmitAnalysisMutation,
    reopenTicket: () => statusMutation.mutate(),
    closeTicket: () => closeMutation.mutate(),
    retryAnalysis: () => resubmitAnalysisMutation.mutate(),
  };
}
