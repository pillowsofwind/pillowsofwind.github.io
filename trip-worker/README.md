# Nature trips

Upload and edit trips in `/admin.html`. The Worker writes trip records to D1
and photos to R2. Uploads, edits, and deletions take effect immediately without a
Git commit, a site rebuild, or a cache purge.

## Public routes

- `photos.rongwuxu.com` serves the upload API and images.
- `/trip.html`, `/trips/<id>/`, and `/trips/page/<n>/` on `rongwuxu.com`
  render current D1 data as HTML. Existing query-string detail and archive URLs
  redirect to their clean URLs. Detail pages include an Open Graph cover when
  available.
- All other main-site paths remain on GitHub Pages. The main domain must stay
  proxied through Cloudflare for its Worker routes to run.

The Worker bundles `../trip.html` and uses the same renderer as the static
site. When updating the trip template, renderer, or Worker, run from this
directory:

```bash
npm ci
npm test
npx wrangler deploy --dry-run
npx wrangler deploy
```

The first deploy in a new account also needs the configured D1 and R2 bindings,
the D1 migrations, and the `ADMIN_PASSWORD` secret. Neither the static snapshot
nor the legacy R2 `trips.json` is needed for the public Worker pages.
