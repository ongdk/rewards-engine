"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import {
  getRewards,
  getUsersBalance,
  getUsersTransactions,
  postUsersRedemptions,
  type RedeemBody,
  type Reward,
  type Transaction,
} from "@/lib/api";
import { toApiClientError } from "@/lib/api-errors";
import { queryKeys } from "@/hooks/query-keys";
import { useAuthToken } from "@/hooks/use-auth";

export const TRANSACTIONS_PAGE_SIZE = 20;

export function useBalanceQuery() {
  const token = useAuthToken();

  return useQuery({
    queryKey: queryKeys.balance,
    enabled: Boolean(token),
    queryFn: async () => {
      const { data, error, response } = await getUsersBalance();
      if (error) {
        throw toApiClientError(error, response);
      }
      return data!;
    },
  });
}

export function useTransactionsInfiniteQuery(limit = TRANSACTIONS_PAGE_SIZE) {
  const token = useAuthToken();

  return useInfiniteQuery({
    queryKey: queryKeys.transactions(limit),
    enabled: Boolean(token),
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getUsersTransactions({
        query: { limit, offset: pageParam },
      });
      if (error) {
        throw toApiClientError(error, response);
      }
      return data!;
    },
    getNextPageParam: (lastPage, _allPages, lastPageParam) => {
      if (lastPage.transactions.length < limit) {
        return undefined;
      }
      return lastPageParam + limit;
    },
  });
}

/** Looks up a transaction from the cached infinite list (no detail endpoint). */
export function useTransactionFromList(transactionId: number) {
  const transactionsQuery = useTransactionsInfiniteQuery();

  const transaction = useMemo((): Transaction | undefined => {
    return transactionsQuery.data?.pages
      .flatMap((page) => page.transactions)
      .find((item) => item.id === transactionId);
  }, [transactionsQuery.data, transactionId]);

  return {
    transaction,
    isLoading: transactionsQuery.isLoading || transactionsQuery.isFetching,
    isPending: transactionsQuery.isPending,
    error: transactionsQuery.error,
    hasLoadedList: Boolean(transactionsQuery.data),
  };
}

export function useRewardsQuery() {
  return useQuery({
    queryKey: queryKeys.rewards,
    queryFn: async () => {
      const { data, error, response } = await getRewards();
      if (error) {
        throw toApiClientError(error, response);
      }
      return data!.rewards;
    },
  });
}

export function useRewardQuery(rewardId: string) {
  return useQuery({
    queryKey: queryKeys.reward(rewardId),
    enabled: Boolean(rewardId),
    queryFn: async (): Promise<Reward> => {
      const { data, error, response } = await getRewards();
      if (error) {
        throw toApiClientError(error, response);
      }

      const reward = data!.rewards.find((item) => item.id === rewardId);
      if (!reward) {
        throw toApiClientError({ error: "Reward not found" }, response);
      }

      return reward;
    },
  });
}

export function useRedeemMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: RedeemBody) => {
      const { data, error, response } = await postUsersRedemptions({ body });
      if (error) {
        throw toApiClientError(error, response);
      }
      return data!;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.balance });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}
