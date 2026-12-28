import {readFile,writeFile} from 'node:fs/promises';
import {productDisplayName} from '../js/product-identity.js';
import {packPricing} from '../js/product-pricing.js';
import {shippingCharge} from '../js/shipping.js';
const root=new URL('../',import.meta.url),base='https://www.shivpremagencies.in';
const quoteProducts=JSON.parse(await readFile(new URL('content/catalogue-snapshot.json',root),'utf8')).products;
const reviewed = JSON.parse(await readFile(new URL('content/product-seo.json', root), 'utf8'));
function quoteProductName(p) {
 const seo = reviewed[p.sku];
 return p.category === 'fragrance-oil' && seo?.name === p.name && seo.category === p.category && /-Inspired\b/.test(seo.title)
  ? p.name + '-inspired' : productDisplayName(p);
}
const productPages=JSON.parse(await readFile(new URL('content/product-pages.json',root),'utf8'));
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const template=await readFile(new URL('shipping-delivery.html',root),'utf8');
const formatPrice = new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR'});
const candlePackPath = '500g-candle-fragrance-oils.html';
const supportDates = {
 'privacy.html': '2026-11-18',
 'wholesale-fragrance-oils.html': '2026-12-28',
 [candlePackPath]: '2026-12-13',
};
const exampleProducts = [
 ['C-039', 'Candle fragrance oil'],
 ['C-008', 'Candle fragrance oil'],
 ['FO-023', 'Perfume concentrate'],
 ['FO-048', 'Perfume fragrance oil'],
 ['AG-020', 'Agarbatti fragrance'],
 ['DH-005', 'Dhoop fragrance'],
 ['EO-013', 'Essential oil'],
 ['SD-027', 'Soap fragrance oil'],
];
const priceRows = [];
for (const [sku, use] of exampleProducts) {
 const product = quoteProducts.find(item => item.sku === sku);
 const url = productPages[sku];
 if (!product || !url) continue;
 const prices = [0.5, 1].map(kg => {
  const delivered = packPricing(product.price_per_kg, kg).total + shippingCharge(kg * 1000);
  return `<td>${formatPrice.format(delivered)}</td>`;
 });
 priceRows.push(`<tr><th scope="row"><a href="${esc(url)}">${esc(quoteProductName(product))}</a><small>${use} · ${sku}</small></th>${prices.join('')}</tr>`);
}
const priceComparison = priceRows.length ? `<section aria-labelledby="pack-price-heading">
<h2 id="pack-price-heading">Compare 500 g and 1 kg fragrance oil prices</h2>
<table class="quote-pack-prices">
 <caption>Example totals for one pack delivered within India, including GST and standard shipping.</caption>
 <thead><tr><th scope="col">Fragrance</th><th scope="col">500 g</th><th scope="col">1 kg</th></tr></thead>
 <tbody>${priceRows.join('\n')}</tbody>
</table>
<p>Shipping for multiple packs is calculated on their combined weight. Open a product to see its latest price, availability and other pack sizes.</p>
</section>` : '';
function page(path,title,description,body,parent){
 const url = base + '/' + path;
 const pageSchema = {'@type': parent ? 'CollectionPage' : 'WebPage', name: title, url, dateModified: supportDates[path]};
 const currentName = parent ? '500 g packs' : title;
 const trail = [{name: 'Home', path: '/'}, ...(parent ? [parent] : []), {name: currentName, path: '/' + path}];
 const breadcrumb = trail.map(({name,path}, index) => index === trail.length - 1
  ? `<span aria-current="page">${esc(name)}</span>`
  : `<a href="${esc(path)}">${esc(name)}</a>`).join('<span aria-hidden="true">/</span>');
 const breadcrumbId = url + '#breadcrumb';
 const schema = {'@context': 'https://schema.org', ...(parent
  ? {'@graph': [
   {...pageSchema, breadcrumb: {'@id': breadcrumbId}},
   {'@type': 'BreadcrumbList', '@id': breadcrumbId, itemListElement: trail.map(({name,path}, index) =>
    ({'@type': 'ListItem', position: index + 1, name, item: base + path}))},
  ]}
  : pageSchema)};
 let html=template.replaceAll('Shipping & Delivery',title).replaceAll('shipping-delivery.html',path);
 html=html.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,'$1'+description);
 html=html.replace(/<main[\s\S]*?<\/main>/,`<main id="main-content" class="policy-main"><nav class="product-breadcrumb" aria-label="Breadcrumb">${breadcrumb}</nav><h1>${title}</h1>${body}</main>`);
 html=html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">${JSON.stringify(schema)}</script>`);
 if (path !== 'privacy.html') html=html.replace('Skip to policy','Skip to content').replace('</head>','<link rel="stylesheet" href="/wholesale-quote.css"></head>');
 if (path === 'wholesale-fragrance-oils.html') html=html.replace('</body>','<script type="module" src="/js/wholesale-quote.js"></script></body>');
 return html;
}
await writeFile(new URL('privacy.html',root),page('privacy.html','Privacy & Ordering Notes','How Shiv Prem Agencies handles account, enquiry, order and payment information, service providers, optional analytics and privacy requests.',`
<p>Updated 18 November 2026. This notice explains how information is handled when you browse, enquire or order through www.shivpremagencies.in.</p>
<section><h2>Information used for your order and account</h2><p>We use the name, email, phone number, delivery address and order details you provide to respond to enquiries, process payment-confirmed orders, arrange delivery and help with order issues. Accounts can store addresses and order history. Guest checkout may create an authentication identifier so your order can be securely processed.</p><p>Your bag, favourites, sample selections and analytics preference may be stored in your browser. Clearing browser storage can remove these preferences.</p></section>
<section><h2>Service providers</h2><p>Supabase provides authentication and database services for accounts, enquiries and orders. Vercel hosts the website and provides website traffic measurement. Razorpay handles the payment interface and payment processing; payment references and verification status are used to reconcile your order. Delivery providers receive the contact and address details needed to deliver a parcel.</p><p>If you choose Google sign-in, Google shares the basic profile information needed to sign in through Supabase. We do not receive your Google password. These providers may process data in locations outside India, according to their services and terms.</p></section>
<section><h2>Optional store and Google Analytics</h2><p>If you allow analytics, our administrators can see a visit timeline showing storefront pages, selected links and controls, 15 seconds of visible page time, bag and sample selections, checkout and verified payment status. Each visit uses a random identifier that expires after 30 minutes of inactivity. Both guests and signed-in shoppers use this same system. The report excludes names, contact details, payment details, search and form text. Administrators can review the last 30 calendar days. Change your choice through Analytics preferences in the footer at any time.</p><p>Google Analytics product views, bag additions, checkout events and verified-purchase events are sent only after you allow optional analytics. These ecommerce events do not include your name, email, phone number or delivery address. You can decline or change your choice through Analytics preferences in the footer; essential order functions remain available.</p><p>Vercel website analytics operates separately from the optional Google Analytics events. Read <a href="https://vercel.com/docs/analytics/privacy-policy">Vercel’s analytics privacy information</a> and <a href="https://policies.google.com/privacy">Google’s privacy policy</a> for provider details.</p></section>
<section><h2>Retention and privacy requests</h2><p>Order and transaction records may need to be retained for fulfilment, accounting, dispute resolution and applicable recordkeeping requirements. Account and enquiry records are held in the connected services. There is no automatic deletion schedule stated here for all record types; contact us for information about a particular record.</p><p>You can request access to, correction of, or deletion of your account and personal information by emailing <a href="mailto:shivpremagencies16@gmail.com?subject=Privacy%20request">shivpremagencies16@gmail.com</a>. Include the account email or order reference, but do not send passwords or full payment-card details. We may need to verify your identity. Deletion may be limited where records must be retained under applicable law or for an unresolved transaction.</p></section>
<section><h2>Prices, payments and delivery</h2><p>Catalogue rates are per kilogram in Indian rupees; applicable GST and pack totals are shown during ordering. Shipping within India costs ₹50 for the first 100 g, plus ₹30 for each additional 100 g or part thereof, calculated on the combined order weight. The Discovery Box ships for ₹50. Orders are marked paid after payment verification, and dispatch generally takes 3–4 business days after payment confirmation.</p><p>See our <a href="/shipping-delivery.html">shipping policy</a>, <a href="/returns-refunds.html">returns and refund policy</a> and <a href="/terms-conditions.html">ordering terms</a>.</p></section>
<section><h2>Contact</h2><p>Shiv Prem Agencies, 510, Kirti Shikhar, Ansal Plaza, Janak Puri, New Delhi – 110058.</p><p>Customer support and grievance contact: Naman Sansi, Sales Manager. Email <a href="mailto:shivpremagencies16@gmail.com">shivpremagencies16@gmail.com</a> or call <a href="tel:+919599777465">+91 95997 77465</a>.</p></section>`));

