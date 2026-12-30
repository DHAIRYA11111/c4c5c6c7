import {bottleProductTitle} from './seo-titles.mjs';
import {scentProfile as getScentProfile} from '../js/scent-guide.js';
import {soapProductParagraphs} from './soap-product-copy.mjs';
import {productEditorial} from './product-editorial.mjs';
import {SOAP_CATEGORY, SOAP_COLLECTION, soapProducts, soapPath} from '../js/soap-products.js';
import {productDisplayName} from '../js/product-identity.js';
import {updateHomeBotanicalCarousel} from './render-botanical-carousel.mjs';
import {ingredientArtwork, ingredientBotanicalDetail} from '../js/ingredient-art.js';
import {isMislabeledPhoto} from '../js/product-photo-policy.js';
import {renderEssentialCollection} from './render-essential-collection.mjs';
import {withIncenseDescription} from '../js/incense-descriptions.js';
import {merchantFeed, merchantProductImage} from '../lib/merchant-feed.js';
import {isSampleProduct, sampleLabel, SAMPLE_PRICE, SAMPLE_COUNT, SAMPLE_VOLUME_ML} from '../js/sample-box-model.js';
import {CHRISTMAS_KIT} from '../js/christmas-kit-model.js';
import {BOTTLE, PACK_OPTIONS, bottlePricing, packLabel, packLandingPath, packPricing, christmasPrice} from '../js/product-pricing.js';
import {paymentBrandsMarkup} from '../js/payment-brands.js';
import {optimizedImage,imageWidths} from '../js/optimized-images.js';
import { PERFUME_PRODUCTS } from '../js/catalogue-perfume.js';
import {readFile, writeFile, readdir, unlink} from 'node:fs/promises';
import {shippingCharge,BASE_SHIPPING,BOTTLE_SHIPPING} from '../js/shipping.js';
import {offerShippingDetails} from './offer-shipping.mjs';
import {merchantReturnPolicy} from '../content/policies.mjs';
import {loadEnv} from 'vite';
import {DEFAULT_PRODUCTS, craftNotes} from '../js/catalogue.js';
import {scentDirections} from '../js/scent-directions.js';
import {AGARBATTI_PRODUCTS} from '../js/catalogue-agarbatti.js';
const root=new URL('../',import.meta.url),base='https://www.shivpremagencies.in';
const env={...loadEnv('production',process.cwd(),''),...process.env};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=v=>JSON.stringify(v).replace(/</g,'\\u003c');
const essentialOils = JSON.parse(await readFile(new URL('content/essential-oils.json', root), 'utf8'));
const local=[...DEFAULT_PRODUCTS,...AGARBATTI_PRODUCTS,...PERFUME_PRODUCTS,...essentialOils,...soapProducts];
const essentialCategory = 'essential-oil';
const essentialPage = 'essential-oils.html';
const isEssential = p => p.category === essentialCategory;
const isIngredientArt = p => p.image_url?.startsWith('/assets/catalogue-illustrations/');
const imageAlt = (p, illustration = isIngredientArt(p)) =>
 p.name + (illustration ? ' catalogue illustration' : ' — Shiv Prem Agencies');
