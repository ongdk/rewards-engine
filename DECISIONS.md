# Decisions

## Adapters vs one schema

Partners won’t share a payload shape (Trip.com nested booking vs Uber event envelope). We use **one route** (`POST /webhooks/partners/:partnerId/activity`) and **per-partner adapters** that normalize into a shared `CanonicalActivity`. Credit/ledger logic stays partner-agnostic; onboarding a partner = new adapter, not a forked core.

## Ledger vs balance column

Balance is **Σ credits − Σ debits** over an append-only ledger. History explains the number; we don’t trust a lone mutable balance. Activity events and redemptions are separate facts; ledger rows link 1:1 via unique FKs.

## Idempotency

Uniqueness is **`(partnerId, idempotencyKey)`** — keys aren’t globally unique across partners. Duplicate delivery returns `200` with `status: duplicate`. Concurrent inserts race on the unique index and resolve the same way.

## Users & identity

Partners send **external ids** (`member_code`, `rider_id`); we map via `partner_user_maps`. Unmapped users → `404` (no create-on-first-activity). Users authenticate to the UI with JWT; webhooks are intentionally open for the local demo.

## Edges handled

| Edge                             | Approach                                         |
| -------------------------------- | ------------------------------------------------ |
| Duplicate / raced webhooks       | Unique index + duplicate response                |
| Insufficient redeem              | `409`, no ledger/redemption writes               |
| Concurrent double-spend          | `SELECT … FOR UPDATE` on the user row            |
| Invalid partner payload          | Adapter rejects with `400` before credit runs    |
| Adapter produced bad data        | Shared credit path re-checks the canonical shape |
| Unknown event type / zero points | `400` / `422` with clear codes                   |

## Stack

Express + Drizzle/Postgres + Next.js. Optimized for a typed, runnable slice in a few hours — OpenAPI → frontend client, Docker Compose for one-command demo.

## What I’d harden next

1. **Partner webhook auth** (API key / HMAC per adapter) — highest risk while ingest is public
2. **Partner identity onboarding** — signup only creates a user; linking `partner_user_maps` (or a UI to attach Trip.com / Uber external ids) so self-serve accounts can receive credits
3. **Redeem idempotency key** — client retries after a lost `201` can double-debit
4. **Reversals** — voided bookings → reversing ledger entry (reason `ADJUSTMENT` already exists)
5. **Cached `users.balance`** — denormalized column updated in the same TX as ledger writes when per-user history gets large (ledger stays source of truth)
