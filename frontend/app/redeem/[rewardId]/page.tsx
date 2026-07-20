import { AuthGuard } from "@/components/auth/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { RedeemDetailContent } from "@/components/redeem/redeem-detail-content";

type RedeemDetailPageProps = {
  params: Promise<{ rewardId: string }>;
};

export default async function RedeemDetailPage({ params }: RedeemDetailPageProps) {
  const { rewardId } = await params;

  return (
    <AppShell>
      <AuthGuard>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <RedeemDetailContent rewardId={rewardId} />
        </main>
      </AuthGuard>
    </AppShell>
  );
}
