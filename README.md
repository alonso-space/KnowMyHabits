# KnowMyHabits

Personal habit tracker: log workouts and sleep (with averages and charts) and keep daily streaks. Users sign in with a username and password, and every account only sees its own data.

The day-to-day commands (Docker, backups, restore, deployment) are collected in the manual in `kmhmanual/`, published at https://alonso-space.github.io/KnowMyHabits/.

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
3. Open `https://localhost` (add `:HTTPS_PORT` if you set one in `.env`).

Caddy provides HTTPS automatically. On local `localhost`, the certificate is issued by Caddy's local CA and may need the CA root installed/trusted in your browser/OS. For public deployment, set `DOMAIN` to your real domain, point its DNS A/AAAA records to the host, and make ports 80 and 443 reachable from the Internet before starting Caddy. Caddy will request and renew publicly trusted certificates automatically.

Useful commands:

```bash
docker compose logs -f
docker compose ps
docker compose down
```

`docker compose down` preserves database contents in the named volume. **Do not use `docker compose down -v` unless you intend to delete the persistent database and Caddy data.**

The API initializes the PostgreSQL schema and creates the initial owner only when no users exist. It does not overwrite existing accounts. Sessions are stored in PostgreSQL, not process memory.

## Deploy on a LAN

To reach the app from other devices on your local network (phone, another PC):

1. Give the host a fixed IP by reserving it in your router (DHCP reservation). You can check the current one with `hostname -I`.
2. In `.env`, set `DOMAIN` to that IP, e.g. `DOMAIN=192.168.1.50`. Keep `COOKIE_SECURE=true`: the session cookie only travels over HTTPS. If ports 80 and 443 are busy, set `HTTP_PORT` and `HTTPS_PORT` and always open the `https://` URL with its port, because the automatic HTTP to HTTPS redirect points to the default HTTPS port.
3. Start the stack with `docker compose up -d --build`.
4. From any device on the same network, open `https://192.168.1.50` (add `:HTTPS_PORT` if you set one).

For a private IP, Caddy signs the certificate with its own local CA, so the browser shows a warning the first time. You can accept it, or remove it for good by installing Caddy's root certificate on each device:

```bash
docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt
```

Share only `caddy-root.crt`. The CA's private key stays in the `caddy_data` volume and must never leave it.

Notes:

- If the page does not load from another device, check that the router has no "client isolation" or guest network enabled.
- The host must not suspend, or the app goes offline.
- Set `GUEST_REGISTER=false` once your accounts exist, otherwise anyone on the network can register.
- Do not add `tls internal` to the `Caddyfile`: it would force the local CA and break public deployment. To go public later, only change `DOMAIN` as described above.

## Rootless Docker

Optional notes for hosts running Docker in rootless mode. A standard (rootful) Docker install needs none of this.

- Ports below 1024 are not allowed by default. Set `HTTP_PORT` and `HTTPS_PORT` in `.env` (for example `8090` and `8453`) and open the `https://` URL with its port.
- Rate limiting relies on the client IP. To keep real client IPs (Docker 29.5 or newer), add `"userland-proxy": false` to `~/.config/docker/daemon.json`, keeping any settings already there, and run `systemctl --user restart docker`.
- The real IP is preserved for TCP only, not UDP (HTTP/3). If you need it for every request, remove the `443/udp` port from `docker-compose.yml`.

## Development without Docker

Run PostgreSQL separately and configure `.env`. `.env.example` is set up for Docker (`DB_HOST=db`); without Docker use `DB_HOST=localhost`. Then in `backend/` install dependencies and run `npm run dev` (the API creates the schema and the owner on startup). In another terminal, in `frontend/`, run `npm install` and `npm run dev`. Vite proxies API paths to `localhost:APP_PORT` (read from the root `.env`).

On Android, the Termux section of the manual walks through the whole setup (Postgres, `.env`, API and Vite) with no Termux-specific code, so the Docker setup is unaffected.

Backend checks, from `backend/`: `npx tsc` for types and `npm test` for the tests.

## API

- `GET /health`
- `POST /auth/register` (controlled by `GUEST_REGISTER`)
- `POST /auth/login`
- `POST /auth/logout`
- `GET /auth/me` (the current user's id, role and whether the account is banned)
- `GET /account/export` (downloads all of the user's data as JSON, without the password hash)
- `POST /account/import` (body `{ "password": "...", "data": <exported JSON> }`, up to 20 MB; replaces all of the user's habit data and wallets in one transaction; files with `format_version` 1 leave wallets and tags untouched)
- `DELETE /account` (body `{ "password": "..." }`; deletes the account and all its data, and closes its other sessions; the owner cannot be deleted)
- `GET`, `POST /wallets` (body `{ "name", "currency": "CLP" | "USD" | "EUR" }`), `DELETE /wallets/:id_wallet`, `GET`, `POST /wallets/tags`, `PUT`, `DELETE /wallets/tags/:id_tag` (body `{ "name", "color": "#RRGGBB" }`)
- `GET`, `POST /wallets/:id_wallet/transactions`, `DELETE /wallets/:id_wallet/transactions/:id_transaction` (`amount` is an integer in the minor unit: pesos or cents)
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
- `GET /admin/users` (owner and admins; each user comes with `can_ban`, `can_delete` and `can_set_role`: what the caller may do with them)
- `POST /admin/users` (owner only; body `{ "username": "...", "password": "..." }`; always creates a member)
- `POST /admin/users/:id_user/ban`, `POST /admin/users/:id_user/unban`
- `PUT /admin/users/:id_user/role` (owner only; body `{ "role": "admin" | "member", "trusted": false }`)
- `DELETE /admin/users/:id_user` (body `{ "password": "..." }`, the caller’s own password)

Workouts and sleep logs are scoped to the authenticated user.

## Roles and the admin panel

There is exactly one owner. It is created on the first start from `OWNER_USER` and `OWNER_PASSWORD`, a unique index in `schema.sql` forbids a second one, and no endpoint assigns that role. The owner and the admins see the **Admin** tab:

- **Owner**: creates users, promotes members to admin (optionally *trusted*), bans, unbans and deletes any admin or member. It cannot be banned or deleted, not even by itself.
- **Admin**: bans and unbans members.
- **Trusted admin**: the same, and also deletes members that are already banned.

A banned user can still log in, but only to download their data or delete their account. Admins cannot lift a ban set by the owner. Deleting a user asks for the caller's password.

With `GUEST_REGISTER=false` the owner creates every new account from this tab. Who may act on whom is decided only in `backend/src/utils/permissions.ts`; the API enforces it on every action, and the interface just shows the buttons the API says are allowed.