let products=local.map(p=>({...p,price_per_kg:p.price_per_kg ?? p.price})),live=false;
if(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY){
 const fields='id,sku,name,inspired_by,description,category,collection,price_per_kg,original_price_per_kg,image_url,notes';
 const response=await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/products?select=${fields}&active=eq.true&order=sku&limit=1000`,{headers:{apikey:env.VITE_SUPABASE_ANON_KEY},signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error(`Public catalogue could not be loaded for SEO build (${response.status}). Existing production stays unchanged.`);
 const data=await response.json();
 if(!Array.isArray(data)||!data.length)throw new Error('Public catalogue returned no active products. Refusing to publish an empty directory.');
 products=data.filter(p=>['candle','agarbatti','fragrance-oil',essentialCategory,SOAP_CATEGORY].includes(p.category)).map(p=>{const old=local.find(x=>x.sku===p.sku);return {...old,...p,image_url:p.image_url||old?.image_url||null,tag:old?.tag||p.collection};});
 if(!products.some(p=>p.category===SOAP_CATEGORY))products=[...products,...soapProducts.map(p=>({...p,category:SOAP_CATEGORY,collection:'standard',active:true}))];
 live=true;
}
products=products.map(withIncenseDescription).map(p=>isMislabeledPhoto(p)?{...p,image_url:null,requires_photo:true}:p);
const isSoap = p => p.category === SOAP_CATEGORY;
const slug=p=> (isSoap(p) && soapPath(p.sku)) || `fragrance-${p.sku.toLowerCase().replace(/[^a-z0-9-]/g,'')}-${p.name.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}.html`;
const category=p=>isSoap(p) ? 'Soap and detergent fragrance oil' : isEssential(p) ? (p.kind || 'Oil or ingredient') : p.category==='fragrance-oil'?'Perfume fragrance oil':p.category==='candle'?'Candle fragrance oil':p.sku.startsWith('DH-')?'Dhoop fragrance':'Agarbatti fragrance';
const catalogue=p=>isSoap(p) ? SOAP_COLLECTION : isEssential(p) ? essentialPage : p.category==='fragrance-oil'?'fragrance-oils.html':p.category==='candle'?'candle-fragrances.html':'agarbatti-fragrances.html';
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const description=p=>p.description?.trim().replace('sold in packs from 500 g', 'sold in 100 ml bottles and bulk packs')||`${p.name} (${p.sku}) is an ${p.sku.startsWith('DH-')?'dhoop':'agarbatti'} fragrance in the Shiv Prem Agencies catalogue. Ask our team for the aroma profile and guidance for your incense base before ordering production quantities.`;
const image=p=>optimizedImage(p.image_url)||(isSoap(p)?'/assets/products/soap-fragrance-bottle-640.webp':null)||(p.category==='fragrance-oil'?'/assets/products/perfume-oil-template.webp':'/assets/products/fragrance-template.webp');
const imageUrl=p=>new URL(image(p),base).href;
const cardImage=p=>{const src=optimizedImage(p.image_url)||(p.category==='fragrance-oil'?'/assets/products/perfume-oil-template.webp':'/assets/products/fragrance-template.webp'),template=!p.image_url||src==='/assets/products/fragrance-template.webp'||src==='/assets/products/perfume-oil-template.webp',perfume=p.category==='fragrance-oil',alt=template?`${p.name} catalogue illustration`:`${p.name} — Shiv Prem Agencies fragrance oil`,density=p.name.length>29?'compact':p.name.length>17?'medium':'regular',srcset=imageWidths[src]?`srcset="${esc(src.replace(/\.webp$/, '-480.webp'))} 480w, ${esc(src)} ${imageWidths[src]}w" sizes="(max-width: 640px) 88vw, (max-width: 1000px) 42vw, 320px"`:'';return `<span class="product-art all-card ${template?'product-art--named':''} ${perfume?'product-art--perfume':''}"><img src="${esc(src)}" alt="${esc(alt)}" width="320" height="320" loading="lazy" decoding="async" ${srcset}>${template?`<span class="product-art__name product-art__name--${density}" aria-hidden="true">${esc(productDisplayName(p))}</span>`:''}</span>`;};
const packPriceRows=p=>PACK_OPTIONS.map(pack=>`<tr data-price-row="${pack}"><th scope="row">${packLabel(pack)}</th><td>${money(packPricing(p.price_per_kg,pack).total)} <small>incl. GST</small></td></tr>`).join('');
const quickPackOptions = p => [BOTTLE, 0.5, 1, 5].map(pack => {
 const label = packLabel(pack);
 return `<a href="${packLandingPath('/' + slug(p), pack)}#buy" data-quick-pack="${pack}"${pack === BOTTLE ? ' aria-current="true"' : ''}><span>${label}</span><strong>${money(packPricing(p.price_per_kg, pack).total)}</strong></a>`;
}).join('');
const packCardPrice = p => {
 const prior = christmasPrice(p) ? `<del>${money(bottlePricing(p.original_price_per_kg).total)}</del> ` : '';
 return `<p class="pcard-price">${prior}${money(bottlePricing(p.price_per_kg).total)} <small>/ 100 ml · incl. GST</small></p><p class="pcard-pack-note">${money(p.price_per_kg)} / kg · excl. GST</p>`;
};
const brand=`<a class="product-brand" href="/"><img src="/assets/shivprem-logo.webp" alt="" width="40" height="40"><span class="brand-text">SHIV PREM<small>AGENCIES · EST. 2001</small></span></a>`;
const org={'@type':'OnlineStore','@id':base+'/#organization',name:'Shiv Prem Agencies',url:base+'/',logo:base+'/assets/shivprem-logo.webp',telephone:'+91-9599777465',address:{'@type':'PostalAddress',streetAddress:'510, Kirti Shikhar, Ansal Plaza, Janak Puri',addressLocality:'New Delhi',postalCode:'110058',addressCountry:'IN'},hasMerchantReturnPolicy:merchantReturnPolicy};
const productSeo = JSON.parse(await readFile(new URL('../content/product-seo.json', import.meta.url), 'utf8'));
const catalogueProfiles = JSON.parse(await readFile(new URL('../content/merchant-fragrance-profiles.json', import.meta.url), 'utf8'));
const sourceIdentity = new Map(local.map(({sku, name, category}) => [sku, {name, category}]));
// Keep the visible identity consistent with the reviewed search metadata.
// Generic accord names remain generic; only already-reviewed inspirations use that label.
const productHeading = p => {
 if (isSoap(p)) return p.name + ' Soap Fragrance Oil';
 if (p.category === 'agarbatti') {
  if (p.sku.startsWith('DH-')) return /dhoop$/i.test(p.name) ? p.name + ' Fragrance' : p.name + ' Dhoop Fragrance';
  return p.name + ' Agarbatti Fragrance';
 }
 if (p.category === 'candle') {
  const name = productDisplayName(p);
  return /candle fragrance oil$/i.test(name) ? name : name.replace(/\s+candle$/i, '') + ' Candle Fragrance Oil';
 }
 if (p.category !== 'fragrance-oil') return productDisplayName(p);
 const reviewed = productSeo[p.sku];
 const inspired = reviewed?.name === p.name && reviewed?.category === p.category && /-Inspired\b/.test(reviewed.title);
 return `${p.name}${inspired ? '-Inspired' : ''} Perfume Fragrance Oil`;
};
// Preserve reviewed scent and application copy within the page description limit.
function packDescription(product, copy) {
 let meta = copy
  .replace('from 500 g to 10 kg including GST', 'including GST for 100 ml and bulk packs')
  .replace('wholesale packs from 500 g to 10 kg', '100 ml and bulk packs')
  .replace('Wholesale packs from 500 g to 10 kg', 'Choose 100 ml or a bulk pack')
  .replace('500 g and 1 kg prices', '100 ml and 1 kg prices')
  .replace('500 g to 10 kg', '100 ml bottles and 500 g to 10 kg');
 if (!meta.includes('100 ml')) meta += ' Choose 100 ml.';
 if ([...meta].length > 160) meta = meta.replace('100 ml bottles and 500 g to 10 kg', '100 ml and bulk').replace('bulk bulk packs', 'bulk packs');
 if ([...meta].length <= 160) return meta;
 const name = productHeading(product);
 return `${name} (${product.sku}). Compare 100 ml bottles and 500 g to 10 kg packs with GST and delivery in India.`;
}
const productsBySku = new Map(products.map(product => [product.sku, product]));
function linkedDescription(product) {
 return esc(description(product)).replace(/\b[A-Z]{1,3}-\d{3}\b/g, sku => {
  const other = productsBySku.get(sku);
  if (!other || sku === product.sku) return sku;
  return `<a href="/${slug(other)}" aria-label="${esc(other.name)} (${esc(sku)}) pack prices">${esc(sku)}</a>`;
 });
}
const allShopPage = 'all-products.html';
const paths=[];
const scentDirectionsBySku = new Map(products.map(product => [product.sku, scentDirections(product)]));
const ids = new Set();
for (const p of products) {
 if (!p.sku || ids.has(p.sku) || !(Number(p.price_per_kg) > 0)) throw new Error('Invalid or duplicate product in public catalogue: ' + p.sku);
 ids.add(p.sku);
}
await writeFile(new URL('content/catalogue-snapshot.json',root),json({live,products})+'\n');
for(const p of products){
 if(!p.sku||!p.name||!Number.isFinite(Number(p.price_per_kg)))throw new Error('Incomplete public product data in SEO build');
 const path=slug(p),url=base+'/'+path,kind=category(p);
 const {base:packPrice, total} = bottlePricing(p.price_per_kg);
 paths.push(path);
 const titleName = p.category === 'candle' ? p.name.replace(/\s+candle$/i, '') : p.name;
 const fallbackTitle=isSoap(p) ? productHeading(p) + ' | Shiv Prem Agencies' : isEssential(p) ? `${p.name} Bulk Supplier in India | Shiv Prem Agencies` : `${titleName} ${p.category==='fragrance-oil'?'Perfume Fragrance Oil':p.category==='candle'?'Candle Fragrance Oil':'Incense Fragrance'} (${p.sku}) | Shiv Prem Agencies`;
 const fallbackMeta = p.sku === 'EO-013' && p.name === 'Cinnamon Bark Oil'
  ? 'Compare Cinnamon Bark Oil (EO-013) with Cinnamon Oil (EO-012). Check 100 ml and bulk prices including GST and request batch specifications.'
  : isSoap(p) ? description(p) : isEssential(p)
   ? `Buy ${p.name} in 100 ml bottles or bulk packs from Shiv Prem Agencies, New Delhi. Compare GST-inclusive prices and delivery charges.`
   : `${productHeading(p)} (${p.sku}). Choose a 100 ml bottle or a bulk pack. Compare prices and delivery charges within India.`;
 const seo = productSeo[p.sku];
 const matchesProduct = seo?.name === p.name && seo?.category === p.category;
 const originalTitle = p.sku === 'EO-013' && p.name === 'Cinnamon Bark Oil' ? 'Cinnamon Bark Oil Wholesale Prices in India | Shiv Prem Agencies' : productDisplayName(p) !== p.name ? `${productDisplayName(p)} Wholesale India | Shiv Prem Agencies` : matchesProduct ? seo.title : fallbackTitle;
 const title = bottleProductTitle(originalTitle);
 const meta = packDescription(p, matchesProduct ? seo.description : fallbackMeta);
 const sampleGuidance = isSampleProduct(p)
   ? 'The <a href="/sample-box.html">Discovery Box</a> includes seven 10 ml fragrance samples.'
   : 'For a trial quantity, <a href="/wholesale-fragrance-oils.html?sku=' + encodeURIComponent(p.sku) + '&amp;intent=sample#quote">ask about a trial of ' + esc(p.sku) + '</a>. We will confirm available trial sizes and prices.';
 const christmasKitLink = p.category === 'candle' && CHRISTMAS_KIT.contents.some(item => item.sku === p.sku)
  ? `<p>Try ${esc(productDisplayName(p))} in the <a href="/christmas-candle-fragrance-kit.html">Christmas candle fragrance kit</a> with four other scents. Each bottle holds ${CHRISTMAS_KIT.volumeMl} ml.</p>`
  : '';
 const photo = merchantProductImage(p);
 const schemaImage = photo ? {image: [imageUrl(p)]} : {};
 const packName = productHeading(p) + (isEssential(p) && !productHeading(p).toLowerCase().endsWith(kind.toLowerCase()) ? ' — ' + kind : '');
 const variants = PACK_OPTIONS.map(pack => {
  const label = packLabel(pack);
  const variantUrl = base + packLandingPath('/' + path, pack);
  const volume = pack === BOTTLE;
  const measure = volume
   ? {additionalProperty:{'@type':'PropertyValue', name:'Net volume', value:100, unitCode:'MLT', unitText:'ml'}}
   : {weight:{'@type':'QuantitativeValue', value:pack, unitCode:'KGM'}};
  const variant = {
   '@type':'Product', '@id':url + '#pack-' + pack, inProductGroupWithID:p.sku,
   name:`${packName}, ${label}`, description:description(p), sku:p.sku + '-' + label.replace(' ', '').toUpperCase(),
   brand:{'@type':'Brand', name:'Shiv Prem Agencies'}, ...schemaImage, category:kind,
   size:label, ...measure, url:variantUrl
  };
  if (live) variant.offers = {
   '@type':'Offer', url:variantUrl, sku:variant.sku, price:packPricing(p.price_per_kg,pack).total.toFixed(2),
   priceCurrency:'INR', availability:'https://schema.org/InStock', itemCondition:'https://schema.org/NewCondition',
   shippingDetails:offerShippingDetails(volume ? BOTTLE_SHIPPING : shippingCharge(Math.round(pack * 1000))),
   seller:{'@id':base + '/#organization'}
  };
  return variant;
 });
 const productSchema={'@type':'ProductGroup','@id':url+'#product',productGroupID:p.sku,name:packName,description:description(p),brand:{'@type':'Brand',name:'Shiv Prem Agencies'},...schemaImage,url,variesBy:['https://schema.org/size'],hasVariant:variants};
 // Ingredient artwork identifies the page's subject without claiming to be a product photo.
 const preferredImage = photo || isIngredientArt(p) ? {
  '@type': 'ImageObject',
  contentUrl: imageUrl(p),
  caption: isIngredientArt(p) ? p.name + ' botanical artwork' : p.name + ' — Shiv Prem Agencies',
 } : null;
 const pageSchema = {
  '@type': 'ItemPage',
  '@id': url + '#page',
  url,
  name: productHeading(p),
  inLanguage: 'en-IN',
  mainEntity: {'@id': productSchema['@id']},
  ...(preferredImage ? {primaryImageOfPage: preferredImage} : {}),
 };
 const crumbs={'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:base+'/'},{'@type':'ListItem',position:2,name:isSoap(p)?'Soap & detergent':isEssential(p)?'Essential oils & ingredients':p.category==='fragrance-oil'?'Fragrance oils':p.category==='candle'?'Candle fragrances':'Agarbatti & dhoop',item:base+'/'+catalogue(p)},{'@type':'ListItem',position:3,name:productDisplayName(p),item:url}]};
 const counterpartSku = ({'C-004':'EO-008','EO-008':'C-004','C-027':'EO-001','EO-001':'C-027','C-028':'EO-031','EO-031':'C-028','C-030':'EO-023','EO-023':'C-030'})[p.sku];
 const counterpart = products.find(item => item.sku === counterpartSku);
 const directions = scentDirectionsBySku.get(p.sku);
 const related = products
  .filter(candidate => candidate.sku !== p.sku && category(candidate) === kind)
  .map(candidate => ({
   candidate,
   score: isEssential(p) ? Number(candidate.family === p.family) :
    directions.filter(direction => scentDirectionsBySku.get(candidate.sku).includes(direction)).length,
   priceDifference: Math.abs(candidate.price_per_kg - p.price_per_kg),
  }))
  .sort((a, b) => b.score - a.score || a.priceDifference - b.priceDifference)
  .slice(0, 4)
  .map(({candidate}) => candidate);
 const source = sourceIdentity.get(p.sku);
 const profile = source?.name === p.name && source.category === p.category ? catalogueProfiles[p.sku] : undefined;
 const details = productEditorial(p, {profile, directions});
 const comparison = details && related.find(candidate => candidate.name !== p.name);
 const incenseGuide = p.category === 'agarbatti' ? `<p>Buying a repeat batch? <a href="/guide-agarbatti-fragrance-samples.html">Compare incense samples and record the approved lot</a> before you reorder.</p>` : '';
 const pair = ({
  'AG-020': ['AG-039','Poshak'], 'AG-039': ['AG-020','Poshak'],
  'EO-013': ['EO-012','Cinnamon Oil'], 'EO-012': ['EO-013','Cinnamon Bark Oil'],
  'DH-005': ['DH-010','Havan Dhoop'], 'DH-010': ['DH-005','Dev Dhoop'],
 })[p.sku];
 const alternative = pair && productsBySku.get(pair[0]);
 const pairNote = alternative?.name === pair?.[1] && alternative
  ? `<p class="product-description">${p.name === 'Poshak' ? 'The two Poshak codes are different fragrances. Check the code on your sample before you order.' : isEssential(p) ? 'Confirm which cinnamon material your specification calls for.' : 'Choosing a fragrance for a dhoop trial?'} <a href="/${slug(alternative)}">Compare ${esc(productHeading(alternative))} (${esc(alternative.sku)}) and pack prices</a>.</p>` : '';
 const soapParagraphs = isSoap(p) ? soapProductParagraphs(p) : [];
 const editorial = details ? `<section class="product-editorial" aria-labelledby="product-editorial-title">
  <h2 id="product-editorial-title">Choosing ${esc(productDisplayName(p))} for your project</h2>
  ${[details.profile, details.detail, details.trial].filter(Boolean).map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}
  ${comparison ? `<p>Compare with <a href="/${slug(comparison)}">${esc(productHeading(comparison))}</a> (${esc(comparison.sku)}). Evaluate both in the same application and keep a separate record for each.</p>` : ''}
  <h3>From trial to repeat order</h3><p>${esc(details.order)}</p>${incenseGuide}
 </section>` : soapParagraphs.length ? `<section class="product-editorial" aria-labelledby="product-editorial-title">
  <h2 id="product-editorial-title">Choosing ${esc(productDisplayName(p))} for your formulation</h2>
  ${soapParagraphs.map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}
 </section>` : '';
 const sharedName = products.some(other => other.sku !== p.sku && other.category === p.category && other.name === p.name);
 const heading = productHeading(p) + (sharedName ? ` (${p.sku})` : '');
 const notes = craftNotes(p);
 const noteRows = [['top', 'Top'], ['heart', 'Heart'], ['base', 'Base']]
  .filter(([layer]) => Array.isArray(notes?.[layer]) && notes[layer].length)
  .map(([layer, label]) => `<div><dt>${label}</dt><dd>${esc(notes[layer].join(' · '))}</dd></div>`)
  .join('');
 const impressions = getScentProfile(p);
 const scentNotes = noteRows
  ? `<section aria-labelledby="scent-notes"><h2 id="scent-notes">Scent notes</h2><dl class="product-specs">${noteRows}</dl></section>`
  : impressions ? `<section class="scent-guide" aria-labelledby="scent-notes">
  <h2 id="scent-notes">Suggested scent notes</h2>
  <ul>${impressions.notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>
  <p>${esc(impressions.description)}</p>
  ${impressions.image ? `<a class="scent-kit-link" href="/christmas-candle-fragrance-kit.html#inside"><img src="/assets/winter-${impressions.image}.webp" alt="" width="720" height="720" loading="lazy"> Compare the five illustrated Christmas scents →</a>` : '<small>Scent impressions inspired by the name and fragrance brief.</small>'}
 </section>` : '';
 const keyDetails = `<dl class="product-specs product-key-details">
  <div><dt>Product code</dt><dd>${esc(p.sku)}</dd></div>
  <div><dt>${isEssential(p) ? 'Product type' : 'Application'}</dt><dd>${esc(kind)}</dd></div>
  ${isSampleProduct(p) ? `<div><dt>Try a sample</dt><dd><a href="/sample-box.html?fragrance=${encodeURIComponent(p.sku)}#build-your-box">Add to your seven-scent box</a></dd></div>` : ''}
 </dl>`;
 const lemongrassSourcing = p.sku === 'EO-001' && p.name === 'Lemongrass Oil' ? `<section aria-labelledby="lemongrass-sourcing"><h2 id="lemongrass-sourcing">Ordering lemongrass essential oil in bulk</h2><p>Use EO-001 for the grassy, citrus-scented essential oil. For a supplier quote, specify your required weight and delivery PIN code. To compare a quote in litres with the pack prices above, ask for the density of the batch.</p><p>If your brief requires organic lemongrass oil, ask for the certification covering the material offered. Ask the supplier to identify the botanical species, plant part and extraction method and to confirm which batch documents are available before ordering.</p><p><a href="/wholesale-fragrance-oils.html?sku=EO-001#quote">Request a lemongrass oil quote and batch details</a></p></section>` : '';
 const comparisonSkus = p.sku === 'C-039' && p.name === 'Vanilla Candle' ? ['C-042', 'C-032'] : [];
 const vanillaAlternatives = comparisonSkus.map(sku => productsBySku.get(sku)).filter(Boolean);
 const vanillaComparison = vanillaAlternatives.length === 2 ? `<section aria-labelledby="vanilla-comparison"><h2 id="vanilla-comparison">Choosing a gourmand candle scent</h2><p>Choose Vanilla for a sweet, creamy scent. Compare <a href="/${slug(vanillaAlternatives[0])}">Coffee</a> for a roasted profile or <a href="/${slug(vanillaAlternatives[1])}">Ginger Bread</a> for a warm bakery scent. You can try all three as part of the <a href="/sample-box.html?fragrance=C-039">seven-fragrance sample box</a>.</p><p>When comparing samples, use the same wax, wick and vessel. Record colour changes and compare the scents cold and during a burn test before choosing a production pack.</p></section>` : '';
 const named = !photo && !isIngredientArt(p);
 const picture=ingredientArtwork(p,{loading:'eager',detail:true}) || `<div class="product-art ${named?'product-art--named':''} ${isSoap(p)?'product-art--soap':p.category==='fragrance-oil'?'product-art--perfume':''}"><img src="${esc(image(p))}" alt="${esc(imageAlt(p, named || isIngredientArt(p)))}" width="640" height="640" fetchpriority="high">${!named?'':`<span class="product-art__name product-art__name--${p.name.length>29?'compact':p.name.length>17?'medium':'regular'}" aria-hidden="true">${esc(productDisplayName(p))}</span>`}</div>`;
 const html=`<!doctype html><html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(meta)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${url}"><meta name="theme-color" content="#123c2b"><meta property="og:type" content="product"><meta property="og:site_name" content="Shiv Prem Agencies"><meta property="og:locale" content="en_IN"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(meta)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${esc(imageUrl(p))}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(meta)}"><meta name="twitter:image" content="${esc(imageUrl(p))}"><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/product-detail.css"><link rel="stylesheet" href="/performance.css"><link rel="stylesheet" href="/brand-price.css"><link rel="stylesheet" href="/product-art.css"><script type="application/ld+json" id="product-schema">${json({'@context':'https://schema.org','@graph':[org,pageSchema,productSchema,crumbs]})}</script><link rel="stylesheet" href="/readable-storefront.css"></head><body data-product-sku="${esc(p.sku)}" data-price-per-kg="${Number(p.price_per_kg)}"><a class="product-skip" href="#main-content">Skip to product</a><div class="product-announcement">25+ years of fragrance · Supplying makers across India</div><header class="product-header">${brand}<div class="product-utilities"><a href="/all-products.html#search" aria-label="Search oils"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg><span>Search</span></a><a href="/all-products.html?bag=1" aria-label="Open shopping bag"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 7h14l1 14H4zM9 10V6a3 3 0 0 1 6 0v4"/></svg><span>Bag</span></a></div><nav aria-label="Main navigation"><a href="/candle-fragrances.html">Candle fragrances</a><a href="/agarbatti-fragrances.html">Agarbatti & dhoop</a><a href="/fragrance-oils.html">Fragrance oils</a><a href="/essential-oils.html">Essential oils</a><a href="/sample-box.html">Sample box</a><a href="/all-products.html">All products</a><a href="/journal.html">Journal</a></nav></header><main id="main-content"><nav class="product-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/${catalogue(p)}">${isSoap(p)?'Soap & detergent':isEssential(p)?'Essential oils & ingredients':p.category==='fragrance-oil'?'Fragrance oils':p.category==='candle'?'Candle fragrances':'Agarbatti & dhoop'}</a><span>/</span><span aria-current="page">${esc(productDisplayName(p))}</span></nav><section class="product-intro"><div class="product-portrait">${picture}<p>${photo?'Product photo':'Catalogue illustration'} · ${esc(p.sku)} <button data-enlarge type="button" hidden>Enlarge image</button></p>${ingredientBotanicalDetail(p)}</div><div class="product-copy"><p class="product-eyebrow">${esc(kind)} · ${esc(p.sku)}</p><h1>${esc(heading)}</h1><div class="product-purchase" id="buy"><p hidden class="product-eyebrow" data-pack-heading>100 ML PACK</p><div class="product-quick-packs" aria-label="Popular pack sizes, prices including GST" role="group">${quickPackOptions(p)}</div><label class="product-pack-label" for="product-pack">All pack sizes</label><select id="product-pack" data-product-pack>${PACK_OPTIONS.map(pack=>`<option value="${pack}"${pack === BOTTLE ? ' selected' : ''}>${packLabel(pack)}</option>`).join('')}</select><p data-sale-rate class="sale-rate"${christmasPrice(p) ? '' : ' hidden'}>Current offer · 10% off <del>${money(bottlePricing(p.original_price_per_kg).total)}</del></p><div class="product-delivered" aria-live="polite" aria-atomic="true"><strong data-pack-delivered>${money(total+BOTTLE_SHIPPING)}</strong> delivered <span>· <span data-pack-label>100 ml</span></span><small><span data-pack-total>${money(total)}</span> incl. 18% GST + <span data-pack-shipping>${money(BOTTLE_SHIPPING)}</span> shipping</small></div><form action="/${isSoap(p) ? allShopPage : catalogue(p)}" method="get" data-product-buy><input type="hidden" name="p" value="${esc(p.sku)}"><input type="hidden" name="buy" value="1"><input type="hidden" name="pack" value="${BOTTLE}"><button type="submit" class="product-button"><span data-buy-label>Buy now · 100 ml</span> <span aria-hidden="true">→</span></button></form><div class="product-trial-action">${isSampleProduct(p)?`<a href="/sample-box.html?fragrance=${encodeURIComponent(p.sku)}#build-your-box">Add ${esc(p.sku)} to your sample box</a>`:`<a href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(p.sku)}&amp;intent=sample#quote">Ask about a trial of ${esc(p.sku)}</a>`} <a data-pack-quote href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(p.sku)}&amp;pack=${BOTTLE}#quote">Request a bulk quote</a> <a href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(p.sku)}&amp;intent=documents#quote">Request documents for ${esc(p.sku)}</a></div><details class="product-pack-prices"><summary>Compare all pack prices</summary><p>One selected pack within India. The selected pack costs <span data-pack-base>${money(packPrice)}</span> before GST. Prices below include 18% GST. A single 100 ml bottle ships for ${money(BOTTLE_SHIPPING)}. Checkout calculates delivery for your whole order.</p><table><caption>Current pack prices for ${esc(productDisplayName(p))}</caption><thead><tr><th scope="col">Pack</th><th scope="col">Price</th></tr></thead><tbody>${packPriceRows(p)}</tbody></table><form action="/${isSoap(p) ? allShopPage : catalogue(p)}" method="get" data-product-buy><input type="hidden" name="p" value="${esc(p.sku)}"><input type="hidden" name="buy" value="1"><input type="hidden" name="pack" value="${BOTTLE}"><button type="submit" class="product-bulk">Choose a pack to order <span aria-hidden="true">→</span></button></form></details><div class="product-share"><button type="button" class="product-share-button" data-product-share>Share product <span aria-hidden="true">↗</span></button><span class="product-share-status" data-share-status role="status" aria-live="polite"></span><input class="product-share-link" data-share-link aria-label="Product link" readonly hidden></div><p class="product-stock" role="status" id="product-stock">${live?'Available to order. Stock is checked again at checkout.':'Ask our team to confirm availability.'}</p></div>${paymentBrandsMarkup}<p class="product-description">${linkedDescription(p)}</p>${pairNote}${isEssential(p) ? '' : `<p class="product-description">Ask which safety data sheets and IFRA documents are available for ${esc(p.sku)} and your intended use.</p>`}${p.category==='fragrance-oil'?`<p class="product-inspiration">Scent inspiration: ${esc(p.inspired_by || p.name)}. A Shiv Prem Agencies concentrate, not an original branded perfume. Brand references describe inspiration only.</p>`:''}${keyDetails}${scentNotes}<dl class="product-specs"><div><dt>Bulk catalogue rate</dt><dd><span data-kg-base>${money(p.price_per_kg)}</span> / kg + 18% GST</dd></div><div><dt>Dispatch</dt><dd>3–4 business days after confirmation</dd></div></dl></div></section>${editorial}<section class="product-information"><div><p class="product-eyebrow">FROM SAMPLE TO PRODUCTION</p><h2>Choose with confidence.</h2><p>${isSoap(p)?'Compare a small trial in your own base with an unscented control. Record colour, consistency and aroma before ordering a production pack.':isEssential(p)?'Confirm the material, grade and batch information with our team before using it in a formulation. Use the product code when comparing trial and bulk packs.':p.category==='fragrance-oil'?'Develop alcohol-based or oil-based perfume concepts after confirming compatibility and product-specific usage guidance. Keep a record of the oil, concentration, base and batch before scaling up.':p.category==='candle'?'Start with a small fragrance trial in your chosen wax, wick and vessel. Keep the product code with your test notes so your next order is easy to repeat.':'Discuss your incense base, dilution and process with our team, then evaluate a small batch before scaling up. Keep the product code with your formulation notes.'}</p><a href="/${isSoap(p)?SOAP_COLLECTION:isEssential(p)?essentialPage:p.category==='fragrance-oil'?'guide-choosing-perfume-fragrance-oils.html':p.category==='candle'?'guide-choosing-candle-fragrance-oils.html':'agarbatti-fragrances.html'}">${isSoap(p)?'Compare soap and detergent fragrances':isEssential(p)?'Explore essential oils and ingredients':p.category==='fragrance-oil'?'Explore perfume-making guidance':p.category==='candle'?'Read our candle fragrance selection guide':'Explore the incense fragrance collection'} →</a></div><div class="product-questions"><details open><summary>Which pack sizes can I order?</summary><p>Choose a 100 ml bottle or a weight-based pack from 500 g to 10 kg. ${sampleGuidance} Custom weight requirements can be entered in the catalogue. For larger volumes, <a href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(p.sku)}#quote">contact our team</a>. The weight of 100 ml depends on the product’s density.</p></details><details><summary>How much fragrance should I use?</summary><p>${isSoap(p)?'Ask for the product-specific IFRA guidance and safety data sheet for your finished product. A rinse-off soap, leave-on cosmetic and laundry detergent have different use conditions.':isEssential(p)?'Ask for the current specification and product safety information for your intended application. Suitability depends on the specific material and formulation.':p.category==='fragrance-oil'?'Use levels depend on the intended finished product. Request product-specific IFRA documentation and SDS; confirm compatibility with your perfume base. Do not apply undiluted concentrate directly to skin.':p.category==='candle'?'The appropriate load depends on the oil, wax and finished candle. Ask for product-specific application guidance, weigh your ingredients and test your finished candle.':'Application and dilution depend on your incense base and process. Ask for product-specific guidance before preparing a trial batch.'} We do not assume a use limit from the fragrance name.</p></details><details><summary>When will my order arrive?</summary><p>Dispatch generally takes 3–4 business days after order confirmation. Delivery time depends on your location. Contact us before ordering if you have a specific deadline.</p></details><details><summary>Can I get help with a bulk order?</summary><p>${p.category==='candle'?'<a href="/guide-bulk-candle-fragrance-order.html">Plan the fragrance quantity for your candle order</a>. ':''}Yes. Share product code ${esc(p.sku)}, your application and required quantity. Call <a href="tel:+919599777465">+91 95997 77465</a> or <a data-pack-quote href="/wholesale-fragrance-oils.html?sku=${encodeURIComponent(p.sku)}&amp;pack=${BOTTLE}#quote">request a quote for ${esc(p.sku)}</a>.</p></details></div></section>${isSampleProduct(p)?`<aside class="product-sample"><div><p class="product-eyebrow">COMPARE BEFORE YOU COMMIT</p><h2>Seven fragrances. Your own shortlist.</h2><p>Mix seven different samples across ranges, 10 ml each, for ${money(SAMPLE_PRICE)} including GST plus ${money(BASE_SHIPPING)} delivery within India.</p>${christmasKitLink}</div><a class="product-button" href="/sample-box.html?fragrance=${encodeURIComponent(p.sku)}#build-your-box">Build your sample box →</a></aside>`:''}${lemongrassSourcing}${vanillaComparison}${counterpart ? `<section class="product-related"><h2>Looking for a different oil?</h2><p>This is ${esc(productDisplayName(p))}. Compare the separate <a href="/${slug(counterpart)}">${esc(productDisplayName(counterpart))}</a> (${esc(counterpart.sku)}); confirm suitability for your application before ordering.</p></section>` : ''}${related.length ? `<section class="product-related"><p class="product-eyebrow">CONTINUE EXPLORING</p><h2>More from this collection.</h2><div>${related.map(x=>`<a href="/${slug(x)}"><span>${esc(x.sku)}</span><h3>${esc(productHeading(x))}</h3><p>${esc(x.description||category(x))}</p><b>View product →</b></a>`).join('')}</div></section>` : ''}</main><footer class="product-footer">${brand}<p>510, Kirti Shikhar, Ansal Plaza, Janak Puri, New Delhi — 110058</p><nav><a href="/#about">Our story</a><a href="/#contact">Contact us</a><a href="/privacy.html">Privacy & ordering notes</a></nav></footer><aside class="product-sticky-buy" data-sticky-buy hidden aria-label="Selected pack"><span><b data-sticky-pack>100 ml</b><small data-sticky-price></small></span><button type="button" data-sticky-action>Buy selected pack</button></aside><script type="module" src="/js/product-detail.js"></script></body></html>`;
 await writeFile(new URL(path,root),html);
}
// Store exactly the detail pages shipped in this build. New stock can still use the live catalogue.
const productPages = Object.fromEntries(products.map(product => [product.sku, '/' + slug(product)]));
await writeFile(new URL('content/product-pages.json', root), JSON.stringify(productPages, null, 2) + '\n');
await updateHomeBotanicalCarousel(essentialOils, productPages);

// Remove only pages owned by this generator that are no longer in the catalogue.
for(const name of await readdir(root))if(/^fragrance-(c|s|ag|dh|fo|eo)-\d+-.*\.html$/.test(name)&&!paths.includes(name))await unlink(new URL(name,root));
for(const filename of ['candle-fragrances.html','agarbatti-fragrances.html','fragrance-oils.html',essentialPage]){
 const path=new URL(filename,root);
 let html=filename===essentialPage ? renderEssentialCollection(
  await readFile(new URL('all-products.html',root),'utf8'), essentialOils
 ) : await readFile(path,'utf8');
 const list=products.filter(p=>catalogue(p)===filename);
 const directory=`<!-- DIRECTORY_START --><details class="catalogue-directory"><summary>Explore every fragrance in our catalogue <span>+</span></summary><p>Read fragrance descriptions, compare bulk packs, and keep the exact product code for your next order.</p><ul>${list.map(p=>`<li><a href="/${slug(p)}">${esc(productDisplayName(p))} <small>${esc(p.sku)}</small></a></li>`).join('')}</ul></details><!-- DIRECTORY_END -->`;
 html=html.replace(/<!-- DIRECTORY_START -->[\s\S]*?<!-- DIRECTORY_END -->/,directory);
 const cards=list.map(p=>{
  const picture=image(p),template=!p.image_url||picture.includes('-template.');
  return `<article class="pcard in-view" data-static-sku="${esc(p.sku)}"><a class="pcard-media" href="/${slug(p)}">${ingredientArtwork(p) || `<span class="product-art ${template?'product-art--named':''} ${isSoap(p)?'product-art--soap':p.category==='fragrance-oil'?'product-art--perfume':''}"><img src="${esc(picture)}" alt="${esc(imageAlt(p))}" width="640" height="640" loading="lazy" decoding="async">${template?`<span class="product-art__name product-art__name--${p.name.length>29?'compact':p.name.length>17?'medium':'regular'}" aria-hidden="true">${esc(productDisplayName(p))}</span>`:''}</span>`}</a><div class="pcard-body"><p class="pcard-collection">${esc(category(p))}</p><h3 class="pcard-title"><a href="/${slug(p)}">${esc(productDisplayName(p))}</a></h3><p class="pcard-description">${esc(description(p))}</p>${packCardPrice(p)}<a class="pill-btn" href="/${slug(p)}">View fragrance & pack sizes →</a></div></article>`;
 }).join('');
 // On subsequent builds, replace the marked grid rather than parsing nested cards.
 if(html.includes('<!-- STATIC_GRID_START -->'))html=html.replace(/<!-- STATIC_GRID_START -->[\s\S]*?<!-- STATIC_GRID_END -->/,`<!-- STATIC_GRID_START --><div class="product-grid" id="product-grid">${cards}</div><!-- STATIC_GRID_END -->`);
 else html=html.replace(/<div class="product-grid" id="product-grid"><\/div>/,`<!-- STATIC_GRID_START --><div class="product-grid" id="product-grid">${cards}</div><!-- STATIC_GRID_END -->`);
 html=html.replace(/(<p id="catalogue-result-count"[^>]*>)[^<]*(<\/p>)/,`$1${list.length} ${filename===essentialPage?'ingredients':'fragrances'}$2`);
 const prices=list.map(p=>Number(p.price_per_kg)),min=prices.length?Math.floor(Math.min(...prices)/50)*50:0,max=prices.length?Math.ceil(Math.max(...prices)/50)*50:0;
 html=html.replace(/<input type="range" id="price-(min|max)"[^>]*>/g,(_,bound)=>`<input type="range" id="price-${bound}" min="${min}" max="${max}" value="${bound==='min'?min:max}" aria-label="${bound==='min'?'Minimum':'Maximum'} price per kilogram">`);
 html=html.replace(/(<b id="price-min-label">)[^<]*/,`$1${money(min)}`).replace(/(<b id="price-max-label">)[^<]*/,`$1${money(max)}`);
 html=html.replace(/<noscript>[\s\S]*?<\/noscript>/,'<noscript><p>Browse every fragrance and pack price below. To order without JavaScript, <a href="tel:+919599777465">call +91 95997 77465</a>.</p></noscript>');
 html=html.replace(/(<button[^>]*id="load-more")(?: hidden)*/,'$1 hidden');
 if(!html.includes('href="/product-art.css"'))html=html.replace('</head>','<link rel="stylesheet" href="/product-art.css"></head>');

 await writeFile(path,html);
}
const sitemapPath=new URL('public/sitemap.xml',root);let sitemap=await readFile(sitemapPath,'utf8');
sitemap=sitemap.replace('</urlset>',paths.filter(p=>!sitemap.includes('<loc>'+base+'/'+p+'</loc>')).map(p=>`<url><loc>${base}/${p}</loc></url>`).join('\n')+'\n</urlset>');await writeFile(sitemapPath,sitemap);
console.log(`Built ${paths.length} individual fragrance pages from ${live?'the live public catalogue':'local catalogue (no rich-result offers)'}.`);

const allPath='all-products.html',allUrl=base+'/'+allPath;
const allName='Fragrance oils and ingredients';
const allTitle='Buy Fragrance Oils Online in India | Shiv Prem Agencies';
const allDescription='Shop fragrance oils for candles, perfumes, incense, soap and detergent. Compare 100 ml bottles and 500 g to 10 kg packs for delivery across India.';
const allSchema={'@context':'https://schema.org','@type':'CollectionPage',name:allName,url:allUrl,description:allDescription};
// Keep the all-products page on the same catalogue system as the three collection
// pages. The complete card list is server-rendered for crawlers, then the shared
// catalogue script adds its card animation, bag and favourites interactions.
const allCards=products.map(p=>{
 const picture=image(p),template=!p.image_url||picture.includes('-template.');
 return `<article class="pcard in-view" data-static-sku="${esc(p.sku)}"><a class="pcard-media" href="/${slug(p)}">${ingredientArtwork(p) || `<span class="product-art ${template?'product-art--named':''} ${isSoap(p)?'product-art--soap':p.category==='fragrance-oil'?'product-art--perfume':''}"><img src="${esc(picture)}" alt="${esc(imageAlt(p))}" width="640" height="640" loading="lazy" decoding="async">${template?`<span class="product-art__name product-art__name--${p.name.length>29?'compact':p.name.length>17?'medium':'regular'}" aria-hidden="true">${esc(productDisplayName(p))}</span>`:''}</span>`}</a><div class="pcard-body"><p class="pcard-collection">${esc(category(p))}</p><h3 class="pcard-title"><a href="/${slug(p)}">${esc(productDisplayName(p))}</a></h3><p class="pcard-description">${esc(description(p))}</p>${packCardPrice(p)}<a class="pill-btn" href="/${slug(p)}">View fragrance &amp; pack sizes →</a></div></article>`;
}).join('');
const allDirectory=`<!-- DIRECTORY_START --><details class="catalogue-directory"><summary>Explore every fragrance in our catalogue <span>+</span></summary><p>Read fragrance descriptions, compare bulk packs, and keep the exact product code for your next order.</p><ul>${products.map(p=>`<li><a href="/${slug(p)}">${esc(productDisplayName(p))} <small>${esc(p.sku)}</small></a></li>`).join('')}</ul></details><!-- DIRECTORY_END -->`;
const allHero=`<section class="page-hero">
 <div class="catalogue-hero-copy">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">${allName}</span></nav>
  <h1>Buy fragrance oils <em>online in India.</em></h1>
  <p class="hero-desc">Shop fragrance oils by application, or browse essential oils, carrier oils and ingredients. Compare 100 ml bottles and 500 g to 10 kg packs with GST-inclusive prices on individual products. We dispatch from New Delhi and deliver across India.</p>
  <div class="catalogue-hero-links"><a class="catalogue-anchor" href="#catalogue">Compare products &amp; prices <span aria-hidden="true">↓</span></a><a class="catalogue-hero-sample" href="/sample-box.html">Mix seven samples across ranges</a></div>
  <nav class="catalogue-hero-links page-hero-meta" aria-label="Shop by application">
   <a class="catalogue-hero-sample" href="/candle-fragrances.html">Candle fragrances</a>
   <a class="catalogue-hero-sample" href="/fragrance-oils.html">Perfume concentrates</a>
   <a class="catalogue-hero-sample" href="/agarbatti-fragrances.html">Agarbatti &amp; dhoop</a>
   <a class="catalogue-hero-sample" href="/${SOAP_COLLECTION}">Soap &amp; detergent</a>
   <a class="catalogue-hero-sample" href="/${essentialPage}">Essential oils &amp; ingredients</a>
  </nav>
 </div>
 <figure class="catalogue-hero-visual"><img src="/assets/perfume-atelier-square.webp" alt="Shiv Prem Agencies fragrance oils" width="900" height="1000" fetchpriority="high" decoding="async"></figure>
</section>`;
const allLearning=`<section class="catalogue-learning" aria-labelledby="learning-title"><div><p class="eyebrow">A LITTLE KNOW-HOW GOES A LONG WAY</p><h2 id="learning-title">Choose with a clear brief.</h2><p>Find the collection that fits what you make, then test with your own base before planning a larger order.</p></div><a href="/guide-choosing-candle-fragrance-oils.html"><span>01 / CANDLE MAKING</span><h3>Choose a candle fragrance oil</h3><p>Start with the scent direction, wax and trial size that fit your next candle collection.</p><b>Read the candle guide ↗︎</b></a><a href="/guide-choosing-perfume-fragrance-oils.html"><span>02 / PERFUME MAKING</span><h3>Build a perfume shortlist</h3><p>Compare perfume fragrance oils, record your product codes and test compatibility with your chosen base.</p><b>Read the perfume guide ↗︎</b></a></section>`;
const allFaq=`<section class="catalogue-faq" aria-labelledby="collection-faq-title"><div><p class="eyebrow">BEFORE YOU BEGIN</p><h2 id="collection-faq-title">A few good questions.</h2><p>More questions? <a href="/#contact">Talk to our team.</a></p></div><div><details><summary>Can I try a fragrance before ordering in bulk?</summary><p>Choose seven 10 ml samples in the <a href="/sample-box.html">Discovery Box</a> from eligible candle, agarbatti, dhoop, soap and detergent fragrances, essential oils and ingredients. For perfume concentrates, contact our team with the product code and intended use to discuss separate trial options.</p></details><details><summary>How do I compare bottle and bulk prices?</summary><p>The 100 ml bottle price includes 18% GST. The rate per kilogram excludes GST. Open a product to see GST and delivery for each pack. The weight of a 100 ml bottle’s contents depends on the oil’s density.</p></details><details><summary>How do I choose the right collection?</summary><p>Use candle fragrances for candle-making trials, perfume fragrance oils for your perfume concept after compatibility checks, and agarbatti or dhoop fragrances for incense formulations. Always test a small batch in your own materials before production.</p></details><details><summary>When will my order be dispatched?</summary><p>Orders are generally dispatched in 3–4 business days after payment confirmation. Delivery time depends on the address; contact us before ordering if you have a specific deadline.</p></details></div></section>`;
const allConsult=`<section class="catalogue-consult"><p class="eyebrow">LET’S FIND YOUR SIGNATURE</p><h2>A fragrance in mind?<br><em>Let’s talk about it.</em></h2><p>Tell us what you make, the scent direction you need and your required quantity. Our team can help you select a starting point.</p><div><a class="button primary" href="/#contact">Enquire about a blend <span aria-hidden="true">↗︎</span></a><a class="catalogue-other-link" href="/candle-fragrances.html">Explore candle fragrances <span aria-hidden="true">→</span></a></div></section>`;
let allPage=await readFile(new URL('candle-fragrances.html',root),'utf8');
allPage=allPage.replace(/<details class="candle-scent-guide">[\s\S]*?<\/details>/, '');
allPage=allPage.replace('<a href="/500g-candle-fragrance-oils.html">Compare 500 g packs</a>', '100 ml bottles and 500 g to 10 kg packs');
allPage=allPage.replace('/wholesale-fragrance-oils.html?collection=candle#quote', '/wholesale-fragrance-oils.html#quote');
allPage=allPage.replace('Shop candle fragrance oils', 'Explore the fragrance library').replace('Try seven candle fragrances before buying in bulk.', 'Big ideas start with a little sample.');
allPage=allPage.replace(/<title>[^<]*<\/title>/,`<title>${allTitle}</title>`);
allPage=allPage.replace(/(<meta property="og:title" content=")[^"]*/,`$1${allTitle}`);
allPage=allPage.replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*/g,`$1${allDescription}`);
allPage=allPage.replace('content="https://www.shivpremagencies.in/assets/products/candle-4.webp"','content="https://www.shivpremagencies.in/assets/perfume-atelier-square.webp"');
allPage=allPage.replaceAll('https://www.shivpremagencies.in/candle-fragrances.html',allUrl);
allPage=allPage.replaceAll('Candle fragrance oils','All fragrance products');
allPage=allPage.replace('<body class="catalogue-page" data-catalogue="candle">','<body class="catalogue-page all-products-page" data-catalogue="all">');
allPage=allPage.replace('<a href="/all-products.html">All products</a>','<a href="/all-products.html" aria-current="page">All products</a>');
allPage=allPage.replace(/<nav class="header-nav" aria-label="Main navigation">[\s\S]*?<\/nav>/,'<nav class="header-nav" aria-label="Main navigation"><a href="/">Home</a><a href="/candle-fragrances.html">Candle fragrances</a><a href="/agarbatti-fragrances.html">Agarbatti &amp; dhoop</a><a href="/fragrance-oils.html">Fragrance oils</a><a href="/essential-oils.html">Essential oils</a><a class="nav-sample" href="/sample-box.html">Sample box <small>₹999.00</small></a><a href="/all-products.html" aria-current="page">All products</a><a href="/journal.html">The journal</a></nav>');
allPage=allPage.replace(/<nav class="collection-nav" aria-label="Shop by collection">[\s\S]*?<\/nav>/,'<nav class="collection-nav" aria-label="Shop by collection"><a class="active" href="/all-products.html" aria-current="page">All fragrances</a><a href="/candle-fragrances.html">Candle fragrance oils</a><a href="/agarbatti-fragrances.html">Agarbatti &amp; dhoop</a><a href="/fragrance-oils.html">Fragrance oils</a><a href="/essential-oils.html">Essential oils</a><a href="/sample-box.html">Build your sample box <span>7 × 10 ml</span></a><a href="/guide-fragrance-load-calculator.html">Fragrance calculator ↗︎</a><a href="/essential-oils.html">Essential oils &amp; ingredients</a></nav>');
allPage=allPage.replace(/<section class="page-hero">[\s\S]*?<\/section>/,allHero);
allPage=allPage.replace(/<section class="catalogue-learning"[\s\S]*?<\/section>/,allLearning);
allPage=allPage.replace(/<section class="catalogue-faq"[\s\S]*?<\/section>/,allFaq);
allPage=allPage.replace(/<section class="catalogue-consult">[\s\S]*?<\/section>/,allConsult);
allPage=allPage.replace(/<div class="filters" id="filters" aria-label="Fragrance collections">[\s\S]*?<\/div>/,'<div class="filters" id="filters" aria-label="Fragrance collections"><button type="button" class="active" data-filter="all" aria-pressed="true">All fragrances</button><button type="button" data-filter="candle" aria-pressed="false">Candle</button><button type="button" data-filter="agarbatti" aria-pressed="false">Agarbatti &amp; dhoop</button><button type="button" data-filter="fragrance-oil" aria-pressed="false">Perfume oils</button><button type="button" data-filter="soap-detergent" aria-pressed="false">Soap &amp; detergent</button><button type="button" data-filter="essential-oil" aria-pressed="false">Essential oils &amp; ingredients</button></div>');
allPage=allPage.replace(/<!-- STATIC_GRID_START -->[\s\S]*?<!-- STATIC_GRID_END -->/,`<!-- STATIC_GRID_START --><div class="product-grid" id="product-grid">${allCards}</div><!-- STATIC_GRID_END -->`);
allPage=allPage.replace(/(<p id="catalogue-result-count"[^>]*>)[^<]*(<\/p>)/,`$1${products.length} fragrances$2`);
const allPrices=products.map(p=>Number(p.price_per_kg)),allMin=Math.floor(Math.min(...allPrices)/50)*50,allMax=Math.ceil(Math.max(...allPrices)/50)*50;
allPage=allPage.replace(/<input type="range" id="price-(min|max)"[^>]*>/g,(_,bound)=>`<input type="range" id="price-${bound}" min="${allMin}" max="${allMax}" value="${bound==='min'?allMin:allMax}" aria-label="${bound==='min'?'Minimum':'Maximum'} price per kilogram">`);
allPage=allPage.replace(/(<b id="price-min-label">)[^<]*/,`$1${money(allMin)}`).replace(/(<b id="price-max-label">)[^<]*/,`$1${money(allMax)}`);
allPage=allPage.replace(/<!-- DIRECTORY_START -->[\s\S]*?<!-- DIRECTORY_END -->/,allDirectory);
allPage=allPage.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,`<script type="application/ld+json">${json(allSchema)}</script>`);
await writeFile(new URL(allPath,root),allPage);
let finalMap=await readFile(sitemapPath,'utf8');finalMap=finalMap.replace('</urlset>',`<url><loc>${allUrl}</loc></url>\n</urlset>`);await writeFile(sitemapPath,finalMap);

