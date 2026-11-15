# Bird Electronics — readable serif typography (v5)

- Cambria first on Windows; Palatino, Georgia and Noto Serif fallbacks on other platforms. No proprietary font files bundled or fetched.
- Global 16 px body copy; 16 px inputs avoid iOS automatic zoom; consistent serif in controls, forms and headings.
- Improved muted-text contrast and keyboard focus indicators.
- Legacy tiny 8–12 px labels overridden to 13–16 px; headings use responsive `clamp()` type scale.
- At widths below 400 px, the product grid uses one column to avoid unreadable 2-column cards.
- Overrides live separately in `src/app/typography.css`, imported after `globals.css`, so styling remains easy to maintain.
- Readability still needs manual browser testing at 320, 375, 390, 768, 1024, 1440 px, 200% zoom, and device screen readers.

The installer is the same integrity-checked, backup-and-rollback installer as v4, with its label and payload checksums updated. Stop the Next.js server before installation. The release is not a claim of production readiness.
