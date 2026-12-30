import {productHeading} from '../js/product-heading.js';
import {scentProfile} from '../js/scent-guide.js';
import {BOTTLE, packLabel} from '../js/product-pricing.js';
import {BOTTLE_SHIPPING, shippingCharge} from '../js/shipping.js';
import profiles from '../content/merchant-fragrance-profiles.json' with {type:'json'};
import productSeo from '../content/product-seo.json' with {type:'json'};

export const bottleSections = {
  candle: ['candles', 'candle fragrance oils'],
  'fragrance-oil': ['perfume', 'perfume oils'],
  agarbatti: ['incense', 'agarbatti and dhoop fragrances'],
  'essential-oil': ['ingredients', 'oils and ingredients'],
  'soap-detergent': ['soap', 'soap and detergent fragrances'],
};

// Keep the two codes visible wherever buyers need to tell similar names apart.
const comparisons = {
  'C-002': ['AAA Fawak', 'Try its fruit and amber profile in wax or add a sample to your Discovery Box.'],
  'C-039': ['Vanilla Candle', 'Compare sweet vanilla and cream with Coffee or Ginger Bread in your wax.'],
  'EO-009': ['Neem Oil', 'Check the grade and batch specifications for this plant oil before ordering.'],
  'EO-014': ['Jojoba Oil', 'Compare this carrier oil with almond oil for your formulation and request a specification.'],
  'EO-015': ['Almond Oil', 'Compare this plant oil with jojoba oil and request the current batch specification.'],
  'EO-016': ['Wheat Germ Oil', 'Compare plant oils by batch specification, colour and consistency.'],
  'EO-017': ['Rosewater', 'Check the specification for this floral water and compare it with rose essential oil.'],
  'EO-027': ['Cassia Paste', 'Confirm the consistency and batch specification you need for your formulation.'],
  'AG-006': ['Rose 200', 'Compare its rosewater and green leaf impressions with Rose 600 (AG-007).'],
  'AG-007': ['Rose 600', 'Compare its Damask rose and powdery petal notes with Rose 200 (AG-006).'],
  'AG-020': ['Poshak', 'Compare its rose and musk impressions with the spicier Poshak AG-039.'],
  'AG-039': ['Poshak', 'Compare its floral, spice and amber notes with Poshak AG-020 before reordering.'],
  'DH-005': ['Dev Dhoop', 'Compare its sandalwood and floral impressions with Havan Dhoop (DH-010).'],
  'DH-010': ['Havan Dhoop', 'Compare its spice and wood impressions with Dev Dhoop (DH-005).'],
  'EO-012': ['Cinnamon Oil', 'Check the batch specification and compare with Cinnamon Bark Oil (EO-013).'],
  'EO-013': ['Cinnamon Bark Oil', 'Check the batch specification and compare with Cinnamon Oil (EO-012).'],
};

const list = new Intl.ListFormat('en-IN', {style:'long', type:'conjunction'});
const fits = text => [...text].length <= 160;
export function packDescription(product, pack = BOTTLE) {
  const {sku, category, name} = product;
  const label = packLabel(pack);
  const fee = pack === BOTTLE ? BOTTLE_SHIPPING : shippingCharge(pack * 1000);
  const notes = scentProfile(product)?.notes;
  const reviewed = productSeo[sku];
  const verifiedCopy = reviewed?.name === name && reviewed.category === category ? reviewed.description : '';
  const special = comparisons[sku];
  const subject = productHeading(product)
    .replace('Candle Fragrance Oil', 'candle fragrance oil')
    .replace('Soap Fragrance Oil', 'soap fragrance oil')
    .replace('Agarbatti Fragrance', 'agarbatti fragrance')
    .replace('Dhoop Fragrance', 'dhoop fragrance')
    .replace('-Inspired Perfume Fragrance Oil', '-inspired perfume oil')
    .replace('Perfume Fragrance Oil', 'perfume fragrance oil');
  const identity = category === 'agarbatti' || category === 'essential-oil' ? subject + ' (' + sku + ')' : subject;
  const lead = category === 'candle' ? 'Order ' + identity + ' in ' + label + '.'
    : category === 'essential-oil' ? identity + ', ' + label + '.'
    : 'Buy ' + identity + ' in ' + label + '.';
  const delivery = 'Delivery in India costs ₹' + fee + '.';
  const shortDelivery = '₹' + fee + ' delivery in India.';
  // Scent notes are editorial impressions, never a declaration of ingredients.
  const impressions = notes?.length ? 'Suggested notes of ' + list.format(notes.map(note => note.replace(/^./u, letter => letter.toLowerCase()))) + '.' : '';
  const trial = category === 'soap-detergent' && verifiedCopy?.startsWith('Compare ')
    ? verifiedCopy.split('. ')[0].replace(/\.$/,'') + '.' : '';
  const botanical = category === 'essential-oil' && notes?.length && profiles[sku];
  const detail = special?.[0] === name ? special[1] : trial || botanical;
  const candidates = [
    detail && lead + ' ' + detail + ' ' + shortDelivery,
    detail && lead + ' ' + detail + ' ₹' + fee + ' shipping.',
    impressions && lead + ' ' + impressions + ' ' + delivery,
    impressions && lead + ' ' + impressions + ' ' + shortDelivery,
    impressions && lead + ' ' + impressions,
    lead + ' See the price with GST and request product details. ' + shortDelivery,
    identity + ', ' + label + '. ' + delivery,
  ];
  return candidates.find(value => value && fits(value)) || sku + ' in ' + label + ' from Shiv Prem Agencies. ' + delivery;
}
