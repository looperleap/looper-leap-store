# LOOPER LEAP Store — Starter

Premium responsive Next.js storefront starter with home, category/shop pages, product details, browser cart, COD checkout, Supabase order storage, and a password-gated starter admin for manual product pricing and stock management.

## Important status
This is a **starter project, not a finished production e-commerce platform**. Supabase must be configured before admin product management and order saving work. Demo products are shown until then. Online payments are intentionally disabled. Razorpay server-side order creation, signature verification and webhooks must be implemented and tested before accepting online payments. Shiprocket shipping/tracking, customer OTP login, account/order history, wishlist, reviews, coupon redemption, returns/refunds UI, notifications, invoices, tax configuration, analytics and production security hardening are not implemented yet.

## Setup
Requires Node.js 20+. Run `npm install`, copy `.env.example` to `.env.local`, fill the Supabase URL and service-role key, set a strong unique `ADMIN_PASSWORD`, then run `npm run dev`.

In Supabase SQL Editor run `supabase/schema.sql`. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only; never prefix it with `NEXT_PUBLIC_` or expose it in the browser.

## Deploy
Upload the **contents of this folder**, not the ZIP itself, to the private GitHub repository. Import that repository in Vercel as a Next.js project. Add the environment variables in Vercel project settings and redeploy. Add `looperleap.com` and `www.looperleap.com` in Vercel Domains, then copy the exact DNS records Vercel provides into Spaceship DNS.

## Routes
`/` home · `/shop` catalogue · `/product/[slug]` details · `/cart` · `/checkout` COD · `/admin` starter admin.
