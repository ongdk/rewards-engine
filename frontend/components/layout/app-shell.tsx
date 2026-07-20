"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GiftIcon, LogOutIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useLogout, useStoredUser } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

type AppShellProps = {
  children: React.ReactNode;
  variant?: "app" | "auth";
};

export function AppShell({ children, variant = "app" }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const user = useStoredUser();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5 text-foreground">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <GiftIcon className="size-3.5" />
            </span>
            <span className="font-heading text-sm font-semibold tracking-tight">Rewards</span>
          </Link>

          {variant === "app" ? (
            <nav className="flex items-center gap-1 sm:gap-2">
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  pathname === "/" && "bg-muted text-foreground",
                )}
              >
                Home
              </Link>
              <Link
                href="/redeem"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  pathname.startsWith("/redeem") && "bg-muted text-foreground",
                )}
              >
                Redeem
              </Link>
              <Link
                href="/dev/webhooks"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  pathname.startsWith("/dev") && "bg-muted text-foreground",
                )}
              >
                Dev
              </Link>
              {user ? (
                <span className="ml-1 hidden text-sm text-muted-foreground sm:inline">{user.name}</span>
              ) : null}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  logout();
                  router.replace("/login");
                }}
              >
                <LogOutIcon data-icon="inline-start" />
                Logout
              </Button>
            </nav>
          ) : (
            <nav className="flex items-center gap-2">
              {pathname === "/login" ? (
                <Link
                  href="/register"
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                >
                  Create account
                </Link>
              ) : (
                <Link
                  href="/login"
                  className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
                >
                  Sign in
                </Link>
              )}
            </nav>
          )}
        </div>
      </header>

      {children}
    </div>
  );
}
