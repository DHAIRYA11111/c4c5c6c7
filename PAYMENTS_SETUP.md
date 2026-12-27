# Payments and database setup

The website creates an order from the current database prices, then asks Razorpay to collect that exact amount. Customers must sign in before paying. Only the server can confirm an order as paid.

## 1. Apply the database setup

Open this project's Supabase dashboard → SQL Editor. Run the complete contents of `supabase/schema.sql`. It can be run again safely; it preserves existing products, customers and orders.

This also fixes product-image permissions, restricts website changes to administrators, prevents customers from promoting themselves to admin, and creates the saved-cart table.

After creating your account through the website, give that account admin access by running the following in the Supabase SQL Editor. Replace the example email with your own account email:

```sql
update public.profiles set role = 'admin' where email = 'you@yourcompany.com';
```

Do not give customer accounts the admin role.

## 2. Add the environment variables in Vercel

Open **Shiv Prem Agencies** in Vercel → Settings → Environment Variables. Add the following to Production and Preview, then redeploy the project.

| Name | Value to paste | Browser access |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL | Public |
| `VITE_SUPABASE_ANON_KEY` | Supabase publishable key or legacy anon key | Public |
| `SUPABASE_URL` | The same Supabase project URL | Server |
| `SUPABASE_SECRET_KEY` | Supabase secret key | Server only |
| `RAZORPAY_KEY_ID` | Razorpay API Key ID | Returned to Checkout; safe to be public |
| `RAZORPAY_KEY_SECRET` | Matching Razorpay API Key Secret | Server only |
| `RAZORPAY_WEBHOOK_SECRET` | A separate secret you create for the webhook in the next step | Server only |

Find the Supabase URL under your project's Connect dialog, or Project Settings → Data API. Find the publishable and secret keys under Project Settings → API Keys. A legacy Supabase service-role key can be stored as `SUPABASE_SERVICE_ROLE_KEY` instead of `SUPABASE_SECRET_KEY`.

Find the Razorpay key pair under Razorpay Dashboard → Account & Settings → API Keys. Use a matching test pair while testing and replace both together with a live pair when ready. `VITE_RAZORPAY_KEY_ID` is optional; the website now receives the public key ID from its server.

Never put a Supabase secret/service-role key, the Razorpay key secret, or webhook secret in a variable beginning with `VITE_`. That prefix makes the value available to website visitors.

## 3. Connect payment notifications

In Razorpay Dashboard → Account & Settings → Webhooks, add:

- URL: `https://www.shivpremagencies.in/api/razorpay-webhook`
- Event: `payment.captured`
- Secret: the same separate value saved as `RAZORPAY_WEBHOOK_SECRET` in Vercel.

Enable automatic capture in Razorpay's payment capture settings. An authorised payment is not shown as paid until Razorpay reports that it has been captured.

The notification confirms a payment even if the customer closes the browser immediately after paying. A cancelled order stays cancelled if a late payment arrives, with its payment recorded for the administrator to review.

## 4. Verify before accepting live payments

With test keys, sign in as a customer, add a real database product, complete checkout and confirm the same order appears as paid in both the customer account and admin dashboard. Confirm its quantity, 18% GST and total. Test an unsuccessful payment and closing the payment window too; these must not show as paid. Repeat with a real low-value transaction only once the business is ready to accept live payments.

This implementation has been checked locally with mocked gateway responses. No live charge, external database change or webhook registration is performed by the code changes themselves.

Implementation references: [Razorpay Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/), [Razorpay webhook validation](https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md), [Vercel request bodies](https://vercel.com/kb/guide/how-do-i-get-the-raw-body-of-a-serverless-function).
