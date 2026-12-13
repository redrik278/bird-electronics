# Storefront media backup

These files used to be served from `frontend/public`. They are kept here so the Vercel deploy stays small. Upload them through the live API into Cloudflare R2 when the bucket is ready.

Each file keeps its old public path. For example, `bird-v30/icons/televisions.webp` was `https://<store>/bird-v30/icons/televisions.webp`.

The shop still requests those paths. After the files are on R2, point those image addresses at `R2_PUBLIC_BASE_URL` or place them where the storefront can load the same paths.

`MANIFEST.txt` lists every file in this folder.
