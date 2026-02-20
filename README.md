# Gym Revenue OS

**Operational intelligence dashboard for gym owners.** Track MRR, reduce churn, automate member outreach, and grow revenue — all powered by your existing data.

---

## What's Included

| Feature | Details |
|---|---|
| **Revenue Dashboard** | MRR, ARR, ARPM, LTV, churn rate |
| **Member Retention** | AI risk scoring, at-risk member list, cohort analysis |
| **Attendance Analytics** | Class trends, utilization, most-active members |
| **Marketing** | AI recommendations with playbooks + email/SMS templates |
| **Reviews** | Google review tracking + sentiment analysis |
| **Integrations** | Stripe (real) + Booking/Reviews/Instagram (mock with real data shape) |
| **Automations** | Rule builder, dry-run mode, audit trail |
| **Jobs** | Ingestion job runner + history dashboard |
| **Multi-tenant** | Owner/Admin/Member RBAC, workspace switcher |
| **Demo Mode** | 1-click seed with 50 members, 6 months of data |

---

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + TypeScript
- **UI**: Tailwind CSS + shadcn/ui + Lucide React
- **Animations**: Framer Motion
- **Charts**: Recharts
- **Backend**: Next.js Server Actions + Route Handlers
- **Database**: PostgreSQL + Prisma ORM
- **Auth**: NextAuth v4 with credentials provider
- **Payments**: Stripe (subscriptions, invoices, webhooks)
- **Email**: Resend (falls back to console log if not configured)
- **SMS**: Twilio (falls back to console log if not configured)

---

## Quick Start (Local)

### Prerequisites

- Node.js 18+
- PostgreSQL database
- Git

### 1. Clone and install

```bash
git clone <repo-url>
cd gym-revenue-os
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
```

Edit `.env` with your values:

```env
# Required
DATABASE_URL="postgresql://postgres:password@localhost:5432/gym_revenue_os"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-32-char-secret"  # openssl rand -base64 32

# Optional (app works without these in mock mode)
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
OPENAI_API_KEY=""       # For AI-generated recommendations
RESEND_API_KEY=""        # For real emails
TWILIO_ACCOUNT_SID=""   # For real SMS
TWILIO_AUTH_TOKEN=""
TWILIO_FROM_NUMBER=""
```

### 3. Set up the database

```bash
# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed with demo data (creates demo user + 50 members + 6 months of data)
npm run db:seed
```

### 4. Start the development server

```bash
cd ~/gym && npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Demo login:**
- Email: `demo@gymrevenueos.com`
- Password: `demo123456`

---

## Stripe Setup

### Development (Test Mode)

1. Create a Stripe account at [stripe.com](https://stripe.com)
2. Get your test API keys from the Stripe Dashboard
3. Add to `.env`:
   ```
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...
   ```

### Stripe Webhooks (Local Testing)

Install the Stripe CLI and forward webhooks to your local server:

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

The CLI will output a webhook signing secret — copy it to `STRIPE_WEBHOOK_SECRET`.

**Events to enable in Stripe Dashboard:**
- `invoice.payment_succeeded`
- `invoice.payment_failed`
- `customer.subscription.deleted`
- `customer.subscription.updated`

### Connecting Stripe in the App

1. Go to **Integrations** page in the dashboard
2. Enter your Stripe Secret Key (restricted key recommended)
3. Click "Connect Stripe"
4. Data will sync automatically

---

## Demo Mode

The fastest way to see everything working:

1. Complete setup steps above
2. Run `npm run db:seed`
3. Log in with demo credentials
4. The dashboard is pre-populated with:
   - 50 gym members with realistic profiles
   - 6 months of attendance history
   - MRR/churn/retention snapshots
   - Member risk scores
   - Google review data with sentiment analysis
   - Instagram growth metrics
   - 3 automation rules (dry-run mode)
   - 4-6 AI recommendations

You can also click **"Reload demo data"** in the dashboard to regenerate all data.

---

## Project Structure

```
gym-revenue-os/
├── app/
│   ├── (auth)/               # Login + register pages
│   ├── (dashboard)/          # All dashboard pages
│   │   ├── dashboard/        # Executive summary
│   │   ├── revenue/          # MRR, ARR, churn
│   │   ├── retention/        # Risk scores, at-risk members
│   │   ├── attendance/       # Class analytics
│   │   ├── marketing/        # Recommendations + social
│   │   ├── reviews/          # Sentiment analysis
│   │   ├── integrations/     # Stripe + mock connectors
│   │   ├── automations/      # Rule builder + runs
│   │   ├── jobs/             # Ingestion job history
│   │   └── settings/         # Workspace + team
│   ├── (onboarding)/         # New user onboarding
│   ├── api/
│   │   ├── auth/             # NextAuth handler
│   │   ├── stripe/webhook/   # Stripe events
│   │   ├── jobs/run/         # Job execution API
│   │   └── seed/             # Demo data API
│   ├── layout.tsx
│   └── page.tsx              # Landing page
├── components/
│   ├── ui/                   # shadcn/ui components
│   ├── layout/               # App shell, sidebar, header
│   ├── dashboard/            # Dashboard-specific components
│   ├── charts/               # Recharts wrappers
│   ├── integrations/         # Integration cards + forms
│   ├── automations/          # Rule builder + cards
│   ├── jobs/                 # Job run button
│   └── settings/             # Settings forms
├── lib/
│   ├── actions/              # Server actions (mutations)
│   ├── ingestion/            # Stripe + mock data connectors
│   ├── metrics/              # Metrics computation engine
│   ├── risk/                 # Churn risk scoring
│   ├── recommendations/      # Recommendation generation
│   ├── automation/           # Automation rule runner
│   └── jobs/                 # Job runner + history
├── prisma/
│   ├── schema.prisma         # Full data model
│   └── seed.ts               # Demo data seed
├── types/                    # Shared TypeScript types
├── hooks/                    # Custom React hooks
└── middleware.ts             # Auth middleware
```

---

## Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `NEXTAUTH_URL` | ✅ | Your app URL (e.g., http://localhost:3000) |
| `NEXTAUTH_SECRET` | ✅ | Random 32-char secret for JWT signing |
| `STRIPE_SECRET_KEY` | Optional | Stripe secret key for real payment sync |
| `STRIPE_WEBHOOK_SECRET` | Optional | Webhook signing secret |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional | Stripe publishable key |
| `OPENAI_API_KEY` | Optional | For AI-generated recommendations |
| `RESEND_API_KEY` | Optional | For sending real emails |
| `RESEND_FROM_EMAIL` | Optional | From address for emails |
| `TWILIO_ACCOUNT_SID` | Optional | For sending real SMS |
| `TWILIO_AUTH_TOKEN` | Optional | Twilio auth |
| `TWILIO_FROM_NUMBER` | Optional | SMS from number |

---

## Deployment (Vercel + Neon)

### 1. Create a Neon PostgreSQL database

1. Sign up at [neon.tech](https://neon.tech)
2. Create a new project
3. Copy the connection string

### 2. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel
```

