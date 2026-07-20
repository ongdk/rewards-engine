import type { Transaction } from "@/lib/api";

export function formatPartnerName(partnerId: string | null | undefined) {
  if (!partnerId) return "Partner";
  switch (partnerId) {
    case "uber":
      return "Uber";
    case "trip-com":
      return "Trip.com";
    default:
      return partnerId
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
  }
}

export function formatActivityType(activityType: string | null | undefined) {
  if (!activityType) return "Activity";
  return activityType.charAt(0).toUpperCase() + activityType.slice(1);
}

export function getTransactionTitle(transaction: Pick<Transaction, "reason">) {
  switch (transaction.reason) {
    case "ACTIVITY":
      return "Points earned";
    case "REDEMPTION":
      return "Reward redeemed";
    case "ADJUSTMENT":
      return "Balance adjustment";
  }
}

export function getTransactionSubtitle(transaction: Transaction) {
  switch (transaction.reason) {
    case "ACTIVITY":
      return formatPartnerName(transaction.activityEvent?.partnerId);
    case "REDEMPTION": {
      const name = transaction.redemption?.reward?.name ?? "Reward";
      const quantity = transaction.redemption?.quantity ?? 1;
      return `${name} × ${quantity}`;
    }
    case "ADJUSTMENT":
      return "Manual adjustment";
  }
}

export function getPurchaseMeta(canonicalPayload: unknown): {
  amountCents: number | null;
  currency: string | null;
} {
  if (!canonicalPayload || typeof canonicalPayload !== "object") {
    return { amountCents: null, currency: null };
  }

  const metadata = (canonicalPayload as { metadata?: unknown }).metadata;
  if (!metadata || typeof metadata !== "object") {
    return { amountCents: null, currency: null };
  }

  const amountCents =
    "amountCents" in metadata && typeof metadata.amountCents === "number"
      ? metadata.amountCents
      : null;
  const currency =
    "currency" in metadata && typeof metadata.currency === "string"
      ? metadata.currency
      : null;

  return { amountCents, currency };
}

export function formatMoneyCents(amountCents: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-HK", {
      style: "currency",
      currency,
    }).format(amountCents / 100);
  } catch {
    return `${(amountCents / 100).toFixed(2)} ${currency}`;
  }
}

export function formatDayHeading(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(date, today)) {
    return `Today, ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date)}`;
  }
  if (sameDay(date, yesterday)) {
    return `Yesterday, ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(date)}`;
  }

  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  }).format(date);
}

export function dayKey(isoDate: string) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
