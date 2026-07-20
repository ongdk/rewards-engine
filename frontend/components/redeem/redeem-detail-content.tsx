"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeftIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useBalanceQuery, useRedeemMutation, useRewardQuery } from "@/hooks/use-rewards";
import { getErrorMessage } from "@/lib/api-errors";
import { cn, formatPoints } from "@/lib/utils";

type RedeemDetailContentProps = {
  rewardId: string;
};

export function RedeemDetailContent({ rewardId }: RedeemDetailContentProps) {
  const router = useRouter();
  const rewardQuery = useRewardQuery(rewardId);
  const balanceQuery = useBalanceQuery();
  const redeemMutation = useRedeemMutation();
  const [quantity, setQuantity] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const reward = rewardQuery.data;
  const balance = balanceQuery.data?.balance ?? 0;

  const totalCost = useMemo(() => {
    if (!reward) return 0;
    return reward.costPoints * quantity;
  }, [quantity, reward]);

  const canAfford = balance >= totalCost;
  const isLoading = rewardQuery.isLoading || balanceQuery.isLoading;
  const loadError = rewardQuery.error ?? balanceQuery.error;

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    if (!reward) return;

    try {
      const result = await redeemMutation.mutateAsync({
        rewardId: reward.id,
        quantity,
      });
      toast.success(`Redeemed ${result.redemption.rewardName}`, {
        description: `Spent ${formatPoints(result.redemption.pointsSpent)} pts · Balance ${formatPoints(result.redemption.balanceAfter)} pts`,
      });
      router.replace("/");
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Redemption failed"));
    }
  };

  if (isLoading) {
    return <Skeleton className="h-80 w-full rounded-3xl" />;
  }

  if (loadError || !reward) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="destructive">
          <AlertDescription>
            {getErrorMessage(loadError, "Reward not found or inactive")}
          </AlertDescription>
        </Alert>
        <Link href="/redeem" className={cn(buttonVariants({ variant: "secondary" }))}>
          Back to rewards
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <Link
        href="/redeem"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" />
        Back to rewards
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{reward.name}</CardTitle>
          <CardDescription>{reward.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-5" onSubmit={onSubmit}>
            <div className="flex items-center justify-between rounded-2xl bg-muted px-4 py-3">
              <span className="text-sm text-muted-foreground">Unit cost</span>
              <span className="number-display font-medium">
                {formatPoints(reward.costPoints)} pts
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min={1}
                value={quantity}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isNaN(next)) {
                    setQuantity(1);
                    return;
                  }
                  setQuantity(Math.max(1, Math.floor(next)));
                }}
                required
              />
              <p className="text-xs text-muted-foreground">Minimum 1. Limited by your balance.</p>
            </div>

            <div className="flex items-center justify-between border-t border-border pt-4">
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p
                  className={cn(
                    "number-display text-2xl font-medium",
                    !canAfford && "text-destructive",
                  )}
                >
                  {formatPoints(totalCost)} pts
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Your balance</p>
                <p className="number-display text-lg font-medium">{formatPoints(balance)} pts</p>
              </div>
            </div>

            {errorMessage ? (
              <Alert variant="destructive">
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={!canAfford || redeemMutation.isPending}
            >
              {redeemMutation.isPending ? "Redeeming..." : "Redeem"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
