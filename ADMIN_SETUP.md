# Shiv Prem Agencies - live admin setup

The storefront and `/admin.html` are ready for Supabase. The account, order, enquiry and product data are deliberately not stored in the browser; they require one connected database.

1. Create a new Supabase project for Shiv Prem Agencies.
2. In Supabase **SQL Editor**, run `supabase/schema.sql` in full.
3. In Supabase **Authentication > URL Configuration**, add the final Vercel domain as the site URL and redirect URL.
4. In Vercel, open the **shiv-prem-agencies** project and add these production environment variables from Supabase **Settings > API**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Redeploy the Vercel project so the connection is included in the site build.
6. Create your account on the storefront. In Supabase SQL Editor, run the final commented command in `schema.sql`, replacing it with your email, to promote your account to `admin`.
7. Sign in at `/admin.html`, click **Import 70-item catalogue**, and the approved candle catalogue will move into the live database. From then on, use the dashboard to edit pricing, manage images and add products.

The `service_role` key must never be put into Vercel public environment variables or frontend code. The website only uses the restricted Supabase anon key, and database policies keep admin controls limited to admin accounts.
