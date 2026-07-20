# Rewards Engine — Backend

TypeScript / Express API with Drizzle ORM (PostgreSQL). Ships **activity webhooks** (partner ingest → adapters → canonical model → idempotent ledger credit) and authenticated **balance / transaction history** APIs.

## Prerequisites

- Node.js 22+ and [Yarn Classic](https://classic.yarnpkg.com/)
- PostgreSQL 16+ **or** Docker / Docker Compose

## Quick start (Docker — recommended)

Runs API + Postgres together:

```bash
cd backend
docker compose up --build
```

- API: [http://localhost:4001](http://localhost:4001)
- Swagger UI: [http://localhost:4001/api-docs](http://localhost:4001/api-docs)
- OpenAPI JSON: [http://localhost:4001/openapi.json](http://localhost:4001/openapi.json)
- Postgres: `localhost:4002` (`rewards` / `rewards` / db `rewards`)
- Data persisted in the `pgdata` Docker volume

```bash
docker compose up --build -d
docker compose logs -f api
docker compose down          # keep DB volume
docker compose down -v       # wipe DB
```

## Quick start (local API + Docker Postgres)

```bash
cd backend
docker compose up -d db
cp .env.example .env
yarn install
yarn db:migrate   # apply migrations (also runs automatically on API boot)
yarn start
```

`DATABASE_URL` is loaded from `.env` via [dotenv](https://orm.drizzle.team/docs/get-started/postgresql-new) (same pattern as the Drizzle Postgres guide).

| Script             | Purpose                                               |
| ------------------ | ----------------------------------------------------- |
| `yarn start`       | Run API (applies migrations + seed on boot)           |
| `yarn dev`         | Same with file watch                                  |
| `yarn db:generate` | `drizzle-kit generate` — SQL migrations from schema   |
| `yarn db:migrate`  | `drizzle-kit migrate` — apply migrations              |
| `yarn db:push`     | `drizzle-kit push` — push schema directly (local/dev) |
| `yarn db:studio`   | Drizzle Studio                                        |
| `yarn typecheck`   | `tsc --noEmit`                                        |
| `yarn docker:up`   | `docker compose up --build`                           |
| `yarn docker:down` | `docker compose down`                                 |
| `yarn openapi:export` | Write OpenAPI 3 spec to `openapi.json`               |

OpenAPI is generated from Zod schemas via `@asteasolutions/zod-to-openapi` (same pattern as the todo-list project): Drizzle tables → `createSelectSchema` in `src/lib/drizzle-zod.ts`, request schemas in `src/schemas/`, responses in `src/openapi/models.ts`, paths in `src/openapi/paths.ts`.

### Seed data

On boot the API seeds:

| User | Display name | Trip.com `member_code` | Uber `rider_id` |
| ---- | ------------ | ---------------------- | --------------- |
| ada  | ada          | `TC-88231`             | `rider_789`     |
| grace| grace        | `TC-99102`             | `rider_456`     |

## Activity webhooks

```
Partner HTTP request
  → route by partnerId
  → PartnerAdapter.parse(raw) → CanonicalActivity[]
  → validate canonical
  → creditPoints (idempotent on partnerId + idempotencyKey)
```

| Partner    | Endpoint                                      | Payload shape                          |
| ---------- | --------------------------------------------- | -------------------------------------- |
| `trip-com` | `POST /webhooks/partners/trip-com/activity`   | Trip.com booking events                |
| `uber`     | `POST /webhooks/partners/uber/activity`       | Uber ride/eats completion events       |

List registered partners: `GET /webhooks/partners`  
Health: `GET /health`

### Points rules (current)

Rules are **per partner** (same activity type can award differently):

| Partner    | `signup` | `referral` | `purchase`                         |
| ---------- | -------- | ---------- | ---------------------------------- |
| `trip-com` | 200      | 100        | 50 + ⌊amountCents / 50⌋ (2 pts/$1) |
| `uber`     | 50       | 25         | 5 + ⌊amountCents / 100⌋ (1 pt/$1)  |

Trip.com maps `HOTEL_BOOKING_CONFIRMED` / `FLIGHT_BOOKING_CONFIRMED` → `purchase`. Uber maps `rides.trip_completed` / `eats.order_completed` → `purchase`. Amount comes from `booking.total_amount` (Trip.com) or `data.fare.amount` (Uber, cents).

### Example: Trip.com partner

```bash
curl -s -X POST http://localhost:4001/webhooks/partners/trip-com/activity \
  -H 'Content-Type: application/json' \
  -d '{
    "booking_ref": "T12345678",
    "member_code": "TC-88231",
    "event_code": "HOTEL_BOOKING_CONFIRMED",
    "timestamp": "2026-07-20T03:00:00Z",
    "booking": { "total_amount": 450, "currency": "USD", "nights": 3 }
  }'
```

First call → `201` with `"status": "credited"`. Resend the same body → `200` with `"status": "duplicate"` (no double credit).

### Example: Uber partner

```bash
curl -s -X POST http://localhost:4001/webhooks/partners/uber/activity \
  -H 'Content-Type: application/json' \
  -d '{
    "event_id": "evt_abc123",
    "event_type": "rides.trip_completed",
    "created": 1721444400,
    "data": {
      "rider_id": "rider_789",
      "fare": { "amount": 2550, "currency_code": "USD" }
    }
  }'
```

Both partners resolve external user ids via `partner_user_maps`. Unknown external ids return `404`.

## Balance & history (authenticated)

Login (or signup) to get a JWT, then call user endpoints with `Authorization: Bearer <token>`. The authenticated user is taken from the token.

```bash
TOKEN=$(curl -s -X POST http://localhost:4001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"name":"ada","password":"password"}' | jq -r .token)

curl -s http://localhost:4001/users/balance \
  -H "Authorization: Bearer $TOKEN"

curl -s "http://localhost:4001/users/transactions?limit=20&offset=0" \
  -H "Authorization: Bearer $TOKEN"
```

Balance is Σ ledger credits − Σ debits. Transactions are newest-first; activity credits include `partnerId` when available.

## Rewards & redemption

Catalog (no auth): `GET /rewards`

| Reward | Cost |
| ------ | ---- |
| Starbucks Coffee Voucher | 100 |
| Uber $5 Ride Credit | 500 |
| Trip.com $10 Travel Credit | 800 |
| Starbucks $10 Gift Card | 1000 |

Redeem (auth required). On success: ledger `DEBIT` + `redemptions` row. Concurrent redeems are serialized with `SELECT … FOR UPDATE` on the user row.

```bash
curl -s http://localhost:4001/rewards

curl -s -X POST http://localhost:4001/users/redemptions \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"rewardId":"<reward-uuid>","quantity":2}'
```

Insufficient balance → `409` (`INSUFFICIENT_BALANCE`) with balance unchanged. Cost checked is `costPoints × quantity`.

### Error examples

Invalid raw payload → `400` (`ADAPTER_PARSE_ERROR`):

```bash
curl -s -X POST http://localhost:4001/webhooks/partners/trip-com/activity \
  -H 'Content-Type: application/json' \
  -d '{"foo":"bar"}'
```

Unknown Trip.com member → `404` (`UNKNOWN_EXTERNAL_USER`):

```bash
curl -s -X POST http://localhost:4001/webhooks/partners/trip-com/activity \
  -H 'Content-Type: application/json' \
  -d '{
    "booking_ref": "T99999999",
    "member_code": "TC-MISSING",
    "event_code": "HOTEL_BOOKING_CONFIRMED",
    "timestamp": "2026-07-20T03:00:00Z",
    "booking": { "total_amount": 100, "currency": "USD" }
  }'
```

## Project layout

```
backend/
  src/
    adapters/     # per-partner parse → CanonicalActivity
    db/           # Drizzle schema + Postgres connection
    routes/       # webhook HTTP handlers
    services/     # shared credit path + points rules
    seed.ts
    index.ts
  drizzle/        # SQL migrations
  Dockerfile
  docker-compose.yml
```

## Design notes (activity ingest)

- **Canonical model + adapters** — partners keep their own payloads; one credit/ledger path.
- **Idempotency is `(partnerId, key)`** — keys are not globally unique across partners.
- **Ledger is source of truth** — each credit writes `activity_events` + a `CREDIT` ledger row in one transaction; each redeem writes `redemptions` + a `DEBIT` ledger row.
- **Users** — both demo partners require a seeded external-id map.
- **Redeem concurrency** — lock the user row in the redeem transaction so two simultaneous redeems cannot double-spend.

Not yet implemented: partner webhook auth, UI.
