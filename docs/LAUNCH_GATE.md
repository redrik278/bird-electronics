# Release gate — NOT YET READY FOR LIVE SALES

- [ ] Existing `npm audit` findings triaged and remediated without unsafe force-upgrades.
- [ ] `npm run lint`, `npm run typecheck`, `npm run build` and browser regression tests pass.
- [ ] Production DB migrations tested in staging with rollback and PITR restore.
- [ ] Real product prices, images, warranties, stock verified and imported.
- [ ] Catalog pagination, price/brand filters and image storage scale to expected inventory.
- [ ] Merchant onboarding and SSLCOMMERZ sandbox + production callback flow verified.
- [ ] Order and payment reconciliation under duplicate/late notifications tested.
- [ ] Reservation-expiry worker scheduled and monitored; manual refund operations defined.
- [ ] Email verification, password reset and transactional email provider added.
- [ ] Customer service contacts, delivery zones, taxes, return/refund, legal and privacy policies finalized.
- [ ] Shipping fees are no longer illustrative constants.
- [ ] WAF with distributed IP and user rate limiting; CAPTCHA / bot mitigation as needed.
- [ ] Accessibility audit and responsive cross-device QA, including slow mobile networks.
- [ ] Load tests for sustained RPS, burst traffic, p95/p99 latency and concurrent stock operations.
- [ ] Production backups, restores, metrics, logs, tracing, alerts and incident runbook tested.
- [ ] No test data, secret or fake product remains active in production; domain, TLS and DNS verified.
