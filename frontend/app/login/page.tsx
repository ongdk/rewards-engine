import { LoginForm } from "@/components/auth/login-form";
import { AppShell } from "@/components/layout/app-shell";

export default function LoginPage() {
  return (
    <AppShell variant="auth">
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl items-center justify-center px-6 py-12">
        <LoginForm />
      </main>
    </AppShell>
  );
}
