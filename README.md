# Beauty Peps

Beauty Peps is an online store for cosmetic beauty peptides, built with **Next.js 16, React 19, Tailwind CSS v4 and Drizzle ORM** on SQLite/libSQL. As well as the shop, it has a peptide library and learning content, customer accounts and an admin panel. All product, brand and editorial images were generated with **Higgsfield**.

## What's inside

| Area | Highlights |
| --- | --- |
| **Storefront** | Home page, shop with filters (category, concern, sort, search), product pages (key actives, INCI, how to use, FAQs, reviews, JSON-LD), bag, discount codes, one-page checkout, order confirmation, guest order tracking |
| **Education** | Peptide Library (one page per peptide covering how it works, the evidence and how to use it), the Science page, a peptide comparison chart, an interactive Routine Builder, Journal articles, glossary, FAQ, policies |
| **Customers** | Register, log in and reset a password (emailed link). Guest orders are linked when the customer registers. Account pages: order history and detail (progress tracker, payment details, tracking, buy again, cancel unpaid orders), addresses, wishlist, reviews, profile, security (change password, sign out everywhere, delete account) |
| **Admin** (`/admin`) | Dashboard (revenue chart, KPIs, low stock), orders (status workflow, emails to the customer, tracking, notes, packing slips, CSV + Australia Post MyPost export), customers, discounts, products (full editor and image uploads), categories, review moderation, Peptide Library and Journal editors, contact inbox, subscribers, email log, store settings |

Payments are **manual: bank transfer or PayID**. When a customer places an order, the confirmation email includes the payment details and uses the order number as the payment reference. The admin then clicks **Mark as paid**, then **Shipped** with a tracking number, and the customer is emailed at each step.

## Design

The site follows a direction dealt by the **tasteskill** design skill (`.claude/skills/design-taste-frontend`):
*the specimen catalogue*. Every product stands alone on a flat colour tile like an entry in a field guide,
named plainly with its concentration and the evidence grade of its lead peptide. Colours come from the product
itself (GHK-Cu sapphire, frosted glass, travertine stone, ink); the typeface is Chillax. Working notes,
the direction sheet and before/after measurements are in [`.taste-skill/`](.taste-skill/notes.md).

To re-check a page against the skill's house rules: `node .claude/skills/design-taste-frontend/scripts/inspect.mjs http://localhost:3000/<page>`
(set `CHROME_PATH` to a Chrome/Chromium binary).

## Speed and SEO

**Caching.** The site uses Next 16's Cache Components (`cacheComponents` in `next.config.ts`):

- Every public page is prerendered as a static shell that a CDN can serve straight away. Only the per-visitor parts stream in: the header's bag count and sign-in link, the wishlist button, the review form and the contact-form prefill.
- The shop, search, Peptide Library and Journal filters live in the URL, so their lists render per request inside the static frame.
- Account, cart, checkout, sign-in and admin pages render at request time (`instant = false`).
- Store data is read through cached queries (`"use cache"`) tagged `catalog`, `content` or `settings` (`lib/cache-tags.ts`). When you save something in the admin, the matching tag is expired, so the public pages show the change on the next visit.
- Orders and cancellations refresh stock in the background. Every page also rebuilds once a day as a safety net.
- Products, peptides and articles added after a deploy are rendered on their first visit and then kept.

**Speed.**
- Above-the-fold images are fetched first and are never lazy or clipped, so the largest paint doesn't wait for JavaScript.
- Clips and their posters load only as they come into view.
- The logo and favicon are served at their display size.

**SEO.**
- Every indexable page has a canonical URL and a matching link preview.
- Shop category and concern views are their own landing pages. Sorted and stock-filtered views point back to them, and search results stay out of the index.
- Share images are drawn at build time in the house style (`lib/og.tsx`): one for each product, peptide monograph and article, plus a site card.
- Structured data:
  - `OnlineStore` and `WebSite` on the home page.
  - `Product` on each product page, with price, stock, shipping, returns, rating and reviews.
  - `Article` on articles and monographs.
  - `FAQPage` on the FAQ.
  - `BreadcrumbList` wherever breadcrumbs appear.
- The sitemap lists product photos and article covers. Listing pages are dated by their newest item.
- `robots.txt` keeps private pages and search results out.
- Set `NEXT_PUBLIC_SITE_URL` in production: canonicals, share images, the sitemap and structured data all build their URLs from it.

## Quick start

```bash
npm install
cp .env.example .env        # then edit ADMIN_EMAIL / ADMIN_PASSWORD
npm run db:setup            # runs migrations + seeds products, peptides, articles & demo data
npm run dev                 # http://localhost:3000
```

Seeded logins:

