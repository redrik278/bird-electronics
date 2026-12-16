# Storefront media backup

These files used to be served from `frontend/public`. They are kept here so the Vercel deploy stays small. The API uploads them into the public Neon Object Storage bucket `assets`. The storefront displays the public HTTPS addresses.

Each file keeps its old public path. For example, `bird-v30/icons/televisions.webp` was `https://<store>/bird-v30/icons/televisions.webp`.

The shop loads each file from the public `assets` bucket, keeping the same relative path. This folder includes the legacy `public` images, including the older category photos, `bird-v29` artwork, and the earlier PNG brand marks.

`MANIFEST.txt` lists every file in this folder.
