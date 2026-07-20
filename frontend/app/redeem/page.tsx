import { AuthGuard } from "@/components/auth/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { RedeemListContent } from "@/components/redeem/redeem-list-content";

export default function RedeemPage() {
  return (
    <AppShell>
      <AuthGuard>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <RedeemListContent />
        </main>
      </AuthGuard>
    </AppShell>
  );
}
