import { AuthGuard } from "@/components/auth/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { TransactionDetailContent } from "@/components/transactions/transaction-detail-content";

type TransactionDetailPageProps = {
  params: Promise<{ transactionId: string }>;
};

export default async function TransactionDetailPage({ params }: TransactionDetailPageProps) {
  const { transactionId } = await params;
  const id = Number(transactionId);

  return (
    <AppShell>
      <AuthGuard>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <TransactionDetailContent transactionId={Number.isFinite(id) ? id : 0} />
        </main>
      </AuthGuard>
    </AppShell>
  );
}
