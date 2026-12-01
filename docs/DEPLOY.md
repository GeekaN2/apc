# Deploy

APC serves `albion-profit-calculator.com` and `dev.albion-profit-calculator.com`
from the same build and API. The old Nuxt site and MongoDB API remain installed
on the server under root's pm2. The public domain still routes `/api/data`,
`/api/average_data` and `/api/transportations` to the old API for existing clients.
Everything of APC runs as the `gpt` user:

| Part          | Where                                                                 |
| ------------- | --------------------------------------------------------------------- |
| Code          | `~/apc` (main)                                                        |
| Node 24       | `~/.local/node` (glibc 2.17 build, Ubuntu 18.04 has glibc 2.27)       |
| Web           | `~/www/apc-dev/current`, served by nginx                              |
| API           | user service `apc-api` on 127.0.0.1:4100 (the old API has 4000)       |
| Ingest        | user service `apc-ingest`                                             |
| PostgreSQL 15 | local socket, port 5433, database `apc`, peer authentication as `gpt` |

## Once, as root

```bash
# PostgreSQL 15 from the PGDG archive: Ubuntu 18.04 itself has only 10
echo "deb https://apt-archive.postgresql.org/pub/repos/apt bionic-pgdg main" \
    > /etc/apt/sources.list.d/pgdg.list
curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | apt-key add -
apt-get update && apt-get install -y postgresql-15

# Modest memory next to MongoDB; only local connections
cat > /etc/postgresql/15/main/conf.d/apc.conf <<'EOF'
listen_addresses = 'localhost'
max_connections = 50
shared_buffers = 256MB
effective_cache_size = 1GB
work_mem = 16MB
maintenance_work_mem = 128MB
EOF
systemctl restart postgresql

# The gpt user connects through the socket without a password (peer)
sudo -u postgres createuser gpt
sudo -u postgres createdb -O gpt apc

# User services of gpt start on boot and keep running without a login
loginctl enable-linger gpt

# Swap: without it the kernel kills the largest process (MongoDB) when memory runs out
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Install `deploy/nginx/apc-site.conf` in `/etc/nginx/snippets/` and
`deploy/nginx/apc-item-icons-cache.conf` in `/etc/nginx/conf.d/`. Install the
two hostname files in `/etc/nginx/sites-available/` and enable them in
`/etc/nginx/sites-enabled/`. Both sites use their existing Certbot certificates.
Run `nginx -t && systemctl reload nginx` to apply the configuration.

`/item-icons/` shares a 1 GB nginx disk cache at `/var/lib/nginx/apc-item-icons`.
Successful images are cached for seven days on the server and one day in
browsers. The cache persists across releases.

## Once, as gpt

```bash
cd ~/apc
cp apps/api/.env.example apps/api/.env        # DATABASE_URL, BETTER_AUTH_*, WEB_ORIGINS, PORT=4100
cp apps/ingest/.env.example apps/ingest/.env  # DATABASE_URL
# DATABASE_URL=postgres://gpt@%2Fvar%2Frun%2Fpostgresql:5433/apc

mkdir -p ~/.config/systemd/user
cp deploy/systemd/*.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable apc-api apc-ingest

deploy/deploy.sh
```

Import accounts and settings from the old calculator before switching traffic.
This can be rerun to pick up new records and preserves existing PostgreSQL rows:

```bash
(set -a && source apps/api/.env && MONGO_URI=mongodb://… pnpm --filter @apc/db db:import-legacy)
```

## Discord

`DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` in `apps/api/.env` turn on Discord
sign-in. Register these redirects in the Discord application:

- `https://albion-profit-calculator.com/api/auth/callback/discord`
- `https://dev.albion-profit-calculator.com/api/auth/callback/discord`

Set `BETTER_AUTH_ALLOWED_HOSTS=albion-profit-calculator.com,dev.albion-profit-calculator.com`
and include both HTTPS origins in `WEB_ORIGINS`. Sign-in returns to the host it
started on and each host keeps its own session cookie.

`DISCORD_GUILD_ID` and `DISCORD_SUPPORTER_ROLE_IDS` (comma separated) make members
with those roles supporters when they sign in or link Discord. The sign-in then
asks for `guilds.members.read`; people who signed in before see the consent once
more on their next sign-in. Roles are only raised, never lowered.

## Every release

```bash
~/apc/deploy/deploy.sh
```

It pulls main, installs dependencies, applies migrations, publishes the web build
(the last three are kept) and restarts both services.

```bash
systemctl --user status apc-api apc-ingest
journalctl --user -u apc-ingest -f
```

The admin panel shows live orders and the last order per server: an old last
order means the ingest is stuck.

## Notes

- Don't run the whole test suite here: PGlite suites in parallel ran the box out
  of memory once and the kernel killed MongoDB of the old site. CI runs them.
- `/api/market` keeps each city's snapshot in memory for a minute; the API needs
  a restart, not a cache flush, after manual changes in the database.
