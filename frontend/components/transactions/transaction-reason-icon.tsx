import { ArrowDownLeftIcon, ArrowLeftRightIcon, GiftIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type TransactionReason = "ACTIVITY" | "REDEMPTION" | "ADJUSTMENT";

const iconByReason = {
  ACTIVITY: ArrowDownLeftIcon,
  REDEMPTION: GiftIcon,
  ADJUSTMENT: ArrowLeftRightIcon,
} as const;

type TransactionReasonIconProps = {
  reason: TransactionReason;
  size?: "sm" | "lg";
  className?: string;
};

export function TransactionReasonIcon({
  reason,
  size = "sm",
  className,
}: TransactionReasonIconProps) {
  const Icon = iconByReason[reason];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full",
        size === "sm" ? "size-11" : "size-20",
        reason === "ACTIVITY" && "bg-[color-mix(in_srgb,var(--success)_14%,white)] text-success",
        reason === "REDEMPTION" && "bg-surface-strong text-foreground",
        reason === "ADJUSTMENT" && "bg-surface-strong text-muted-foreground",
        className,
      )}
    >
      <Icon className={size === "sm" ? "size-5" : "size-8"} strokeWidth={2} />
    </span>
  );
}
