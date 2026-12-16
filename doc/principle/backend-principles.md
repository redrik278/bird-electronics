# Backend principles

These rules apply to every FastAPI module, schema, and test.

1. **The API owns the business rules.** The storefront displays data and sends actions. Prices, stock, roles, and order status change only in the API, inside a database transaction.
2. **One request, one transaction.** A checkout either reserves stock and writes the order, or it writes nothing. A failed payment callback must not leave stock half-reserved.
3. **Stateless process.** Do not store sessions, carts, or rate-limit counters in process memory. Identity is a JWT. Durable state is PostgreSQL. The in-process catalog cache is disposable and is cleared on restart.
4. **A small connection pool.** The Northflank container and local Docker both keep a pool of 5 connections to PostgreSQL. Use the Neon pooled connection string in production so those connections stay inside Neon's limit.
5. **Read the hot path from cache.** Category lists, product lists, product pages, and brand lists are cacheable. Account, cart checkout, orders, and admin writes are not.
6. **Reuse through objects.** Validation, queries, and policies live in classes (repositories, services, hashers, token issuers). Routers stay thin: parse the request, call a service, return the schema.
7. **Match the storefront contract.** Field names, status transitions, and error text follow the Next.js app. Research-catalog rows are not sellable. Singer and RANGS brands stay excluded.
8. **Fail closed.** Missing shipping fees, a missing payment secret, or an unknown order status refuses the action. It does not invent a price or mark a payment paid.