Or push to GitHub and connect via the [Vercel dashboard](https://vercel.com/new).

### 3. Set environment variables in Vercel

Add all required env vars in **Vercel Dashboard → Settings → Environment Variables**.

### 4. Run database migrations

```bash
# In your Vercel project settings, add a build command that runs migrations:
prisma generate && prisma db push
```

Or run migrations manually from your local machine pointing to the production database:

```bash
DATABASE_URL="postgresql://..." npx prisma db push
DATABASE_URL="postgresql://..." npx tsx prisma/seed.ts
```

### 5. Set up Stripe webhooks for production

1. Go to Stripe Dashboard → Webhooks
2. Add endpoint: `https://yourdomain.com/api/stripe/webhook`
3. Select events: `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.deleted`
4. Copy the signing secret to `STRIPE_WEBHOOK_SECRET`

---

## Switching from Mock to Real Connectors

### Booking System (e.g., Mindbody)

Replace `/lib/ingestion/booking-ingestion.ts` with your booking API:

```typescript
// Current: generates mock attendance data
// Replace with: API calls to Mindbody / Pike13 / Zen Planner

export async function syncBookingData(workspaceId: string) {
  const client = new MindbodyClient({ apiKey: process.env.MINDBODY_API_KEY });
  const visits = await client.getVisits({ startDate, endDate });
  // Map visits to AttendanceEvent records...
}
```

### Google Reviews

Replace `/lib/ingestion/reviews-ingestion.ts` with Google Places API:

```typescript
export async function syncReviewsData(workspaceId: string) {
  const response = await fetch(
    `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&key=${apiKey}`
  );
  // Map reviews to Review records with sentiment scoring...
}
```

### Instagram

Replace `/lib/ingestion/instagram-ingestion.ts` with Meta Graph API:

```typescript
export async function syncInstagramData(workspaceId: string) {
  const insights = await fetch(
    `https://graph.facebook.com/v18.0/${igUserId}/insights?...`
  );
  // Map to SocialMetric records...
}
```

---

## Scheduled Jobs (Production)

For production, set up cron jobs to run nightly ingestion. The simplest approach with Vercel:

1. Install `vercel-cron` or use Vercel Cron Jobs (Pro plan)
2. Add to `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron",
      "schedule": "0 2 * * *"
    }
  ]
}
```

3. Create `/app/api/cron/route.ts` that calls all ingestion jobs.

For BullMQ migration, replace `lib/jobs/runner.ts` with a BullMQ queue worker.

---

## Security Notes

- All database queries are scoped to `workspaceId` — data is properly isolated between tenants
- Stripe API keys are stored in the database (consider encrypting with `@prisma/field-encryption` for production)
- Server actions validate session before every mutation
- Zod validation on all inputs
- Webhook signatures are verified via Stripe's SDK

---

## Contributing

PRs welcome. Key areas for improvement:

- Add more chart types (cohort retention curves, heatmaps)
- Connect real ML model for churn prediction
- Add billing/subscription management for the SaaS itself
- Implement Stripe Connect for multi-gym billing
- Add mobile app companion

---

Built with ❤️ for gym owners who want data-driven operations without the complexity.
