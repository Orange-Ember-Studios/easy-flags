# Easy Flags - Astro Application

A modern, performant feature flag management platform built with Astro, React, and TailwindCSS.

---

## 📖 Complete Documentation

Looking for deep dives? Check out our organized documentation structure in the **[docs/](docs/index.md)** folder:

- **[🚀 Quick Start](docs/intro.md#quick-start)**
- **[📊 Analytics Guide](docs/features/analytics/overview.md)**
- **[🔐 Security & Permissions](docs/features/permissions.md)**
- **[💳 Pricing & Billing](docs/features/pricing-system.md)**
- **[🔧 Database Setup](docs/getting-started/database-setup.md)**

---

## ⚡ Quick Start

```bash
# Install dependencies
pnpm install

# Start development server (http://localhost:3000)
pnpm run dev

# Build for production
pnpm run build

# Start production server (Cloudflare Workers via Wrangler)
pnpm run dev
```

## ☁️ Deployment (Cloudflare Workers + D1)

Production target is Cloudflare Workers (`@astrojs/cloudflare`) with a D1 database binding named `DB`. Local development and tests continue to use the LibSQL `file:` driver.

### Database

```bash
# Remote D1 schema + seed (idempotent)
pnpm db:init:remote

# Local LibSQL file (existing flow)
pnpm db:init

# Verify remote row counts
pnpm db:counts:remote
```

### Deploy preview (workers.dev)

```bash
pnpm build
npx wrangler deploy
```

Secrets are configured with `wrangler secret put` (names only):

- `JWT_SECRET` (required)
- `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENT_SECRET` (placeholders until production values are set)
- `RESEND_API_KEY` (optional)

Non-secret vars (`SITE_URL`, `PUBLIC_WOMPI_PUBLIC_KEY`, `WOMPI_PUBLIC_KEY`, `EMAIL_FROM`) live in `wrangler.jsonc` under `vars`.

`CORS_ALLOWED_ORIGINS` (optional, comma-separated) allowlists browser origins for the public feature-evaluation API (`/api/features/[featureKey]/evaluate`); when it is not set, the request's `Origin` is reflected back.

> Domain flip (`easy-flags.orangeember.com`) is a separate, owner-approved step: add the custom domain/route in Cloudflare, set production secrets, and remove the Vercel project settings.

## 🌟 Key Features

- 🚀 **Lightning-fast SSR** - Astro's server-side rendering
- ⚛️️ **React Components** - Interactive UI elements
- 📊 **Multi-tenant Architecture** - Space and team management
- 🔐 **Secure JWT Auth** - HTTP-only cookies
- 📊 **Built-in Analytics** - Tracking and observability
- 🌙 **Modern Dark Theme** - Beautiful default UI

---

## 🛠 Project Structure

- `src/api` - API endpoints
- `src/components` - React UI components
- `src/pages` - Astro pages (auto-routed)
- `src/utils` - Shared logic and helpers
- `docs/` - Comprehensive technical documentation

---

## 📄 License

MIT
