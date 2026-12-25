# CarMart Ethiopia

Mobile-first automotive marketplace built with Next.js, React, and PostgreSQL. The CarMart Ethiopia mark is used in the site header, footer, dashboards, and PWA icons. Branding colors are deep emerald (`#0e2f25`) and gold (`#c39a45`).

## Persistent behavior

- Public home, catalog, search, sitemap, and vehicle details read approved listings and sellers from PostgreSQL.
- Anonymous favorites stay in local storage. Signing in merges them into the signed account; account favorites survive reloads and sign-out does not delete the server copy.
- Buyer inquiries, dealer inventory edits, availability, saved responses, and admin moderation decisions are persisted with server-enforced role/ownership checks.
- New listings start pending. Public visibility requires both an approved listing and an approved seller.
- Uploaded photo bytes are private in PostgreSQL and served through an actor-authorized, `private, no-store` route.
- Seller phone/WhatsApp fields are not serialized into public vehicle props. Call/WhatsApp actions save a follow-up preference with the inquiry; they do not place calls or send external messages.
- Seller drafts remain in browser localStorage/IndexedDB. Database persistence does not provide email, SMS, WhatsApp, or other external delivery.

## Local setup

Requirements: Node.js 22+. For a self-contained local run using the bundled PGlite database, configure `.env.local` with:

```bash
DATABASE_URL=pglite://./.data/carmart-local
DB_SCHEMA=carmart
AUTH_SECRET=replace-with-a-long-random-secret
ENABLE_DEMO_AUTH=true
ENABLE_DEMO_LISTINGS=true
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Then run:

```bash
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

`npm run db:migrate` creates the configured schema and applies the additive SQL migrations. `npm run db:seed` inserts the illustrative catalog/users into the disposable local PGlite database without overwriting existing IDs. For PostgreSQL (Neon works with TLS) set `DATABASE_URL` to the connection string instead. The default schema is `carmart`; set `DB_SCHEMA` to another lowercase PostgreSQL identifier if needed.

| Command | Purpose |
| --- | --- |
| `npm run db:check` | Test the configured connection without printing the connection string. |
| `npm run db:migrate` | Apply the additive schema migrations. |
| `npm run db:seed` | Re-run only the non-destructive seed. |
| `npm run db:test` | Run isolated integration workflows against in-memory PGlite; never uses the configured external database. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run build` | Apply the idempotent migration/seed, then create the optimized production build. Requires `DATABASE_URL`. |

PGlite is intended for local/integration use. Use PostgreSQL for shared or deployed persistence.

## Vercel / Neon deployment

1. In Vercel Project Settings → Environment Variables, configure `DATABASE_URL`, `DB_SCHEMA`, `NEXT_PUBLIC_SITE_URL`, and a long random `AUTH_SECRET` for the appropriate environments. **`DATABASE_URL` must be exposed to the build environment as well as runtime** for both Production and any Preview deployments that should work. Redeploy after adding or changing variables.
2. Push the active Git branch to GitHub and use the existing Vercel Git auto-deployment integration. `npm run build` now runs `npm run db:migrate` before `next build`, so each deployment creates the configured schema if needed and applies the non-destructive illustrative seed before compiling the app. A connection or migration failure fails the deployment instead of publishing a broken runtime.
3. The migration and seed run in one transaction. PostgreSQL deployments sharing a database/schema use a transaction-scoped advisory lock so concurrent Vercel builds serialize rather than race to create the same tables. Existing IDs are not overwritten.
4. The signed customer/dealer/admin demo and the demonstration listings work **only outside production**. `ENABLE_DEMO_AUTH` and `ENABLE_DEMO_LISTINGS` are ignored when `NODE_ENV=production`. Demonstration records stay in the database, are marked `is_demo`, and are hidden from public pages, search, and the sitemap.
5. A Vercel preview build also runs `db:migrate`. Give previews their own `DATABASE_URL` so that an unreviewed branch cannot change the production database.
6. Verify public catalog data and each authorized workspace after deployment. Automatic build-time migration is intended for this demo setup; a production system with controlled schema rollouts should use a separate release migration process instead.

Keep credentials in `.env.local` (gitignored) or Vercel's secret environment variables, never in source or chat. Rotate the database credential after the initial setup and whenever it may have been exposed. Use a dedicated demo database and back up important data before automatic migrations.

## Listings withheld for a photo check

Part of the Telegram import paired listings with another car's photo set, so 21 of the 50 imported listings show the wrong car on their card and in the gallery. Those listings are withheld from public pages instead of being shown with misleading photos:

- The records stay in the database with their price, specifications and photos. Availability is untouched.
- They are marked `moderation_status = 'Rejected'` with a note naming the car the photos actually show, so their seller and administrators still see them in their dashboards.
- `lib/photoReview.ts` is the list and the note text. `db/migrations/006_photo_review_hold.sql` applies the same hold to databases that already exist, as a one-time correction.
- Restoring a listing: the admin approves it again under Admin → Listings → Rejected once the photos are correct.

## Photo limits and storage

Each submission accepts 1–8 WebP/JPEG/PNG photos, at most 2.5 MB per compressed photo and 4 MB compressed total. The route checks MIME types and file signatures. This deliberate Vercel-compatible limit stores bytes in PostgreSQL; larger production media workloads should move to direct-to-blob uploads with authorized playback and lifecycle rules.

## Validation

```bash
npm run typecheck
npm run db:test
npm test -- --workers=1
```

The default Playwright configuration resets only the disposable `.cache/playwright-pglite` database, migrates/seeds it, and starts an isolated dev server. It does not use `.env.local`'s external database. Run runners sequentially; do not share one `test-results` directory concurrently.

For production checks, build and start the compiled app with the intended environment, then run against that server:

```bash
PWA_PRODUCTION=1 PLAYWRIGHT_BASE_URL=http://127.0.0.1:3000 \
  npx playwright test tests/authorization.spec.ts tests/workflows.spec.ts \
  tests/performance.spec.ts tests/pwa.spec.ts --workers=1
```

Install Playwright Chromium with `npx playwright install chromium`, or set `CHROME_PATH` to an existing compatible browser.
