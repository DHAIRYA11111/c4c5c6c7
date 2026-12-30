import {isCatalogueIllustration, isMislabeledPhoto} from '../js/product-photo-policy.js';
import {BOTTLE,PACK_OPTIONS,packLabel,packLandingPath,packPricing} from '../js/product-pricing.js';
import {SAMPLE_PRICE,SAMPLE_COUNT,SAMPLE_VOLUME_ML} from '../js/sample-box-model.js';
import {shippingCharge,BASE_SHIPPING,BOTTLE_SHIPPING} from '../js/shipping.js';
import ingredients from '../content/essential-oils.json' with {type:'json'};
import fragranceProfiles from '../content/merchant-fragrance-profiles.json' with {type:'json'};
const ingredientKinds=new Map(ingredients.map(product=>[product.sku,product.kind]));
const base='https://www.shivpremagencies.in';
const xml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function merchantProductImage(product, imageMap = {}) {
 if (isMislabeledPhoto(product) || isCatalogueIllustration(product.image_url)) return null;
 const image = imageMap[product.image_url] || product.image_url;
 return isCatalogueIllustration(image) || isMislabeledPhoto({...product,image_url:image}) ? null : image;
}

function generatedText(field, content) {
 return `<g:structured_${field}><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>${xml(content)}</g:content></g:structured_${field}>`;
}

function offerTitle(item) {
 return item.generatedCopy ? generatedText('title', item.name) : `<g:title>${xml(item.name)}</g:title>`;
}

function offerDescription(item) {
 if (item.generatedCopy) return generatedText('description', item.description);
 if (!item.profile) return `<g:description>${xml(item.description)}</g:description>`;
 const content = `${item.description} ${item.profile} Pack size: ${item.size}.`;
 return `<g:structured_description><g:digital_source_type>trained_algorithmic_media</g:digital_source_type><g:content>${xml(content)}</g:content></g:structured_description>`;
}

function packAttributes(pack) {
 if (!pack) return '';
 if (pack === BOTTLE) return '<g:unit_pricing_measure>100ml</g:unit_pricing_measure><g:unit_pricing_base_measure>100ml</g:unit_pricing_base_measure>';
 const kg = pack;
 return `<g:shipping_weight>${kg} kg</g:shipping_weight>` +
  `<g:unit_pricing_measure>${kg}kg</g:unit_pricing_measure>` +
  '<g:unit_pricing_base_measure>1kg</g:unit_pricing_base_measure>';
}

export function merchantFeed(products,pages,imageMap={}){
 const items=[];
 for(const p of products){
  const image = merchantProductImage(p, imageMap);
  if (!image || !pages[p.sku] || !(Number(p.price_per_kg) > 0) || p.active === false) continue;
  const isIngredient=p.category==='essential-oil';
  const soap=p.category==='soap-detergent';
  const kind=soap?'Soap and detergent fragrance oil':isIngredient?(ingredientKinds.get(p.sku)||'Oil or ingredient'):p.category==='candle'?'Candle fragrance oil':p.category==='fragrance-oil'?'Perfume fragrance oil':'Incense fragrance';
  const application=soap?'soap and detergent fragrance trials':p.category==='candle'?'candle-making applications':p.category==='fragrance-oil'?'perfumery applications':p.sku.startsWith('DH-')?'dhoop making':'agarbatti (incense stick) making';
  const profile=soap?p.description:fragranceProfiles[p.sku];
  const kindName=kind.toLowerCase();
  const article=/^[aeiou]/.test(kindName)?'an':'a';
  const description=isIngredient
   ? `${p.name} (${p.sku}) is listed as ${article} ${kindName}. Request product-specific specifications before use.`
   : `${p.name} (${p.sku}) is ${article} ${kindName} for ${application}.`;
  const canonicalUrl=base+pages[p.sku];
  for (const pack of PACK_OPTIONS) {
   const bottle = pack === BOTTLE;
   const suffix = bottle ? '100ML' : pack < 1 ? pack*1000+'G' : pack+'KG';
   const size = packLabel(pack);
   items.push({
    id: p.sku + '-' + suffix, group: p.sku, name: `${p.name} — ${kind}, ${size}`,
    description, profile, url: base + packLandingPath(pages[p.sku], pack), canonicalUrl,
    image: new URL(image,base).href, price: packPricing(p.price_per_kg, pack).total.toFixed(2),
    size, pack, shipping: bottle ? BOTTLE_SHIPPING : shippingCharge(Math.round(pack*1000)), category: kind
   });
  }
 }
 items.push({id:'spa-discovery-7',generatedCopy:true,name:`Fragrance Discovery Box — Choose ${SAMPLE_COUNT} × ${SAMPLE_VOLUME_ML} ml | Shiv Prem Agencies`,description:`Build a Discovery Box with ${SAMPLE_COUNT} different samples, ${SAMPLE_VOLUME_ML} ml each. Mix candle, agarbatti, dhoop, soap and detergent fragrances, essential oils and ingredients.`,url:base+'/sample-box.html',image:base+'/assets/sample-discovery-v2.webp',price:SAMPLE_PRICE.toFixed(2),size:`${SAMPLE_COUNT} × ${SAMPLE_VOLUME_ML} ml`,shipping:BASE_SHIPPING,category:'Fragrance sample box'});
 return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Shiv Prem Agencies fragrance catalogue</title><link>${base}/</link><description>Fragrance pack prices including GST, with delivery charges within India, from the current public catalogue.</description>${items.map(p=>`<item><g:id>${xml(p.id)}</g:id>${p.group?`<g:item_group_id>${xml(p.group)}</g:item_group_id>`:''}${offerTitle(p)}${offerDescription(p)}<g:link>${xml(p.url)}</g:link>${p.canonicalUrl?`<g:canonical_link>${xml(p.canonicalUrl)}</g:canonical_link>`:''}<g:image_link>${xml(p.image)}</g:image_link><g:brand>Shiv Prem Agencies</g:brand><g:price>${p.price} INR</g:price><g:availability>in_stock</g:availability><g:condition>new</g:condition><g:size>${xml(p.size)}</g:size><g:shipping><g:country>IN</g:country><g:price>${p.shipping.toFixed(2)} INR</g:price></g:shipping>${packAttributes(p.pack)}<g:product_type>${xml(p.category)}</g:product_type></item>`).join('')}</channel></rss>`;
}
