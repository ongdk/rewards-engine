'use client';

import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { TransactionReasonIcon } from '@/components/transactions/transaction-reason-icon';
import { useTransactionFromList } from '@/hooks/use-rewards';
import { getErrorMessage } from '@/lib/api-errors';
import {
  formatActivityType,
  formatMoneyCents,
  formatPartnerName,
  getPurchaseMeta,
  getTransactionTitle,
} from '@/lib/transactions';
import { cn, formatDate, formatPoints } from '@/lib/utils';

type TransactionDetailContentProps = {
  transactionId: number;
};

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="max-w-[60%] text-right text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}

export function TransactionDetailContent({ transactionId }: TransactionDetailContentProps) {
  const { transaction, isLoading, error, hasLoadedList } = useTransactionFromList(transactionId);

  if (isLoading && !hasLoadedList) {
    return <Skeleton className="mx-auto h-96 w-full max-w-xl rounded-3xl" />;
  }

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <Alert variant="destructive">
          <AlertDescription>{getErrorMessage(error, 'Failed to load transactions')}</AlertDescription>
        </Alert>
        <Link href="/" className="text-sm text-primary hover:underline">
          Back to activity
        </Link>
      </div>
    );
  }

  if (!transaction) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        <Alert>
          <AlertDescription>
            This transaction isn&apos;t in the loaded activity list. Open it from Activity, or scroll the list to load
            more first.
          </AlertDescription>
        </Alert>
        <Link href="/" className="text-sm text-primary hover:underline">
          Back to activity
        </Link>
      </div>
    );
  }

  const isCredit = transaction.type === 'CREDIT';
  const title = getTransactionTitle(transaction);
  const activity = transaction.activityEvent;
  const redemption = transaction.redemption;
  const purchaseMeta = getPurchaseMeta(activity?.canonicalPayload);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
      <Link
        href="/"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeftIcon className="size-3.5" />
        Activity
      </Link>

      <div className="flex flex-col items-center text-center">
        <TransactionReasonIcon reason={transaction.reason} size="lg" />
        <h1 className="mt-5 text-2xl tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{formatDate(transaction.createdAt)}</p>
        <p
          className={cn(
            'number-display mt-4 text-5xl font-normal tracking-tight',
            isCredit ? 'text-success' : 'text-destructive',
          )}
        >
          {isCredit ? '+' : '−'}
          {formatPoints(transaction.points)}
          <span className="ml-2 text-lg text-muted-foreground">pts</span>
        </p>
      </div>

      <section className="rounded-3xl border border-border px-5 py-2">
        <p className="pt-3 text-sm font-semibold text-foreground">Details</p>

        {activity ? (
          <>
            <DetailRow label="Partner" value={formatPartnerName(activity.partnerId)} />
            <DetailRow label="Activity" value={formatActivityType(activity.activityType)} />
            <DetailRow label="Occurred" value={formatDate(activity.occurredAt)} />
            <DetailRow label="Reference" value={activity.idempotencyKey} />
            {purchaseMeta.amountCents != null && purchaseMeta.currency ? (
              <DetailRow label="Purchase" value={formatMoneyCents(purchaseMeta.amountCents, purchaseMeta.currency)} />
            ) : null}
          </>
        ) : null}

        {redemption ? (
          <>
            <DetailRow label="Reward" value={redemption.reward?.name ?? 'Reward'} />
            {redemption.reward?.description ? (
              <DetailRow label="Description" value={redemption.reward.description} />
            ) : null}
            <DetailRow label="Quantity" value={String(redemption.quantity)} />
            <DetailRow label="Points spent" value={formatPoints(redemption.pointsSpent)} />
            {redemption.reward?.costPoints != null ? (
              <DetailRow label="Unit cost" value={`${formatPoints(redemption.reward.costPoints)} pts`} />
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}
