# Cadavre Exquis – to be continued …

An asynchronous, cooperative text game for groups. Everyone continues each other's stories, but sees only the last sentence of the previous contribution. At a fixed time, all stories of the round are revealed together.

Based on the surrealist folding game *cadavre exquis*. Planned as a mobile web app first, then as a Matrix widget for Element, and later for other messengers and as native apps.

## Status

Pilot implementation of the standalone web app (German, English and French). Game design: [`docs/de/game-design-document.md`](docs/de/game-design-document.md). Architecture: [`docs/architecture.md`](docs/architecture.md) and the ADRs in [`docs/adr/`](docs/adr/README.md).

## Quick start (local)

Requirements: Node.js 22 or newer (24 recommended). No database or Docker needed.

```bash
npm install
npm start
```

Open <http://localhost:3000>.

`npm start` builds the web app and starts the server in **local mode**:

- An embedded PostgreSQL (PGlite) stores data in `data/pglite`. `npm run db:reset` deletes it.
- On first start, a demo match **“Die Montagsrunde”** is created with demo players Anna, Ben, Carla and Erik, one revealed round and a running round. Invite code: `demo` (<http://localhost:3000/i/demo>).
- **Sign in:** enter any email address; since no mail server is configured, the sign-in link is shown directly on the page (and printed in the server log). Alternatively use the development login on the sign-in page to act as a demo player. “Dani” is a regular test person who is not in the demo group yet – good for trying the invite flow.
- **Development panel** (bottom of the match overview): let demo players take a turn, reveal the round now, switch person, view the email outbox. In the writing screen, a link shortens the timer to 70 seconds.

Try several people at once with separate browser profiles or private windows.

### Development with hot reload

```bash
npm run dev
```

Opens the API on port 3000 and the Vite dev server on <http://localhost:5173> (use this URL).

### Tests and checks

```bash
npm test          # unit and integration tests (in-memory database, manual clock)
npm run typecheck
```

## Production

`npm run start:prod` runs with `NODE_ENV=production`: development login and demo data are disabled, sign-in links are only sent by email. Configure at least `PUBLIC_URL`, `DATABASE_URL` and `SMTP_URL`; see [`.env.example`](.env.example). Web push needs HTTPS (localhost is exempt).

Docker Compose with PostgreSQL and Caddy (automatic TLS): see [`docker/compose.yaml`](docker/compose.yaml).

```bash
cp .env.example .env   # set DOMAIN, PUBLIC_URL, POSTGRES_PASSWORD, SMTP_URL
docker compose -f docker/compose.yaml --env-file .env up -d --build
```

### Running server

The pilot runs at https://cadavre-app.de on a small VPS with this Compose setup. The checkout lives in `/opt/cadavre-exquis`. The `.env` is generated from the password manager with [`scripts/secrets/bw-env.sh`](scripts/secrets/bw-env.sh) and written over SSH; it is never committed.

Deploy a new version:

```bash
cd /opt/cadavre-exquis && git pull --ff-only
sudo docker compose -f docker/compose.yaml --env-file .env up -d --build --no-deps app
```

Use `--no-deps`: without it, Compose also recreates the services a service depends on, including the database.

### Tuning the creatures

The companion creatures (D-44) share one engine whose settings live in
`apps/web/src/components/creature/puppet-config.json`. To tune them, sign in
with an address listed in `ADMIN_EMAILS` (any account on a development server)
and open `/labor`: move the sliders, tap the previews, then "Copy values" and
commit the JSON as `puppet-config.json`.

### Logs

[`scripts/logs.sh`](scripts/logs.sh) follows the server logs from your own machine over SSH (host alias `cadavre`, override with `CADAVRE_SSH`):

```bash
scripts/logs.sh              # follow the app log
scripts/logs.sh -e -p        # only warnings and errors, one readable line each (needs jq)
scripts/logs.sh -n 500 --no-follow caddy
```

Container logs start fresh with every deploy (`docker compose up --build` recreates the container).

### Email deliverability

If your SMTP relay does not sign for your domain, set `DKIM_PRIVATE_KEY` (see `.env.example`) and publish the public key as `<selector>._domainkey` TXT record. Add SPF and DMARC records for the sending domain as well.

Shared hosting relays often have a poor reputation, so mail lands in spam. The pilot sends through Brevo (a transactional email service in France, free up to 300 emails a day): authenticate the domain in Brevo (a `brevo-code` TXT record and two DKIM CNAMEs, `brevo1._domainkey` and `brevo2._domainkey`) and set `SMTP_URL` as shown in `.env.example`.

Notification emails carry unsubscribe links and `List-Unsubscribe` headers (ADR 0008). The privacy policy at `/privacy` names the operator from `OPERATOR_NAME`, `OPERATOR_ADDRESS` and `OPERATOR_EMAIL`; check its list of service providers when you run your own instance.

### Backups

[`scripts/backup-db.sh`](scripts/backup-db.sh) writes a compressed `pg_dump` to `/var/backups/cadavre-exquis`, checks it with `pg_restore --list`, and keeps 14 days. Install the nightly systemd timer once:

```bash
sudo cp docker/systemd/cadavre-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now cadavre-backup.timer
sudo systemctl start cadavre-backup.service   # run once now
```

Restore (this replaces the current data):

```bash
cd /opt/cadavre-exquis
C="sudo docker compose -f docker/compose.yaml --env-file .env"
$C stop app
sudo cat /var/backups/cadavre-exquis/cadavre-<timestamp>.dump \
  | $C exec -T db pg_restore -U cadavre -d cadavre --clean --if-exists --no-owner
$C start app
```

Copy the dumps off the server as well. [`scripts/offsite-backup.sh`](scripts/offsite-backup.sh) does this after every dump when `/etc/cadavre-exquis/offsite.env` exists: it stores the dump encrypted in a [restic](https://restic.net) repository on an FTPS server (14 daily and 8 weekly states). The settings come from the password manager via [`scripts/secrets/bw-offsite.sh`](scripts/secrets/bw-offsite.sh). Restore with `offsite-backup.sh restic restore latest --target <dir>`.

Social login (Google, Apple, Microsoft, Facebook) is implemented and appears once credentials are configured; it has not been tested against the real providers yet.

## Repository layout

```
apps/
  server/                 Fastify API, live updates (SSE), sweeper for timers and reveal, auth, notifications
    drizzle/              SQL migrations (generated with npm run db:generate)
  web/                    React PWA (Vite), service worker, de/en/fr texts
    src/components/creature/  Companion creatures: shared engine, part kit, puppet-config.json
packages/
  domain/                 Pure game rules: fold (last sentence), suggestion order, schedule, creature choice
  content/                Start inspirations and theme packs per language
  contract/               API request schemas and response types
docs/
  architecture.md         Architecture overview with diagrams
  adr/                    Architecture decision records
  de/                     Product documents (German)
design/                   Wireframes and flow
docker/                   Dockerfile, Compose, Caddyfile
scripts/make-icons.mjs    Renders the PNG app icons
```

## License

Copyright (C) 2026 the Cadavre Exquis contributors.

This program is free software: you can redistribute it and/or modify it under the terms of the [GNU Affero General Public License](LICENSE) as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version (`AGPL-3.0-or-later`).

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU Affero General Public License for more details.

If you run a modified version for other people over a network, you must offer them its source code (section 13). Set `SOURCE_URL` to a link to your source; the app shows it in the settings.
