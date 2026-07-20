"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  postWebhooksPartnersTripComActivity,
  postWebhooksPartnersUberActivity,
  type ActivityWebhookResponse,
  type TripComActivityPayload,
  type UberActivityPayload,
} from "@/lib/api";
import { toApiClientError } from "@/lib/api-errors";
import { queryKeys } from "@/hooks/query-keys";

type WebhookMutationResult = {
  data: ActivityWebhookResponse;
  status: number;
};

function toWebhookResult(
  data: ActivityWebhookResponse,
  response: Response | undefined,
): WebhookMutationResult {
  const anyCredited = data.results.some((r) => r.status === "credited");
  const status = response?.status ?? (anyCredited ? 201 : 200);
  return { data, status };
}

export function useTripComWebhookMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: TripComActivityPayload) => {
      const { data, error, response } = await postWebhooksPartnersTripComActivity({
        body,
      });
      if (error) {
        throw toApiClientError(error, response);
      }
      return toWebhookResult(data!, response);
    },
    onSuccess: (result) => {
      if (!result.data.results.some((r) => r.status === "credited")) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.balance });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useUberWebhookMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: UberActivityPayload) => {
      const { data, error, response } = await postWebhooksPartnersUberActivity({
        body,
      });
      if (error) {
        throw toApiClientError(error, response);
      }
      return toWebhookResult(data!, response);
    },
    onSuccess: (result) => {
      if (!result.data.results.some((r) => r.status === "credited")) return;
      queryClient.invalidateQueries({ queryKey: queryKeys.balance });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}
