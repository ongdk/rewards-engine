import { AuthGuard } from "@/components/auth/auth-guard";
import { HomePageContent } from "@/components/home/home-page-content";
import { AppShell } from "@/components/layout/app-shell";

export default function HomePage() {
  return (
    <AppShell>
      <AuthGuard>
        <main className="mx-auto w-full max-w-5xl px-6 py-10">
          <HomePageContent />
        </main>
      </AuthGuard>
    </AppShell>
  );
}
