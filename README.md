# Rewards Engine

Mini rewards service: partner activity → points credit → balance / redeem / history, with a small Next.js UI.

Decision notes: [DECISIONS.md](./DECISIONS.md).

## Quick start

```bash
docker compose up --build -d
docker compose exec api yarn db:seed   # demo users, rewards, sample history
```

| Service | URL                                                              |
| ------- | ---------------------------------------------------------------- |
| UI      | [http://localhost:4000](http://localhost:4000)                   |
| API     | [http://localhost:4001](http://localhost:4001)                   |
| Swagger | [http://localhost:4001/api-docs](http://localhost:4001/api-docs) |

Demo users (password `password`): `ada`, `grace`.

**Dev webhook panel:** [http://localhost:4000/dev/webhooks](http://localhost:4000/dev/webhooks) — UI to fire Trip.com / Uber activity webhooks so you can earn points without curling the API.

```bash
docker compose down       # stop (keep DB)
docker compose down -v    # stop and wipe DB
```

## Local development

**API + Docker Postgres**

```bash
docker compose up -d db
cd backend
cp .env.example .env
yarn install
yarn db:migrate
yarn db:seed              # demo users, rewards, sample history
yarn start
```

**Frontend**

```bash
cd frontend
cp .env.example .env.local
yarn install
yarn dev
```
