"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionReasonIcon } from "@/components/transactions/transaction-reason-icon";
import { useBalanceQuery, useTransactionsInfiniteQuery } from "@/hooks/use-rewards";
import { getErrorMessage } from "@/lib/api-errors";
import {
  dayKey,
  formatDayHeading,
  getTransactionSubtitle,
  getTransactionTitle,
} from "@/lib/transactions";
import { cn, formatPoints } from "@/lib/utils";
import type { Transaction } from "@/lib/api";

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const isCredit = transaction.type === "CREDIT";
  const title = getTransactionTitle(transaction);
  const subtitle = getTransactionSubtitle(transaction);

  return (
    <Link
      href={`/transactions/${transaction.id}`}
      className="flex items-center gap-3 border-b border-border py-4 transition-colors last:border-b-0 hover:bg-muted/40"
    >
      <TransactionReasonIcon reason={transaction.reason} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 truncate text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            "number-display text-base font-semibold",
            isCredit ? "text-success" : "text-destructive",
          )}
        >
          {isCredit ? "+" : "−"}
          {formatPoints(transaction.points)}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">{transaction.reason.toLowerCase()}</p>
      </div>
    </Link>
  );
}

export function HomePageContent() {
  const balanceQuery = useBalanceQuery();
  const transactionsQuery = useTransactionsInfiniteQuery();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = transactionsQuery;

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node || !hasNextPage || isFetchingNextPage) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          void fetchNextPage();
        }
      },
      { rootMargin: "200px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const transactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.transactions) ?? [],
    [transactionsQuery.data],
  );

  const grouped = useMemo(() => {
    const groups: { key: string; heading: string; items: Transaction[] }[] = [];
    for (const transaction of transactions) {
      const key = dayKey(transaction.createdAt);
      const last = groups[groups.length - 1];
      if (last?.key === key) {
        last.items.push(transaction);
      } else {
        groups.push({
          key,
          heading: formatDayHeading(transaction.createdAt),
          items: [transaction],
        });
      }
    }
    return groups;
  }, [transactions]);

  const isLoading = balanceQuery.isLoading || transactionsQuery.isLoading;
  const error = balanceQuery.error ?? transactionsQuery.error;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-64 w-full rounded-3xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>{getErrorMessage(error, "Failed to load account data")}</AlertDescription>
      </Alert>
    );
  }

  const balance = balanceQuery.data?.balance ?? 0;

  return (
    <div className="flex flex-col gap-8">
      <section className="balance-hero px-8 py-10">
        <p className="text-sm font-medium text-white/70">Available balance</p>
        <p className="number-display mt-3 text-5xl font-normal tracking-tight text-white sm:text-6xl">
          {formatPoints(balance)}
          <span className="ml-3 text-xl font-normal text-white/60">pts</span>
        </p>
        <div className="mt-8">
          <Link href="/redeem" className={cn(buttonVariants())}>
            Redeem rewards
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 className="text-2xl tracking-tight">Activity</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Points earned and rewards redeemed.
            </p>
          </div>
        </div>

        {transactions.length === 0 ? (
          <div className="rounded-3xl border border-border px-6 py-10 text-center text-sm text-muted-foreground">
            No transactions yet. Partner activity will show up here as credits.
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {grouped.map((group) => {
              const dayTotal = group.items.reduce(
                (sum, item) =>
                  item.type === "CREDIT" ? sum + item.points : sum - item.points,
                0,
              );

              return (
                <div key={group.key}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 px-1">
                    <h3 className="text-sm font-semibold text-foreground">{group.heading}</h3>
                    <p
                      className={cn(
                        "number-display text-sm",
                        dayTotal > 0 && "text-success",
                        dayTotal < 0 && "text-destructive",
                        dayTotal === 0 && "text-muted-foreground",
                      )}
                    >
                      {dayTotal > 0 ? "+" : dayTotal < 0 ? "−" : ""}
                      {formatPoints(Math.abs(dayTotal))} pts
                    </p>
                  </div>
                  <div className="rounded-3xl border border-border px-4">
                    {group.items.map((transaction) => (
                      <TransactionRow key={transaction.id} transaction={transaction} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {hasNextPage ? (
          <div ref={loadMoreRef} className="flex justify-center py-4" aria-hidden={!isFetchingNextPage}>
            <p className="text-sm text-muted-foreground">
              {isFetchingNextPage ? "Loading more..." : "Scroll for more"}
            </p>
          </div>
        ) : null}
      </section>
    </div>
  );
}
