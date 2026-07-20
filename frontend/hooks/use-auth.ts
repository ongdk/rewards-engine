"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";
import {
  postAuthLogin,
  postAuthSignup,
  type LoginRequest,
  type SignupRequest,
  type User,
} from "@/lib/api";
import {
  clearAuthToken,
  getAuthToken,
  getStoredUser,
  getStoredUserServerSnapshot,
  setAuthToken,
  setStoredUser,
  subscribeToAuthTokenChange,
  type StoredUser,
} from "@/lib/auth";
import { toApiClientError } from "@/lib/api-errors";
import { queryKeys } from "@/hooks/query-keys";

type AuthPayload = {
  token: string;
  user: User;
};

function getAuthPayload(data: unknown): AuthPayload {
  return data as AuthPayload;
}

function toStoredUser(user: User): StoredUser {
  return { id: user.id, name: user.name };
}

export function useAuthToken() {
  // Client getSnapshot reads localStorage; server snapshot stays null so SSR HTML matches.
  return useSyncExternalStore(subscribeToAuthTokenChange, getAuthToken, () => null);
}

export function useStoredUser() {
  return useSyncExternalStore(
    subscribeToAuthTokenChange,
    getStoredUser,
    getStoredUserServerSnapshot,
  );
}

export function useLoginMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: LoginRequest) => {
      const { data, error, response } = await postAuthLogin({ body });
      if (error) {
        throw toApiClientError(error, response);
      }

      const payload = getAuthPayload(data);
      setAuthToken(payload.token);
      setStoredUser(toStoredUser(payload.user));
      return payload;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.balance });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (body: SignupRequest) => {
      const { data, error, response } = await postAuthSignup({ body });
      if (error) {
        throw toApiClientError(error, response);
      }

      const payload = getAuthPayload(data);
      setAuthToken(payload.token);
      setStoredUser(toStoredUser(payload.user));
      return payload;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.balance });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useCallback(() => {
    clearAuthToken();
    queryClient.removeQueries({ queryKey: queryKeys.balance });
    queryClient.removeQueries({ queryKey: ["transactions"] });
    queryClient.removeQueries({ queryKey: queryKeys.rewards });
  }, [queryClient]);
}
