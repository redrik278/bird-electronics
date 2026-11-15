# Bird Electronics v16: real-world deployment workflow

## Fastest route: commercial Vercel project
1. Ensure you have a Vercel account/team permitted to host a commercial brand. Hobby is non-commercial. This package performs no account signup or purchase.
2. Stop local `npm run dev` before installation. Run `APPLY_BIRD_V16.ps1` and confirm its tests and build pass.
3. In `G:\bird-electronics` run `npm.cmd install --global vercel` if the CLI is missing. Use `vercel login` and `vercel link` to associate the correct business project. Do not paste account passwords, access tokens or `.env` contents into chat.
4. Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\v16\PUBLISH_BIRD_V16.ps1 -ProjectPath G:\bird-electronics -CommercialHostingConfirmed -Production`. This builds, deploys staged production with `--skip-domain`, verifies the public landing page and blocked APIs, then promotes.
5. Check the project domain in Vercel. A custom domain is optional for initial public URL but requires DNS configuration by the domain owner.
6. Verify `GET /` shows the launch page, `GET /api/v16/status` says `commerceEnabled:false`, and orders (`GET /api/orders`) return 503.

**Important:** This does not launch the commerce business. It launches a safe branded presence. The existing `/checkout` and every payment/order API are inaccessible in public production mode. Production custom domains need their own validated DNS and HTTPS.

## Other hosting providers
The released `src/proxy.js` works with a compatible Node/Next.js 16 host. Build with `npm run build`, run `npm run start` behind TLS reverse proxy with firewall controls, use a dedicated Node service and monitoring. Ensure production `NODE_ENV=production` so the public gate is enabled. Never rely on `next dev` for internet exposure.

## Post-launch checks
Run `node scripts/v16/public-smoke.mjs https://YOUR-PUBLIC-DEPLOYMENT` on a publicly reachable unprotected URL. Protected previews may require `vercel curl` instead. Do not run aggressive performance/load tests against third-party hosts without permission.

## Vercel caution
- Vercel project access must be linked and authorized; local code cannot override an account's permissions.
- No secrets or payment credentials are embedded in this ZIP; do not copy `.env.local` into the release.
- The v16 public gate intentionally blocks all existing APIs; no frontend feature can mistakenly enable ordering simply by setting `V15_ENABLE_ORDERS`.
- `/robots.txt` disallows indexing and the launch page has `noindex` until the site and product assets have been reviewed.