await writeFile(new URL('wholesale-fragrance-oils.html',root),page('wholesale-fragrance-oils.html','Wholesale Perfume & Fragrance Oils in Delhi','Delhi fragrance oil supplier for perfume brands and product makers. Compare wholesale perfume and fragrance oils, 500 g to 10 kg, or request a quote.',`
<p>Buying fragrance oils in bulk? Choose a product code or describe the scent you need. Tell our New Delhi team what you make, how much you need and your delivery PIN. We’ll confirm pack options, available documents and the delivered price.</p>
<p class="quote-actions"><a class="quote-button" href="#quote">Request a bulk quote</a> <a href="#pack-price-heading">Compare delivered prices</a> <a href="?intent=sample#quote">Ask about a trial</a> <a href="?intent=documents#quote">Request documents</a></p>
<section aria-labelledby="perfume-wholesale-heading"><h2 id="perfume-wholesale-heading">Wholesale perfume oils for fragrance brands</h2><p>Explore concentrated fragrance oils for your finished perfume or attar formulation. Compare the scent profile, product code and available pack sizes before ordering. These are fragrance concentrates, not ready-to-wear perfumes.</p><ul><li><a href="/fragrance-fo-007-asma.html">Asma perfume oil (FO-007)</a></li><li><a href="/fragrance-fo-015-carmina.html">Carmina perfume oil (FO-015)</a></li><li><a href="/fragrance-fo-048-burberry-her.html">Burberry Her-inspired perfume oil (FO-048)</a></li></ul><p>Need a trial before a production order? <a href="?collection=fragrance-oil&amp;intent=sample#quote">Choose a perfume oil and ask about sampling</a>. Include your intended alcohol-based or oil-based formulation, requested quantity and delivery PIN code. Our team will confirm suitable options and availability.</p></section>
${priceComparison}
<p>Shopping for a candle batch? <a href="/500g-candle-fragrance-oils.html">Compare 500 g candle fragrance oils</a> by scent and delivered price.</p>
<section aria-labelledby="choose-collection"><h2 id="choose-collection">Compare oils and plan your first order</h2><ul>
<li><a href="/candle-fragrances.html">Candle fragrance oils</a>. Start with the <a href="/sample-box.html">seven-scent Discovery Box</a> to compare fragrances in your wax. Use the <a href="/guide-bulk-candle-fragrance-order.html">bulk candle oil planning guide</a> to turn your tested formula into a pack quantity.</li>
<li><a href="/fragrance-oils.html">Perfume fragrance oils</a>. These are concentrates for formulation. Read the <a href="/guide-choosing-perfume-fragrance-oils.html">perfume concentrate buying guide</a> before selecting a trial pack for your base.</li>
<li><a href="/agarbatti-fragrances.html">Agarbatti and dhoop fragrances</a>. Choose the agarbatti or dhoop range and include your base and process in the enquiry so the team can help you select a compound to trial.</li>
<li><a href="/essential-oils.html">Essential oils and ingredients</a>. Check whether the listing is an essential oil, carrier oil or another ingredient. Ask for the specifications you need for the exact product code before ordering.</li>
<li><a href="/soap-detergent-cosmetic-fragrances.html">Soap and detergent fragrance oils</a>. Compare pack prices or include the product code and base in your wholesale enquiry.</li>
</ul></section>
<section id="delhi-orders"><h2>Wholesale fragrance oil supply in Delhi NCR</h2><p>Our office is at 510, Kirti Shikhar, Ansal Plaza, Janak Puri, New Delhi – 110058. We supply perfume concentrates, candle fragrance oils and other fragrance ingredients to product makers. Customers in Janakpuri, Vikaspuri, Uttam Nagar and wider Delhi NCR can contact us about pack sizes, sampling, bulk quotations and delivery. Please confirm office visits and stock with our team first.</p><p>For a candle trial, the <a href="/fragrance-c-008-orange-cinnamon.html">Orange Cinnamon candle fragrance page</a> lists pack prices, and the <a href="/sample-box.html">Discovery Box</a> lets you choose seven scents to compare in your wax. For perfume formulation, start with a concentrate such as <a href="/fragrance-fo-048-burberry-her.html">Burberry Her-inspired perfume oil</a>. Each product page carries the code you need to reorder the same oil.</p><p>For an order going to Old Delhi or another Delhi neighbourhood, include the delivery PIN code and the date you need it. Call <a href="tel:+919599777465">+91 95997 77465</a> to check stock and courier timing before paying for a time-sensitive order.</p></section>
<section aria-labelledby="delhi-buyer-faq"><h2 id="delhi-buyer-faq">Questions for fragrance manufacturers in Delhi</h2><h3>Can perfume manufacturers request a bulk quotation?</h3><p>Yes. Choose your preferred perfume oil or send a shortlist with the required weight, intended formulation and delivery PIN. <a href="?collection=fragrance-oil#quote">Prepare a perfume concentrate enquiry</a>.</p><h3>Do you supply fragrances for soap, detergent, incense and candles?</h3><p>Explore the <a href="/soap-detergent-cosmetic-fragrances.html">soap and detergent fragrance oils</a>, <a href="/agarbatti-fragrances.html">incense compounds</a> and <a href="/candle-fragrances.html">candle fragrance oils</a>. Choose based on your finished product and ask about suitability before ordering.</p></section>
<section><h2>Pack sizes and minimum online quantity</h2><p>Standard fragrance packs start at 500 g and run up to 10 kg per product. For a different quantity or production requirement, request a quotation with the SKU and required weight. Kilograms and litres are different measurements; we do not assume a volume conversion.</p></section>
<section><h2>Prices, GST and shipping</h2><p>Catalogue rates are per kilogram before 18% GST. Product pages show pack totals including GST; checkout shows tax and shipping separately. Share your business billing details and GSTIN with our team for invoicing requirements before placing a business order.</p><p>Shipping within India is ₹50 for the first 100 g plus ₹30 for each additional 100 g or part thereof, using combined order weight. A 500 g order ships for ₹170; 1 kg ships for ₹320. See the <a href="/shipping-delivery.html">shipping policy</a>.</p></section>
<section><h2>Sample before ordering production quantities</h2><p>Choose seven different 10 ml samples in the <a href="/sample-box.html">Discovery Box</a> for ₹999 including GST, plus ₹50 shipping. Mix candle, agarbatti, dhoop, soap and detergent fragrances with essential oils and ingredients. Contact us separately for perfume concentrate trials. For incense trials, <a href="/guide-agarbatti-fragrance-samples.html">compare samples and record the product code</a> before ordering.</p></section>
<section><h2>Dispatch and product documents</h2><p>Orders generally dispatch within 3–4 business days after successful payment confirmation. Courier transit time depends on the destination. Confirm any deadline before payment.</p><p>Ask which IFRA documents and safety data sheets are available for your product and intended use. Include the SKU and intended finished product when asking for the certificate. Ask separately for product specifications, the SDS and batch documents where needed. Use the <a href="/guide-fragrance-oil-ifra-sds-coa.html">IFRA, SDS and COA request checklist</a> to specify what you need.</p></section>
<section id="quote" aria-labelledby="quote-heading"><h2 id="quote-heading">Send a request to our team</h2><p>Choose a sample request, bulk quotation or documents. Tell us the product code or fragrance you need, your application and delivery PIN. Submit directly to our team and keep your receipt reference.</p>
<form id="wholesale-quote-form" class="quote-form" method="post" action="/api/wholesale-enquiry">
<label for="quote-intent">What do you need?<select id="quote-intent" name="intent"><option value="quote">Bulk quotation</option><option value="sample">Sample request</option><option value="documents">Product documents</option></select></label>
<label hidden aria-hidden="true">Leave blank<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="quote-wide" for="quote-collection">Collection<select id="quote-collection"><option value="">All collections</option><option value="candle">Candle fragrances</option><option value="fragrance-oil">Perfume oils</option><option value="essential-oil">Essential oils and ingredients</option><option value="soap-detergent">Soap &amp; detergent</option><option value="agarbatti">Agarbatti and dhoop fragrances</option></select></label>
<label class="quote-wide" for="quote-product">Product and code<select id="quote-product" name="sku"><option value="">Help me choose — describe your requirement below</option>${quoteProducts.map(p=>`<option value="${esc(p.sku)}" data-collection="${esc(p.category)}" data-name="${esc(quoteProductName(p))}" data-rate="${Number(p.price_per_kg)}" data-page="${esc(productPages[p.sku])}" data-application="${esc(p.category==='soap-detergent'?'Soap or detergent':p.category==='candle'?'Candle making':p.category==='fragrance-oil'?'Perfume formulation':p.category==='essential-oil'?'Ingredient evaluation':'Agarbatti or dhoop making')}">${esc(p.sku)} · ${esc(quoteProductName(p))}</option>`).join('')}</select></label>
<label data-quote-quantity for="quote-quantity">Required quantity (kg)<input id="quote-quantity" name="quantity" type="number" min="0.5" max="10000" step="0.001" value="1" required><small>Online packs start at 500 g. Larger orders need confirmation.</small></label>
<label for="quote-application">Intended application<input id="quote-application" name="application" maxlength="120" required placeholder="For example, candle making"></label>
<div class="quote-wide" id="quote-preview" role="status" hidden></div>
<label for="quote-pin">Delivery PIN code<input id="quote-pin" name="pin" inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" autocomplete="postal-code" required placeholder="6-digit Indian PIN code"></label>
<label for="quote-date">Required-by date (optional)<input id="quote-date" name="deadline" type="date"><small>We will confirm whether your deadline is possible.</small></label>
<label for="quote-name">Your name<input id="quote-name" name="name" autocomplete="name" maxlength="100" minlength="2" required></label>
<label for="quote-email-address">Email (email or phone required)<input id="quote-email-address" name="email" type="email" autocomplete="email" maxlength="180"></label>
<label for="quote-phone">Phone or WhatsApp number<input id="quote-phone" name="phone" type="tel" autocomplete="tel" maxlength="25"></label>
<label class="quote-wide" for="quote-notes"><span id="quote-notes-label">Describe the fragrance you need</span><textarea id="quote-notes" name="notes" maxlength="1500" rows="3" placeholder="Ask about trial options, SKU-specific SDS or IFRA information, or GST invoicing."></textarea></label>
<button class="quote-button" type="submit" disabled>Send request to our team</button></form>
<div id="quote-result" class="quote-result" hidden><label for="quote-message">Your enquiry draft</label><textarea id="quote-message" readonly rows="10"></textarea><div class="quote-actions"><button id="quote-copy" class="quote-button" type="button">Copy enquiry</button><a id="quote-email" class="quote-button" href="mailto:shivpremagencies16@gmail.com">Open email draft</a></div><p>Add your application, delivery PIN and any deadline before sending the draft yourself.</p></div><p id="quote-status" tabindex="-1" role="status" aria-live="polite"></p><p><a id="quote-whatsapp" href="https://wa.me/919599777465" target="_blank" rel="noopener">Prepare a WhatsApp message</a></p>
<noscript><p>Email your product code, quantity, intended application and delivery PIN code to <a href="mailto:shivpremagencies16@gmail.com">shivpremagencies16@gmail.com</a>.</p></noscript>
<p>Prefer to talk? Call <a href="tel:+919599777465">+91 95997 77465</a> or <a href="mailto:shivpremagencies16@gmail.com">email customer support</a>.</p><p>Shiv Prem Agencies, 510, Kirti Shikhar, Ansal Plaza, Janak Puri, New Delhi – 110058.</p></section>`));

