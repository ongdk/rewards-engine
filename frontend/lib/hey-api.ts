import type { CreateClientConfig } from "./api/client.gen";
import { getAuthToken } from "./auth";

export const createClientConfig: CreateClientConfig = (config) => ({
  ...config,
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4001",
  auth: () => getAuthToken() ?? undefined,
});
