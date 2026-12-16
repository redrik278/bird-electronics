# Architecture

Bird Electronics is a storefront for home appliances in Bangladesh. The system is three parts: a Next.js storefront, a FastAPI API, and a PostgreSQL database. Each part has one job, and only the API talks to the database.

## Shape

```text
Customer or staff browser
        |
        |  pages, buttons, cart UI
        v
Next.js storefront          (Vercel)
        |
        |  HTTPS JSON
        v
FastAPI API                 (Northflank)
        |
        |  SQL through a small connection pool
        v
PostgreSQL                  (Neon)
```

The browser loads the shop from Vercel. Product lists, product pages, search, the appliance finder, compare, wishlist, cart, checkout, account, and admin screens are all rendered by the storefront. When a screen needs data or needs to change data, the storefront calls the API. The API checks the request, applies the business rules, and reads or writes Neon.

The storefront does not open a database connection. The browser does not receive the database URL or payment secrets.

## What each part owns

**Storefront.** Layout, English and Bengali copy, navigation, and client state such as the cart before checkout. It displays prices in taka. It sends the customer's action to the API and shows the result.

**API.** Accounts, sessions, the live catalog, stock, orders, delivery charges, and payments. Cash on delivery, manual bKash and Nagad claims, and SSLCOMMERZ callbacks are API responsibilities. Admin changes to products, orders, media, and site settings go through the API. Prices used at checkout come from the database, not from the browser.

**Database.** Products, users, sessions, orders, order lines, stock movements, payment records, and audit events. Schema notes will live in `doc/schema/`. Money is stored in BDT. Stock changes for an order happen in one database transaction so a failed checkout does not leave stock half-reserved.

## How a request moves

1. The customer opens a page on the storefront.
2. The storefront calls the API over HTTPS with the action and, when the customer is signed in, the session cookie or token.
3. The API checks origin, authentication, and the payload.
4. The API uses its connection pool to run the query on Neon. The pool stays small so an idle container does not hold a crowd of database sessions.
5. The API returns JSON. The storefront renders it.

A payment notification from SSLCOMMERZ is the same kind of call, except the sender is the payment provider and the URL is on the API, not on Vercel. The API checks the notification, updates the order once, and records the event so a repeat notification does not charge or restock twice.

## Catalog before the database is live

Until Neon has verified Bird Electronics inventory, the storefront can still show the researched catalog that ships with the frontend. Those listings are market reference data. They are not stock the shop can sell. Placing an order requires the API and the database.

## Documents still to write

| Folder | Will hold |
|---|---|
| `doc/principle/` | Product and engineering principles |
| `doc/standard/` | Coding, API, and review standards |
| `doc/test/` | Test strategy and cases |
| `doc/schema/` | PostgreSQL schema |
| `doc/api/` | HTTP contracts between the storefront and the API |
| `doc/security/` | Auth, payments, and secrets |
| `doc/operations/` | Environments, backups, and release checks |

The first deployment hosts are described in `platforms.md`.
