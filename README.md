# KnowMyHabits

Personal workout and habit tracker. Current MVP includes user authentication and workout CRUD.

## Run with Docker Compose

1. Copy the environment template and edit credentials:
   ```bash
   cp .env.example .env
   openssl rand -hex 32
   ```
   Paste the generated value into `SESSION_SECRET`, and replace the database and owner passwords.
2. Start the stack:
   ```bash
   docker compose up -d --build
   ```
3. Open `https://localhost`.

Caddy provides HTTPS automatically. On local `localhost`, the certificate is issued by Caddy's local CA and may need the CA root installed/trusted in your browser/OS. For public deployment, set `DOMAIN` to your real domain, point its DNS A/AAAA records to the host, and make ports 80 and 443 reachable from the Internet before starting Caddy. Caddy will request and renew publicly trusted certificates automatically.

Useful commands:

```bash
docker compose logs -f
docker compose ps
docker compose down
```

`docker compose down` preserves database contents in the named volume. **Do not use `docker compose down -v` unless you intend to delete the persistent database and Caddy data.**

The API initializes the PostgreSQL schema and creates the initial owner only when no users exist. It does not overwrite existing accounts. Sessions are stored in PostgreSQL, not process memory.

## Development without Docker

Run PostgreSQL separately, configure `.env`, then in `backend/` install dependencies and run `npm run dev`. In another terminal, in `frontend/`, run `npm install` and `npm run dev`. Vite proxies API paths to `localhost:3000`.

## API

- `GET /health`
- `POST /auth/register` (controlled by `GUEST_REGISTER`)
- `POST /auth/login`
- `POST /auth/logout`
- `GET /workouts`
- `POST /workouts`
- `GET /workouts/stats?from=AAAA-MM-DD`
- `GET`, `PUT`, `DELETE /workouts/:id_workout`
- `GET /sleep`, `POST /sleep` (una noche por fecha: repetir la fecha la corrige)
- `GET /sleep/stats?from=AAAA-MM-DD`
- `DELETE /sleep/:id_sleep_log`
- `GET /streaks?today=AAAA-MM-DD`, `POST /streaks`
- `POST /streaks/:id_streak/light`, `POST /streaks/:id_streak/extinguish` (cuerpo `{ "today": "AAAA-MM-DD" }`)
- `PUT /streaks/:id_streak` (nombre, descripción, meta y color; incluye `today`), `DELETE /streaks/:id_streak`

Workouts and sleep logs are scoped to the authenticated user.
