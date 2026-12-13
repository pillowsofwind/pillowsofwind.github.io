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
- `/trip.html?q=...` searches titles and report text, preferring the title and
  opening paragraphs to passing mentions. Optional Places from the admin
  editor rank above those inferred matches; untagged trips remain searchable.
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

For an existing deployment, apply D1 migration `0003_trip_places.sql` before
deploying the version that reads Places. The migration adds an empty field;
it does not automatically apply `scripts/proposed-trip-places.json`. For a
reviewed backfill, `node scripts/prepare-trip-places.mjs` prints SQL that only
fills empty Places fields and does not change reports or photos.

The admin editor's **Suggest with AI** button uses the Worker's `AI` binding.
The endpoint requires the existing admin password and sends only the trip
title and the full report to Workers AI. Reports over 100,000 UTF-8 bytes use
the instant proposer instead of being silently truncated. No suggestions
are saved automatically. If AI is unavailable or the free quota is exhausted
on Workers Free, the instant suggestions and manual field still work.
On Workers Paid, usage beyond Cloudflare's free allowance can be billed.
