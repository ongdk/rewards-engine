"use client";

import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useBalanceQuery, useRewardsQuery } from "@/hooks/use-rewards";
import { getErrorMessage } from "@/lib/api-errors";
import { cn, formatPoints } from "@/lib/utils";
import type { Reward } from "@/lib/api";

function RewardCard({ reward, balance }: { reward: Reward; balance: number }) {
  const affordable = balance >= reward.costPoints;

  return (
    <Card className={cn(!affordable && "opacity-60")}>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <CardTitle>{reward.name}</CardTitle>
          {!affordable ? <Badge variant="secondary">Insufficient balance</Badge> : null}
        </div>
        <CardDescription>{reward.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <p className="number-display text-lg font-medium text-foreground">
          {formatPoints(reward.costPoints)}
          <span className="ml-1 text-sm font-normal text-muted-foreground">pts</span>
        </p>
        {affordable ? (
          <Link href={`/redeem/${reward.id}`} className={cn(buttonVariants({ size: "sm" }))}>
            View
          </Link>
        ) : (
          <Button size="sm" disabled>
            View
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function RedeemListContent() {
  const balanceQuery = useBalanceQuery();
  const rewardsQuery = useRewardsQuery();

  const isLoading = balanceQuery.isLoading || rewardsQuery.isLoading;
  const error = balanceQuery.error ?? rewardsQuery.error;

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-44 rounded-3xl" />
        <Skeleton className="h-44 rounded-3xl" />
        <Skeleton className="h-44 rounded-3xl" />
        <Skeleton className="h-44 rounded-3xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{getErrorMessage(error, "Failed to load rewards")}</AlertDescription>
      </Alert>
    );
  }

  const balance = balanceQuery.data?.balance ?? 0;
  const rewards = rewardsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="text-3xl tracking-tight sm:text-4xl">Redeem rewards</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Rewards you cannot afford are shown disabled.
          </p>
        </div>
        <p className="number-display text-sm text-muted-foreground">
          Balance:{" "}
          <span className="font-semibold text-foreground">{formatPoints(balance)} pts</span>
        </p>
      </div>

      {rewards.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No active rewards available.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {rewards.map((reward) => (
            <RewardCard key={reward.id} reward={reward} balance={balance} />
          ))}
        </div>
      )}
    </div>
  );
}
