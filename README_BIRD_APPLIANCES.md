# Bird Electronics — Appliance store release v6

Project root: `G:\bird-electronics`. No Docker required. Original layout methodology is inspired by shopping navigation from Star Tech, but assets, wording and style are Bird Electronics originals.

## Install
Stop your dev server, unzip release under a unique directory in `G:\bird-electronics\.bird-release-staging\`, then run `INSTALL_BIRD_ELECTRONICS.ps1 -ProjectPath G:\bird-electronics` in PowerShell 5.1+. The installer backs up overwritten source files, preserves `.git` and `.env.local`, and runs offline tests, ESLint, TypeScript and Next.js production build. On failure it attempts source rollback. Leave backup folders until you verify site behavior.

## Run
`cd G:\bird-electronics; npm.cmd run dev` then open http://localhost:3000.

## Database optional
Without DATABASE_URL, home/search/category/item pages display the 118-product research catalog with non-purchasable market reference price labels. With DATABASE_URL, only `active=true` first-party products appear. To prepare category schema in an existing database, apply `database/002_appliance_categories.sql` manually or via psql after backing up your database. To stage 118 researched candidate products without publishing them: `npm.cmd run catalog:import-research`. Do not execute against production without backup and review.

## Production gates
Configure real Bird Electronics inventory, image rights, authorized supplier info, privacy/returns/delivery policy, verified merchant gateway, business contact information, secure external storage, managed PostgreSQL, monitoring/CDN, and load testing. The provided release does **not** guarantee Facebook/YouTube-level traffic capacity. Start with managed cloud autoscaling and verify expected traffic tiers with realistic load tests.

Market listing evidence and image usage caveats: `research/README_RESEARCH_SOURCES.md`.
