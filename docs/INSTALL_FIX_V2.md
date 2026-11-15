# Bird Electronics installation fix v2 (2026-11-11)

This release corrects the `react-hooks/set-state-in-effect` error in
`src/components/admin-console.tsx` that stopped the first installer at ESLint.
It also replaces client-side internal `window.location.href` navigation with
Next.js `useRouter().push()` in account, authentication and header components.
The product-art component keeps ordinary lazy-loaded `<img>` for user-supplied
external supplier images until an approved CDN / remote host policy is
configured; a narrow ESLint exemption explains the tradeoff.

It can be installed after the previous attempt's rollback. Do NOT delete
`.git`, `.env.local`, or the `.bird-install-backups` folder. The new
installer creates a new timestamped backup and runs tests, lint, typecheck,
and production build. If any stage fails, source rollback is attempted.

The changes were checked locally with the bundle's selftest and TypeScript
syntax parsing. Running the complete Next.js dependency-backed build is
required on the user's Windows machine.