| Role | Email | Password |
| --- | --- | --- |
| Admin | value of `ADMIN_EMAIL` (default `admin@beautypeps.com.au`) | value of `ADMIN_PASSWORD` (default `ChangeMe-Peps-2026!`) |
| Demo customer | `demo@beautypeps.com.au` | `Demo-Peps-2026!` |

To seed only the real catalogue and content, without demo customers, orders or reviews, run `npm run db:seed -- --no-demo`.

Discount codes in the seed: `WELCOME10`, `PEPS20` (20% off orders over $150), `GLOW15` ($15 off orders over $100), `FREESHIP`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / server |
| `npm run vercel-build` | What Vercel runs: get the database ready (migrate, first-deploy seed), then build. See Deploying |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript |
| `npm run db:generate` | Create a new SQL migration after editing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Wipe and re-seed the database |
| `npm run db:studio` | Drizzle Studio (DB browser) |

## Environment variables

See [`.env.example`](.env.example).

- `DATABASE_URL` / `DATABASE_AUTH_TOKEN`: `file:local.db` locally. For production use [Turso](https://turso.tech) (`libsql://…`).
- `AUTH_SECRET`: **required in production**, including `npm start` locally. Without it, sign-in is refused. `npm run dev` falls back to a development secret. Generate one with `openssl rand -base64 32`.
- `NEXT_PUBLIC_SITE_URL`: used in emails, the sitemap and OG tags.
- `RESEND_API_KEY` + `EMAIL_FROM`: optional. Without them, emails are not sent; they are only written to **Admin → Email log**, which is useful in development (e.g. to grab password-reset links).
- `BLOB_READ_WRITE_TOKEN`: optional. Without it, admin image uploads are saved to `public/uploads` (local only). On Vercel, add a Blob store.

## Deploying (Vercel + Turso)

Vercel throws its disk away after every build and request, so production needs a hosted database:
[Turso](https://turso.tech), hosted libSQL (the same SQLite the app uses locally).

1. **Database.** In the Vercel project, open **Storage → Create Database → Turso** and connect it to the project
   (Production and Preview). That sets `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for you. Or create one with the
   Turso CLI (`turso db create beautypeps`, `turso db show --url beautypeps`, `turso db tokens create beautypeps`)
   and set the URL and token as `DATABASE_URL` and `DATABASE_AUTH_TOKEN`.
2. **Environment variables** (Settings → Environment Variables, Production and Preview):
   - `AUTH_SECRET`: generate with `openssl rand -base64 32`.
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: your admin login, created on the first deploy. The password needs 10+
     characters and can't be the example from Quick start.
   - Optional: `NEXT_PUBLIC_SITE_URL` once you add a custom domain (until then it defaults to the project's
     production domain), `RESEND_API_KEY` + `EMAIL_FROM`, `BLOB_READ_WRITE_TOKEN` (add a Blob store), `APL_*`, `CRON_SECRET`.
3. **Deploy**: push to `main`, or press Redeploy in Vercel.

**What the build does.** `vercel.json` runs `npm run vercel-build`, which runs `scripts/vercel-prepare.ts`
before `next build`. The pages prerender from the database during the build (with Cache Components, every product,
peptide and article route must prerender at least one page), so this step makes sure the database is ready:

- It stops early, naming the variable to set, when there's no hosted database or no `AUTH_SECRET`.
- It applies pending migrations on production deploys. Preview deploys never change the live schema; they only set
  up a brand-new database. A branch with a new migration says so in its preview build log.
- On the first deploy, when the database is empty, it seeds the catalogue, Peptide Library, Journal, the sample
  discount codes (review them in **Admin → Discounts**) and your admin account. It adds no demo customers or orders.
  It never seeds a database that holds any store data.

If Preview uses the same database as Production, preview deploys read live data, which is usually what you want for
a shop. To try `npm run vercel-build` locally, run it as is; it prepares `DATABASE_URL` (`local.db` by default).

## Project layout

```
app/(site)/        public site: shop, products, cart, checkout, learn, peptides, account, auth…
app/admin/         admin panel
components/        ui kit, site chrome, order parts, admin, shop, learn…
lib/db/            Drizzle schema + client      drizzle/   SQL migrations
lib/auth/          JWT session cookies (jose) + bcrypt
lib/actions/       server actions (cart, checkout, auth, account, admin/*)
lib/seed-data/     catalogue, peptide monographs, articles, demo data
public/images/     Higgsfield-generated brand, product, editorial & article imagery
proxy.ts           route protection for /account and /admin (Next 16 "proxy" = old middleware)
```

## Compliance note

The products are positioned as **topical cosmetics**. The education pages describe published research, say how strong the evidence is, and avoid therapeutic claims. The footer carries a TGA-style disclaimer. Before you launch, review all copy, the policies and the business details in **Admin → Settings** (ABN, bank details, PayID).
