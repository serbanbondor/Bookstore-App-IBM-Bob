# Paper & Poetry: online bookstore

A full-stack e-bookstore built from the capstone wireframes: browse by category and brand, view a book, add to cart, check out with an address, coupon and gift points, pay (card / UPI / wallet), see a purchase confirmation, then review order history with **Buy Again** and **cancel within 48 hours**.

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router (dark theme, responsive, accessible) |
| Backend | Node.js 22+, Express 5, zod validation, helmet, pino logging |
| Database | PostgreSQL (embedded for local dev; any PostgreSQL via `DATABASE_URL`) |
| Tests | Vitest + Supertest (API, real PostgreSQL), Vitest + Testing Library (UI) |
| API contract | [`docs/openapi.yaml`](docs/openapi.yaml) (OpenAPI 3.0) |
| Data model | [`docs/data-model.md`](docs/data-model.md), DDL in [`backend/migrations/001_init.sql`](backend/migrations/001_init.sql) |

![Home](docs/screenshots/home.png)

## Wireframe to feature map

| Wireframe / journey step | Where |
|---|---|
| 1. Login page, user authentication | `/login`, `/register`; scrypt password hashing, httpOnly `SameSite=Strict` session cookie |
| 2. Order history with **Buy In Again**; recommendations from order history | `/orders`; "Recommended for You" shelf on `/` |
| 3 / 5. Select category, access catalogue per category | Category sidebar (19 categories) |
| 6. Browse the brands | Brand (publisher) filter, publisher link on the book page |
| 7. Select product with **tentative delivery date**; related products | `/books/:id` with "Related Reads" |
| 8. Add to basket | Add to Cart; `/checkout` shows the basket with quantity controls |
| 9. Select delivery address | Address form or "Use Saved Address" |
| 10. Initiate payment with the right option; redeem gift points | `/payment` (Credit card, Debit card, UPI, Wallet); gift points and coupon on `/checkout` |
| 11 / 12. Payment and purchase confirmation; cancel within 48 hrs | `/confirmation/:id`; Cancel Order on `/orders` |
| Footer on every page | `Footer` component |

Also from the wireframes: search, language/format/price/sort filters, reviews (100 characters, 1-5 stars), wishlist, writers. Prices are in euros (EUR); the catalogue includes English, French, German, Italian, Romanian and Spanish books.

## Run locally

Prerequisites: Node.js 22 or newer. No separate database install is needed.

```bash
# 1. API (starts an embedded PostgreSQL on 127.0.0.1, migrates, seeds 47 books) -> http://127.0.0.1:4000
cd backend
npm install
cp .env.example .env        # optional; set DEMO_USER_PASSWORD (12+ chars) to also get a demo user
npm run dev

# 2. Web app (second terminal) -> http://127.0.0.1:5173
cd frontend
npm install
npm run dev
```

With `DEMO_USER_PASSWORD` set, the seed creates `demo@bookworm.example` with a short order history so Buy Again and personalised recommendations can be tried immediately. Otherwise just register in the UI.

To use your own PostgreSQL instead, set `DATABASE_URL` (use TLS) and run `npm start`, or `npm run db:migrate && npm run db:seed`.

### Demo payment gateway
No real payment is made. Card numbers are validated (Luhn, expiry) and **never stored**: only the last four digits and a gateway reference are kept. Use card `4242 4242 4242 4242` for success and `4000 0000 0000 0002` to see a declined payment. Sample coupons: `WELCOME5` (€5 off orders above €15), `READMORE2` (€2 off).

### Pricing rules
Subtotal + 12% tax + delivery (€3.99, free from €25), minus coupon, minus gift points (1 point = €0.10). Earn 1 point per €10 paid. Cancelling returns redeemed points and removes earned ones.

## Test and validate

```bash
cd backend  && npm test && npm run lint     # 37 API tests against a real (embedded) PostgreSQL
cd frontend && npm test && npm run lint && npm run build   # 13 UI tests
```

## Security notes
Aligned with the project security policy:
- Services bind to `127.0.0.1` only; startup fails if `HOST` is set to all interfaces.
- No secrets in code. The embedded dev database password is randomly generated and stored in a `0600` file under the git-ignored `backend/.pgdata/`. `.env` is git-ignored.
- Passwords: scrypt with per-user salt, constant-time compare, dummy hash on unknown users; sessions use 256-bit random tokens stored only as SHA-256 hashes, 8 hour expiry, server-side logout.
- Cookies: `httpOnly`, `SameSite=Strict`, `Secure` in production. Login/register are rate limited.
- All input validated server-side with zod allowlists; all SQL is parameterised; search wildcards are escaped.
- Authorisation on every private route; orders, addresses and carts are always scoped to the session user.
- Generic client error messages; details logged server-side only; secrets and card fields are redacted from logs.
- `helmet` security headers (CSP, nosniff, HSTS); `npm audit` reports 0 vulnerabilities for both apps; dependencies are on current stable releases and lockfiles are committed.

### Before production
This is a capstone build. For a real deployment: serve over TLS 1.2+ (reverse proxy/ingress), set `NODE_ENV=production`, supply `DATABASE_URL` from a secret store, replace the simulated gateway in `backend/src/services/payment.js` with a PCI-compliant provider (hosted fields so card data never touches this API), add MFA/OIDC login per policy, and add a container build from Red Hat UBI minimal images running as non-root.

## Project layout
```
backend/   Express API, migrations, seed, tests
frontend/  React app, tests
docs/      openapi.yaml, data-model.md, screenshots/
```
