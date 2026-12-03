---
name: security-and-deploy
description: Perform security reviews, server administration, SSL/payment verification, and safe production deployments with server inventory checks and rollback timers.
---

# Security & Safe Production Deploy

Use before deploying to production, changing auth/payments/Nginx/VPN/SSH configs, or reviewing untrusted code/dependencies.

## Pre-Deploy & Infrastructure Rules

1. **Verify target server from inventory first:** read `infra/servers.json` before any SSH, SCP, DNS, or Nginx command. Never guess server roles, IPs, or aliases from memory.
2. **Safe network/VPN/Nginx restarts:** if restarting a service that carries the active connection (VPN, firewall, SSH, Nginx reverse proxy), schedule an automatic rollback timer BEFORE applying the new config, validate config syntax (`nginx -t`) first, and verify live connectivity before cancelling the rollback.
3. **Live Pre-Deploy Smoke Checklist:**
   - SSL certificate valid and chain complete (`curl -I https://<domain>`).
   - Payment / webhook / promo-code flow tested end-to-end (including minimum-amount limits and 100%-free promo edge cases).
   - Auth/session return path works without double login or broken redirects.
   - Mobile / in-app WebView cold load verified (no stalled assets or missing routes).
4. **Security Review Basics:**
   - Secrets stay strictly in `.env` / secret stores, never in git, logs, client bundles, or error responses.
   - Validate and parameterize all external inputs (SQL, shell arguments via `execFile` arrays instead of string interpolation, path traversal/symlink checks).
   - Check authz boundaries on every mutating endpoint, not just authn.
5. **Rollback plan:** record the exact previous commit/artifact/config backup before cutting over so rollback takes <2 minutes.
6. **Permanent Signing Key Storage (Anti-Loss Rule):** Never store the sole copy of a release keystore, DPAPI update key, or signing cert inside disposable `.deploy/`, `build/`, `dist/`, or cache folders. Canonical location: `~/Documents/Secrets/<project>/<purpose>/` plus a secondary off-repo backup in `%LOCALAPPDATA%/<App>/signing-backup/`. Signing scripts must resolve `~/Documents/Secrets/<project>/` first (with env override). Any disk/artifact cleanup script MUST hard-exclude `*signing*`, `*keystore*`, `*.jks`, `*.dpapi`, `*.p12`, `*.pfx`, `*.pem`, and `*.env.local`.
