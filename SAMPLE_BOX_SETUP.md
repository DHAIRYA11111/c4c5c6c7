# Fragrance discovery box

The storefront now has `/sample-box.html`: seven distinct candle fragrance oils,
10 ml each, for **₹999 including GST**. The sample order is separate from the
customer's existing kilogram-priced shopping bag.

## One-time database update

1. Open the Shiv Prem Agencies project in Supabase.
2. Open **SQL Editor → New query**.
3. Copy the complete contents of `supabase/sample-box.sql`, paste and run it.
   The updated full `supabase/schema.sql` also contains this migration, so either
   run the full schema or this smaller update. It is safe to run again.

This adds an authenticated `create_sample_order` function. It validates seven
unique, active candle products and fixes the final total server-side at ₹999.
The order includes a one-box quantity and a snapshot of all seven product names,
SKUs and 10 ml volumes. Existing orders and product records remain intact.

## Payments and availability

Follow `PAYMENTS_SETUP.md` to finish private payment credentials and the signed
webhook. The page uses the existing verified Razorpay payment flow; a click or
an unverified browser response never marks an order paid.

Until the database function is installed, sample checkout displays a clear
message and keeps the visitor's selection. The visitor can send that selection
using the enquiry form; it saves an enquiry in the admin dashboard and does not
claim to place a paid order.

The chooser uses active candle products from the live catalogue. Making a
product inactive removes it from sample ordering too. An unavailable product is
checked again before payment; it cannot be ordered just because it remains in a
visitor's old saved selection.

## Verify before taking customer orders

- Sign in with a customer account, choose seven distinct fragrances, and enter
  a delivery address. Confirm the saved order totals ₹999, with ₹846.61 subtotal
  and ₹152.39 included GST.
- Use Razorpay test mode to complete and cancel payments. Check the admin order
  includes **1 box** and all seven named **10 ml** samples.
- Confirm a retry does not create a second order with the same checkout reference.
- Verify a saved address works and an enquiry is actually received in admin.

The sample-box migration was installed in production on 31 October 2026. A transaction test verified seven selected samples, ₹999 including GST, one box and retry protection; every test write was rolled back. The private Supabase server key was configured in Vercel Production. All 25 automated checks pass. No real payment or enquiry was submitted. A completed customer payment and the independent Razorpay webhook still require end-to-end validation. Product image presentation may differ from actual packaging.
