# Moving production from the Azure VM to the Oracle VM

**Current state (December 2026):** the API runs on Oracle and is published by a
Cloudflare Tunnel (`--profile tunnel`, config in `TUNNEL_DIR`) as
`kitta-api.sudeepsigdel.com.np`, with `fyp-api` kept as an alias. No inbound ports
are open, so the Caddy steps below apply only to a VM without a tunnel.

Do these in order. The new frontend calls endpoints the old Azure backend does
not have, so **switch the backend before merging to `main`** (Cloudflare builds
the frontend from `main`).

1. **Check the VM.** 4 GB RAM and 25 GB free disk is a comfortable minimum. ARM
   (Ampere) and x86 both work.
2. **Open ports 80 and 443** in the Oracle security list *and* in the VM's own
   firewall (Oracle images block them by default).
3. **Get the code and settings onto the VM:**
   ```bash
   git clone --depth 1 -b market-app https://github.com/SudeepSigdel/Nepse-Signal-Desk.git
   cd Nepse-Signal-Desk
   scp youruser@<azure-vm>:~/.env .     # or copy it from your own machine
   chmod 600 .env
   ```
4. **Point DNS** for `fyp-api.sudeepsigdel.com.np` at the Oracle VM's public IP.
The setup script also adds a daily cron job that rebuilds the live NEPSE API from
the fork, which syncs itself with the original every morning.

5. **Start:** `./deploy/oracle-setup.sh` (use `WITH_TLS=0` if the VM already runs
   a web server, and proxy to `127.0.0.1:8000` yourself).
6. **Verify:** `/health`, `/api/market/overview`, `/api/screener`. The worker
   catches up on start, which takes well over an hour; the screener shows
   fundamentals once it has finished.
   For failure alerts, set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` in `.env`,
   and point an uptime monitor at `/api/status` (503 means data has fallen behind).
   The `history` service loads every symbol's past prices into TimescaleDB on its
   first start (about an hour), then records each session. Watch it with
   `docker compose -f docker-compose.oracle.yml logs -f history`.
7. **Merge `market-app` into `main`** so Cloudflare publishes the new screens.
8. **Turn off the duplicate jobs.** In GitHub, remove the `schedule:` block from
   `daily-pipeline.yml`; the VM does that work now, and two schedulers would both
   run the paper-trading bots.
9. **Automatic deploys:** add the repository secrets `ORACLE_VM_HOST`,
   `ORACLE_VM_USER` and `ORACLE_VM_SSH_KEY`. The deploy job expects the checkout
   at `~/Nepse-Signal-Desk` on `main`.
10. **Stop the Azure VM** once the new one has run cleanly for a few days.
