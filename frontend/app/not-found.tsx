import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-3xl tracking-tight">Page not found</h1>
      <p className="text-sm text-muted-foreground">That route does not exist in the rewards app.</p>
      <Link href="/" className={cn(buttonVariants())}>
        Go home
      </Link>
    </main>
  );
}
