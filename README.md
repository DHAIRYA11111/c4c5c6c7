# Shiv Prem Agencies storefront

Production source for [Shiv Prem Agencies](https://www.shivpremagencies.in/). The storefront uses Vite and is hosted on Vercel. Supabase provides the live catalogue, account and order data. Razorpay handles payment.

## Develop and build

Use Node.js 24.x, matching the Vercel project. Run `npm ci` and `npm run dev` for local development. Run `npm run build` and `npm run audit:site` to verify a release. The production build uses the live Supabase catalogue when configured.

Set environment variables in Vercel or in a gitignored local environment file. See [admin setup](ADMIN_SETUP.md), [Google sign-in setup](GOOGLE_SIGN_IN_SETUP.md) and [payments setup](PAYMENTS_SETUP.md) for variable names and access requirements.

## Shipping release

The [November 12, 2026 database migration](supabase/2026-11-12-shipping-regular-prices.sql) is already applied to the production Supabase project. It restores regular rates and calculates shipping in the order RPCs. For another environment, apply it after the existing catalogue, Discovery Box and first-order offer migrations.

Bulk shipping is ₹50 for the first 100 g plus ₹30 for each additional 100 g or part thereof, based on combined order weight. The Discovery Box ships for ₹50.


## GitHub and Vercel

This repository contains the storefront source synchronized from the December 24, 2026 production deployment, including its pages, generators, serverless API handlers and public assets.

Vercel project `shiv-prem-agencies` is connected to this repository. Changes committed to `main` trigger a production build; other branches receive preview deployments. Run `npm ci` and `npm run audit:release` before merging changes. Keep the Vercel framework preset at Vite and the project root at the repository root. The build and routing configuration lives in `vercel.json`.

Environment variables remain in Vercel and gitignored local environment files. Supabase stores live customer accounts, orders, stock and catalogue data separately; database contents are not a GitHub backup. Never commit environment files, payment secrets or Supabase service role keys.
