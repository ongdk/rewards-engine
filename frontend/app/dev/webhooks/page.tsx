import { AppShell } from "@/components/layout/app-shell";
import { WebhookTriggerContent } from "@/components/dev/webhook-trigger-content";

export default function DevWebhooksPage() {
  return (
    <AppShell>
      <main className="mx-auto w-full max-w-5xl px-6 py-10">
        <WebhookTriggerContent />
      </main>
    </AppShell>
  );
}