const candlePackSkus = ['C-039', 'C-042', 'C-004', 'C-015', 'C-030', 'C-027', 'C-031', 'C-013', 'C-008', 'C-020'];
const candlePackRows = [];
for (const sku of candlePackSkus) {
 const product = quoteProducts.find(item => item.sku === sku && item.category === 'candle');
 const url = productPages[sku];
 if (!product || !url) continue;
 const price = packPricing(product.price_per_kg, 0.5).total;
 const delivered = price + shippingCharge(500);
 const profile = product.description ? `<small>${esc(product.description)}</small>` : '';
 candlePackRows.push(`<tr><th scope="row"><a href="${esc(url)}#buy">${esc(productDisplayName(product))}</a>${profile}</th><td>${formatPrice.format(price)}</td><td>${formatPrice.format(delivered)}</td></tr>`);
}
await writeFile(new URL(candlePackPath, root), page(
 candlePackPath,
 'Buy 500 g Candle Fragrance Oils in India',
 'Compare 500 g candle fragrance oils by scent and delivered price. Shop vanilla, coffee, lavender and more with GST-inclusive pricing and delivery in India.',
 `<p>Compare 500 g packs of candle fragrance oil for small production runs. These oils are listed by weight, and each product page shows its full range of pack sizes.</p>
 <section aria-labelledby="candle-pack-prices">
 <h2 id="candle-pack-prices">Compare 500 g packs by scent and delivered price</h2>
 <table class="quote-pack-prices">
 <caption>Prices include 18% GST. Delivery totals are for one 500 g pack sent within India.</caption>
 <thead><tr><th scope="col">Fragrance</th><th scope="col">Pack</th><th scope="col">Delivered</th></tr></thead>
 <tbody>${candlePackRows.join('\n')}</tbody>
 </table>
 <p>Shopping for more than one fragrance? Shipping is calculated on the combined order weight. <a href="/shipping-delivery.html">See delivery rates</a> or <a href="/candle-fragrances.html">browse all candle oils</a>.</p>
 </section>
 <section><h2>Decide between samples, 500 g and 1 kg</h2>
 <p>Use the <a href="/sample-box.html">seven-scent Discovery Box</a> if you are still comparing fragrances in wax. Once your trials are approved, use the <a href="/guide-bulk-candle-fragrance-order.html">bulk ordering worksheet</a> to estimate how much of each oil your production run needs. For multiple pack sizes or a larger order, <a href="/wholesale-fragrance-oils.html">compare wholesale prices and request a quote</a>.</p>
 </section>`,
 {name: 'Candle fragrance oils', path: '/candle-fragrances.html'}));
