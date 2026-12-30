import {BOTTLE, packLabel, packPricing} from '../js/product-pricing.js';
import {BOTTLE_SHIPPING, shippingCharge} from '../js/shipping.js';
import {isSampleProduct, sampleRange, SAMPLE_RANGES} from '../js/sample-box-model.js';
import {scentDirections} from '../js/scent-directions.js';
import {scentProfile} from '../js/scent-guide.js';

const ranges = {'fragrance-oil': 'Perfume oils', ...SAMPLE_RANGES};
const featured = ['C-039','FO-023','SD-027','AG-020','DH-005','EO-013','FO-048','C-008'];
const rank = sku => featured.includes(sku) ? featured.indexOf(sku) : featured.length;
const packs = [BOTTLE, 0.5, 1, 5];

// Render the product links and prices at build time, even for buyers without JavaScript.
export function wholesaleCatalogue(products, pages, displayName, esc, money) {
  const items = products.filter(p => p.active !== false && pages[p.sku] && p.price_per_kg > 0)
    .sort((a,b) => rank(a.sku) - rank(b.sku) || a.name.localeCompare(b.name, 'en-IN'));
  if (!items.length) return '';
  const rows = items.map(p => {
    const range = sampleRange(p);
    const notes = scentProfile(p)?.notes?.join(' · ');
    const prices = packs.map(pack => {
      const shipping = pack === BOTTLE ? BOTTLE_SHIPPING : shippingCharge(pack * 1000);
      const total = packPricing(p.price_per_kg, pack).total + shipping;
      return `<span data-pack-size="${pack}" data-paise="${Math.round(total * 100)}"><small>${packLabel(pack)}</small>${money.format(total)}</span>`;
    });
    const sample = isSampleProduct(p)
      ? `<a href="/sample-box.html?fragrance=${encodeURIComponent(p.sku)}">Add to sample box</a>`
      : '<button type="button" data-trial hidden>Ask about a trial</button>';
    return `<li data-sku="${esc(p.sku)}" data-range="${esc(range)}" data-scents="${scentDirections(p).join(' ')}">
<div class="bulk-name"><small>${esc(ranges[range] || range)} · ${esc(p.sku)}</small><a href="${esc(pages[p.sku])}">${esc(displayName(p))}</a>${notes ? `<small>${esc(notes)}</small>` : ''}</div>
<div class="bulk-prices">${prices.join('')}</div>
<div class="bulk-links"><button type="button" data-quote hidden>Request quote</button>${sample}</div></li>`;
  });
  return `<section class="bulk-list" aria-labelledby="pack-price-heading">
<h2 id="pack-price-heading">Compare 100 ml and bulk fragrance oil prices</h2>
<p>Each price includes GST and delivery in India for one pack. Delivery costs ₹${BOTTLE_SHIPPING} per 100 ml bottle. For 500 g, 1 kg and 5 kg packs, delivery is based on their combined weight. Choose a product for other sizes and availability.</p>
<div class="bulk-controls" hidden>
<label>Search oils<input type="search" placeholder="Scent, note or code" data-search></label>
<label>Application<select data-range-filter><option value="">All applications</option>${Object.entries(ranges).map(([key,name])=>`<option value="${key}">${esc(name)}</option>`).join('')}</select></label>
<label>Scent family<select data-scent><option value="">All scents</option><option value="floral">Floral</option><option value="fresh">Fresh &amp; green</option><option value="woody">Woody &amp; amber</option><option value="gourmand">Sweet &amp; gourmand</option><option value="fruity">Fruity &amp; citrus</option></select></label>
<label>Pack for budget &amp; quote<select data-pack>${packs.map(pack=>`<option value="${pack}">${packLabel(pack)}</option>`).join('')}</select></label>
<label>Maximum delivered (₹)<input type="number" min="0" step="0.01" inputmode="decimal" placeholder="Any price" data-budget></label>
<label>Sort by<select data-sort><option value="featured">Featured first</option><option value="lowest">Lowest price first</option><option value="name">Name A–Z</option></select></label>
<div class="bulk-summary"><span role="status" aria-live="polite"></span><button type="button" data-reset>Clear filters</button></div>
</div>
<ul class="bulk-results">${rows.join('\n')}</ul>
<button type="button" class="quote-button" data-more hidden>Show more oils</button>
</section>`;
}