// Synchronize the discovery box as well as weight-based fragrance packs.
const samplePath=new URL('sample-box.html',root);
let sampleHtml=await readFile(samplePath,'utf8');
const sampleCandidates = products.filter(isSampleProduct)
 .sort((a, b) => a.name.localeCompare(b.name, 'en'));
const sampleDirectory = `<details class="catalogue-directory"><summary>Browse the ${sampleCandidates.length} options</summary><ul>${sampleCandidates.map(product => `<li><a href="/${slug(product)}">${esc(productDisplayName(product))} · ${esc(sampleLabel(product))} · ${esc(product.sku)}</a></li>`).join('')}</ul></details>`;
sampleHtml = sampleHtml.replace(/(<div class="sample-products" id="sample-products">)[\s\S]*?(<\/div>)/, (_, start, end) => start + sampleDirectory + end)
 .replace(/(<p class="sample-results-count" id="sample-results-count" role="status">)[^<]+/, (_, start) => start + `${sampleCandidates.length} options · choose seven 10 ml samples`);

sampleHtml=sampleHtml.replace(/(<script[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/,(all,start,raw,end)=>{
 const schema=JSON.parse(raw),product=schema['@graph'].find(p=>p['@type']==='Product');
 const sampleUrl = base + '/sample-box.html';
 const samplePage = {
  '@type': 'ItemPage',
  '@id': sampleUrl + '#page',
  url: sampleUrl,
  name: product.name,
  inLanguage: 'en-IN',
  mainEntity: {'@id': product['@id']},
  primaryImageOfPage: {
   '@type': 'ImageObject',
   contentUrl: Array.isArray(product.image) ? product.image[0] : product.image,
   caption: 'Discovery Box catalogue image',
  },
 };
 schema['@graph'] = [...schema['@graph'].filter(entity => entity['@type'] !== 'ItemPage'), samplePage];
 product.offers.price=SAMPLE_PRICE.toFixed(2);
 product.offers.availability='https://schema.org/InStock';
 product.offers.itemCondition='https://schema.org/NewCondition';
 product.offers.shippingDetails=offerShippingDetails(BASE_SHIPPING);
 return start+json(schema)+end;
});
if (!sampleHtml.includes('class="sample-shipping-note"')) {
 sampleHtml = sampleHtml.replace(/(<a class="button primary" href="#build-your-box">[\s\S]*?<\/a>)/, `$1<p class="sample-shipping-note">₹${BASE_SHIPPING} shipping within India</p>`);
}
sampleHtml = sampleHtml.replace(/(<p class="sample-shipping-note">)[^<]+/, (_, start) =>
 start + money(BASE_SHIPPING) + ' shipping · ' + money(SAMPLE_PRICE + BASE_SHIPPING) + ' delivered within India');
await writeFile(samplePath,sampleHtml);

// The deploy snapshot and the live endpoint share one feed renderer.
const feed=live?merchantFeed(products,productPages,JSON.parse(await readFile(new URL('content/optimized-images.json',root),'utf8'))):'<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel></channel></rss>';
await writeFile(new URL('public/merchant-feed.xml',root),feed);
console.log(`Generated current GST-inclusive pack offers and the discovery box in merchant-feed.xml.`);

// Provide real product links before the homepage catalogue JavaScript starts.
const featuredHomePath=new URL('index.html',root);
let featuredHome=await readFile(featuredHomePath,'utf8');
const featuredFallback = ['candle','agarbatti','fragrance-oil'].map(type=>{
 const picks=products.filter(p=>p.category===type).slice(0,3);
 return `<section class="featured-group"><div class="featured-group-head"><h3>${type==='candle'?'Candle fragrances':type==='agarbatti'?'Agarbatti &amp; dhoop':'Perfume fragrance oils'}</h3></div><div class="featured-grid">${picks.map(p=>`<article class="featured-card"><a href="/${slug(p)}">${cardImage(p)}<div class="featured-info"><h4>${esc(productDisplayName(p))}</h4><p>${esc(p.sku)} · 100 ml ${money(bottlePricing(p.price_per_kg).total)} incl. GST</p></div></a></article>`).join('')}</div></section>`;
}).join('');
featuredHome=featuredHome.replace(/(<div id="featured-products-grid" class="featured-groups">)(?:<p class="loading-products">[^<]*<\/p>|<!-- FEATURED_STATIC_START -->[\s\S]*?<!-- FEATURED_STATIC_END -->)(<\/div>)/,`$1<!-- FEATURED_STATIC_START -->${featuredFallback}<!-- FEATURED_STATIC_END -->$2`);
await writeFile(featuredHomePath,featuredHome);
