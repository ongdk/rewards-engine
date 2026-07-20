import { RegisterForm } from "@/components/auth/register-form";
import { AppShell } from "@/components/layout/app-shell";

export default function RegisterPage() {
  return (
    <AppShell variant="auth">
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-5xl items-center justify-center px-6 py-12">
        <RegisterForm />
      </main>
    </AppShell>
  );
}
