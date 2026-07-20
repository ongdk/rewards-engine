export const queryKeys = {
  auth: ["auth"] as const,
  balance: ["balance"] as const,
  transactions: (limit: number) => ["transactions", { limit }] as const,
  rewards: ["rewards"] as const,
  reward: (rewardId: string) => ["rewards", rewardId] as const,
};
