# Scaling plan — Bird Electronics

The packaged store is a local development build, **not** benchmarked for high traffic.

## Tier 0: local validation
Run `npm.cmd run dev`. Use `npm.cmd run test:smoke` to probe the local health endpoint.
This checks basic responsiveness only, not throughput or checkout safety under load.

## Tier 1: first paying customers
Managed Next.js hosting with HTTPS, CDN, automatic TLS, WAF, managed PostgreSQL with PITR,
connection pooling, monitored alerting and encrypted backups. Publish proper legal pages and
verify sandbox/live payments end-to-end. Replace fake preview inventory with real merchandise.
Avoid deploying the store from a personal Windows PC.

## Tier 2: growing store
Replicated stateless application instances, shared cache/Redis, queued async jobs, rate
limiting at WAF, image CDN, robust analytics and search, controlled schema migrations,
rolling deployments, trace-based monitoring, p95 and p99 latency SLOs.

## Tier 3: large campaigns or viral spikes
Dedicated product-search engine, edge caching of category/product content, read replicas,
queue-driven event processing, staged load tests, resource budgeting, backpressure,
regional failover plan, and database capacity reviews. Stock and financial records must
remain strongly consistent at checkout. Use per-route failure budgets and circuit breakers.

## Tier 4: global scale
Sharded catalog/search services, multi-region CDN and active-active read layers,
carefully designed single-writer or partitioned ordering domains, event replay and
reconciliation systems, dedicated SRE team, regular disaster recovery drills and measured
capacity planning. Hardware, network and money always limit throughput.

## Infrastructure integration caveats
When deployed with more than one self-hosted Next.js instance, coordinate cache tags,
server-action encryption keys and build identifiers. Use hosted managed infrastructure or
consult https://nextjs.org/docs/app/guides/self-hosting. This package disables Cache
Components and relies on traditional Next.js page/route caching for the initial build.

## Target performance budgets (goals, not measured claims)
- LCP < 2.5 seconds on representative mobile devices on reasonable connections.
- 99.9%+ availability target after production architecture and observability are in place.
- Checkout inventory consistency: zero oversold items in concurrency testing.
- API p95 targets set from actual production traffic after benchmarking.
