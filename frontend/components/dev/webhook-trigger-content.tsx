"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useTripComWebhookMutation,
  useUberWebhookMutation,
} from "@/hooks/use-webhooks";
import { getErrorMessage } from "@/lib/api-errors";
import type { ActivityWebhookResponse, CreditResult } from "@/lib/api";
import { cn, formatPoints } from "@/lib/utils";

type PartnerId = "trip-com" | "uber";

const DEMO_USERS = [
  { name: "ada", tripCom: "TC-88231", uber: "rider_789" },
  { name: "grace", tripCom: "TC-99102", uber: "rider_456" },
  { name: "alan", tripCom: "TC-10442", uber: "rider_104" },
  { name: "katherine", tripCom: "TC-21553", uber: "rider_215" },
  { name: "margaret", tripCom: "TC-32664", uber: "rider_326" },
] as const;

const TRIP_COM_EVENTS = [
  "HOTEL_BOOKING_CONFIRMED",
  "FLIGHT_BOOKING_CONFIRMED",
] as const;

const UBER_EVENTS = ["rides.trip_completed", "eats.order_completed"] as const;

function newBookingRef() {
  return `T${Date.now()}`;
}

function newEventId() {
  return `evt_${Date.now()}`;
}

function ResultList({ results }: { results: CreditResult[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {results.map((result) => {
        const isCredited = result.status === "credited";
        return (
          <li
            key={`${result.activity.partnerId}-${result.activity.idempotencyKey}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted px-4 py-3"
          >
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <Badge variant={isCredited ? "default" : "secondary"}>
                  {result.status}
                </Badge>
                <span className="text-sm font-medium">{result.activity.activityType}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                {result.activity.idempotencyKey} · user {result.activity.userId.slice(0, 8)}…
              </p>
              {!isCredited ? (
                <p className="text-xs text-muted-foreground">
                  Idempotency key already used — no new points awarded.
                </p>
              ) : null}
            </div>
            <span
              className={cn(
                "number-display text-lg font-medium",
                !isCredited && "text-muted-foreground",
              )}
            >
              {isCredited
                ? `+${formatPoints(result.activity.pointsAwarded)} pts`
                : "0 new pts"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function responseSummary(results: CreditResult[]) {
  const credited = results.filter((r) => r.status === "credited");
  const duplicates = results.filter((r) => r.status === "duplicate");

  if (credited.length > 0 && duplicates.length === 0) {
    const total = credited.reduce((sum, r) => sum + r.activity.pointsAwarded, 0);
    return `Credited · +${formatPoints(total)} pts`;
  }
  if (duplicates.length > 0 && credited.length === 0) {
    return "Duplicate · no new credit";
  }
  if (credited.length > 0 && duplicates.length > 0) {
    const total = credited.reduce((sum, r) => sum + r.activity.pointsAwarded, 0);
    return `Mixed · ${credited.length} credited (+${formatPoints(total)} pts), ${duplicates.length} duplicate`;
  }
  return "No results";
}

function hasCreditedResult(results: CreditResult[]) {
  return results.some((r) => r.status === "credited");
}

export function WebhookTriggerContent() {
  const tripComMutation = useTripComWebhookMutation();
  const uberMutation = useUberWebhookMutation();

  const [partner, setPartner] = useState<PartnerId>("trip-com");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<{
    status: number;
    data: ActivityWebhookResponse;
  } | null>(null);

  const [bookingRef, setBookingRef] = useState(newBookingRef);
  const [memberCode, setMemberCode] = useState<string>(DEMO_USERS[0].tripCom);
  const [tripEventCode, setTripEventCode] =
    useState<(typeof TRIP_COM_EVENTS)[number]>("HOTEL_BOOKING_CONFIRMED");
  const [tripAmount, setTripAmount] = useState("450");
  const [nights, setNights] = useState("3");

  const [eventId, setEventId] = useState(newEventId);
  const [riderId, setRiderId] = useState<string>(DEMO_USERS[0].uber);
  const [uberEventType, setUberEventType] =
    useState<(typeof UBER_EVENTS)[number]>("rides.trip_completed");
  const [uberFareDollars, setUberFareDollars] = useState("25.50");

  const isPending = tripComMutation.isPending || uberMutation.isPending;

  const selectedDemoUser = DEMO_USERS.find((user) =>
    partner === "trip-com" ? user.tripCom === memberCode : user.uber === riderId,
  )?.name;

  const applyDemoUser = (name: (typeof DEMO_USERS)[number]["name"]) => {
    const user = DEMO_USERS.find((item) => item.name === name);
    if (!user) return;
    setMemberCode(user.tripCom);
    setRiderId(user.uber);
  };

  const onSubmitTripCom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setLastResponse(null);

    const totalAmount = Number(tripAmount);
    const nightsValue = Number(nights);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      setErrorMessage("Booking amount must be a positive number.");
      return;
    }

    try {
      const result = await tripComMutation.mutateAsync({
        booking_ref: bookingRef,
        member_code: memberCode,
        event_code: tripEventCode,
        timestamp: new Date().toISOString(),
        booking: {
          total_amount: totalAmount,
          currency: "USD",
          ...(Number.isFinite(nightsValue) && nightsValue > 0
            ? { nights: Math.floor(nightsValue) }
            : {}),
        },
      });
      setLastResponse(result);
      const credited = hasCreditedResult(result.data.results);
      if (credited) {
        const points = result.data.results
          .filter((r) => r.status === "credited")
          .reduce((sum, r) => sum + r.activity.pointsAwarded, 0);
        toast.success("Points credited", {
          description: `+${formatPoints(points)} pts via Trip.com`,
        });
      } else {
        toast.message("Duplicate webhook", {
          description: "No new credit — idempotency key already used.",
        });
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Trip.com webhook failed"));
    }
  };

  const onSubmitUber = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setLastResponse(null);

    const dollars = Number(uberFareDollars);
    if (!Number.isFinite(dollars) || dollars < 0) {
      setErrorMessage("Fare amount must be a non-negative number.");
      return;
    }

    try {
      const result = await uberMutation.mutateAsync({
        event_id: eventId,
        event_type: uberEventType,
        created: Math.floor(Date.now() / 1000),
        data: {
          rider_id: riderId,
          fare: {
            amount: Math.round(dollars * 100),
            currency_code: "USD",
          },
        },
      });
      setLastResponse(result);
      const credited = hasCreditedResult(result.data.results);
      if (credited) {
        const points = result.data.results
          .filter((r) => r.status === "credited")
          .reduce((sum, r) => sum + r.activity.pointsAwarded, 0);
        toast.success("Points credited", {
          description: `+${formatPoints(points)} pts via Uber`,
        });
      } else {
        toast.message("Duplicate webhook", {
          description: "No new credit — idempotency key already used.",
        });
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Uber webhook failed"));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Developer</p>
        <h1 className="text-[2rem] leading-tight tracking-[-0.03em]">Trigger webhooks</h1>
        <p className="text-sm text-muted-foreground">
          Simulate partner activity POSTs to credit points. Uses seeded{" "}
          <code className="text-foreground">partner_user_maps</code> — no JWT required.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Demo users</p>
        <div className="flex flex-wrap gap-2">
          {DEMO_USERS.map((user) => {
            const isSelected = selectedDemoUser === user.name;
            return (
              <button
                key={user.name}
                type="button"
                onClick={() => applyDemoUser(user.name)}
                aria-pressed={isSelected}
                className={cn(
                  buttonVariants({
                    variant: isSelected ? "default" : "secondary",
                    size: "sm",
                  }),
                  "font-normal",
                )}
              >
                {user.name}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          Fills Trip.com <code className="text-foreground">member_code</code> / Uber{" "}
          <code className="text-foreground">rider_id</code> for that user.
        </p>
      </div>

      <div className="flex gap-1 rounded-2xl bg-muted p-1">
        {(["trip-com", "uber"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setPartner(id);
              setErrorMessage(null);
            }}
            className={cn(
              "flex-1 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              partner === id
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {id === "trip-com" ? "Trip.com" : "Uber"}
          </button>
        ))}
      </div>

      {partner === "trip-com" ? (
        <Card>
          <CardHeader>
            <CardTitle>Trip.com activity</CardTitle>
            <CardDescription>
              POST /webhooks/partners/trip-com/activity · idempotent on booking_ref
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={onSubmitTripCom}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="booking_ref">Booking ref</Label>
                <div className="flex gap-2">
                  <Input
                    id="booking_ref"
                    value={bookingRef}
                    onChange={(e) => setBookingRef(e.target.value)}
                    required
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setBookingRef(newBookingRef())}
                  >
                    New id
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Re-send with the same ref to test idempotency. Use New id for a fresh credit.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="member_code">Member code</Label>
                <Input
                  id="member_code"
                  value={memberCode}
                  onChange={(e) => setMemberCode(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="event_code">Event code</Label>
                <select
                  id="event_code"
                  value={tripEventCode}
                  onChange={(e) =>
                    setTripEventCode(e.target.value as (typeof TRIP_COM_EVENTS)[number])
                  }
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {TRIP_COM_EVENTS.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="trip_amount">Amount (USD)</Label>
                  <Input
                    id="trip_amount"
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={tripAmount}
                    onChange={(e) => setTripAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="nights">Nights (optional)</Label>
                  <Input
                    id="nights"
                    type="number"
                    min={1}
                    step={1}
                    value={nights}
                    onChange={(e) => setNights(e.target.value)}
                  />
                </div>
              </div>
              {errorMessage ? (
                <Alert variant="destructive">
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" disabled={isPending} className="w-full">
                {isPending ? "Sending..." : "Send Trip.com webhook"}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Uber activity</CardTitle>
            <CardDescription>
              POST /webhooks/partners/uber/activity · idempotent on event_id
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form className="flex flex-col gap-4" onSubmit={onSubmitUber}>
              <div className="flex flex-col gap-2">
                <Label htmlFor="event_id">Event id</Label>
                <div className="flex gap-2">
                  <Input
                    id="event_id"
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    required
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setEventId(newEventId())}
                  >
                    New id
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Re-send with the same id to test idempotency. Use New id for a fresh credit.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="rider_id">Rider id</Label>
                <Input
                  id="rider_id"
                  value={riderId}
                  onChange={(e) => setRiderId(e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="event_type">Event type</Label>
                <select
                  id="event_type"
                  value={uberEventType}
                  onChange={(e) =>
                    setUberEventType(e.target.value as (typeof UBER_EVENTS)[number])
                  }
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 py-1 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/50"
                >
                  {UBER_EVENTS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="uber_fare">Fare (USD)</Label>
                <Input
                  id="uber_fare"
                  type="number"
                  min={0}
                  step="0.01"
                  value={uberFareDollars}
                  onChange={(e) => setUberFareDollars(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Sent as cents to the API (e.g. 25.50 → 2550).
                </p>
              </div>
              {errorMessage ? (
                <Alert variant="destructive">
                  <AlertDescription>{errorMessage}</AlertDescription>
                </Alert>
              ) : null}
              <Button type="submit" disabled={isPending} className="w-full">
                {isPending ? "Sending..." : "Send Uber webhook"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {lastResponse ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Response</CardTitle>
            <CardDescription>
              HTTP {lastResponse.status} · {responseSummary(lastResponse.data.results)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResultList results={lastResponse.data.results} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
