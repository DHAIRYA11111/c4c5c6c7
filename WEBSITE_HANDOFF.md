# Shiv Prem Agencies website

Production project: **shiv-prem-agencies**. Website: https://www.shivpremagencies.in

## Everyday changes

Open `/admin.html` and sign in with your administrator account.

- **Products:** search or filter the catalogue, then Edit. Choose a photograph or paste a public image URL, check the preview, and Save changes. Photographs are resized automatically. A save error is shown in the form; a failed save never reports success.
- **Site content:** change the announcement, hero photograph or video, collection photographs and slideshow. Choose up to three candle and three agarbatti products for the homepage. Leave a slot empty for an automatic pick.
- **Orders:** see the customer, products, quantities, delivery address, date and payment state. Update fulfilment status. Payment confirmation is managed by the server.
- **Enquiries:** follow up on the contact form and sample requests.
- **Customers:** review customer accounts and their saved delivery addresses.

Product images uploaded by you take precedence over supplied catalogue images. Products without their own photograph use a clearly labelled fragrance illustration. Replace that illustration by editing the product in admin.

## Before accepting live payments

The visual redesign is independent of the remaining private service configuration. Apply `supabase/schema.sql` through the project's SQL Editor to update image permissions, admin access, order calculation and saved carts. Add the private payment credentials in Vercel, then configure the Razorpay notification and perform a test payment. See `PAYMENTS_SETUP.md` for exact names and instructions. Never paste secret keys into website content or variables beginning with `VITE_`.

The schema preserves existing product, order and customer rows. No customer data, products or prices were deleted for the redesign. No live payment or authenticated upload was made during validation.

## Verification

Run `npm run build` for the production build and `npm test` for payment verification tests. Desktop and phone browser checks cover navigation, catalogue filters/sorting, product details, custom quantity pricing, saved items, shopping bag, gallery controls and account forms.

The sitemap is `/sitemap.xml`. Submit it through the business owner's Google Search Console account. The dashboard is marked noindex; search ranking and indexing are not guaranteed by adding metadata.

## Individual 10 ml bottles

Every candle and agarbatti fragrance now offers a 10 ml bottle. Its default price before GST is the current per-kilogram catalogue price divided by 100 and rounded to two decimals, as requested. GST is added at checkout. In the admin panel, edit a product and enter a 10 ml price override to set a specific pre-GST price; leave the field blank to restore automatic pricing. The existing ₹999 seven-sample discovery box is separately priced.

The `supabase/ten-ml.sql` migration was applied to production. The database calculates all amounts and preserves 10 ml and kilogram quantities as separate lines; the live database test used a rolled-back transaction.

## Guest checkout and Buy now — 2 November 2026

Buy now is available on catalogue cards, homepage featured products, all-products cards and individual product pages. It opens delivery details directly; the seven-sample box also uses guest checkout. Supabase anonymous sessions retain order ownership and existing payment verification. The production profile trigger was updated using `supabase/guest-checkout.sql`, and anonymous sign-ins are enabled. Admin login remains protected.

The original DM Sans and Cormorant Garamond fonts and weights are preserved. Only selected hero, catalogue and section heading emphasis is upright. `readable-storefront.css` also controls the full-width top banner and new purchase buttons. Build, site audit and 43 tests passed. Guest backend access and the live delivery flow were checked without making a payment.
