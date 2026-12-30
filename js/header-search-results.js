import snapshot from '../content/catalogue-snapshot.json' with {type:'json'};
import {collectionForProduct,namedCollection,searchCatalogue,resultListing,searchPack,searchProductUrl} from './catalogue-search.js';
import {BOTTLE,packPricing,packLabel} from './product-pricing.js';
import {productDisplayName} from './product-identity.js';
import {productDetailUrl} from './product-links.js';
import {productImageMarkup,bindProductImageFallbacks} from './product-art.js';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let products=snapshot.products;

export async function refreshSearchCatalogue(){
 const {loadPublicCatalogue}=await import('./public-catalogue.js');
 const {data,error}=await loadPublicCatalogue();
 if(error||!data?.length)return;
 const defaults=new Map(products.map(product=>[product.sku,product]));
 products=data.map(product=>{
  const local=defaults.get(product.sku);
  return {...product,image_url:product.image_url||local?.image_url||null,kind:product.kind||local?.kind,family:product.family||local?.family};
 });
}

function resultMarkup(product,pack){
 const collection=collectionForProduct(product);
 const path=productDetailUrl(product,collection?.path||'/all-products.html');
 const label=product.category==='essential-oil' ? product.kind||'Ingredient'
  : product.category==='fragrance-oil' ? 'Perfume concentrate'
  : product.category==='soap-detergent' ? 'Soap & detergent'
  : product.category==='agarbatti' ? (/^DH-/.test(product.sku)?'Dhoop':'Agarbatti') : 'Candle';
 const rate=Number(product.price_per_kg??product.price);
 const price=Number.isFinite(rate)&&rate>0 ? '₹'+packPricing(rate,pack).total.toLocaleString('en-IN',{maximumFractionDigits:2}) : '';
 return `<a class="search-res-item" href="${esc(searchProductUrl(path,pack))}">
  ${productImageMarkup(product,{className:'search-res-thumb',width:52,height:52})}
  <span class="search-res-info"><span class="search-res-title">${esc(productDisplayName(product))}</span>
  <span class="search-res-meta">${esc(product.sku)} · ${esc(label)}</span></span>
  ${price?`<span class="search-res-price">${price}<br><small>${packLabel(pack)} incl. GST</small></span>`:''}
 </a>`;
}

export function renderHeaderSearchResults(results,query){
 const q=query.toLowerCase();
 if (/^\s*(?:100\s*ml(?:\s+(?:fragrance oils?|bottles?))?|fragrance oils?\s+100\s*ml)\s*$/i.test(q)) {
  results.innerHTML='<a class="search-res-view-all" href="/100ml-fragrance-oils.html">Compare 100 ml bottles by scent and delivered price ↗︎</a>';
  return;
 }
 const collection=namedCollection(q);
 if(collection){
  results.innerHTML='<a class="search-res-view-all" href="'+collection.path+'">Browse '+esc(collection.label)+' ↗︎</a>';
  return;
 }
 const matches=searchCatalogue(products,q);
 const pack=searchPack(q)??BOTTLE;
 results.innerHTML=matches.length?matches.slice(0,7).map(product=>resultMarkup(product,pack)).join(''):'<div class="search-res-empty"><p>No matches for “'+esc(query)+'”. Try a different note or ask our team.</p><a href="/wholesale-fragrance-oils.html#quote">Help me find a fragrance ↗︎</a></div>';
 bindProductImageFallbacks(results);
 if(matches.length)results.insertAdjacentHTML('beforeend','<a class="search-res-view-all" href="'+esc(resultListing(matches,q))+'">Explore matching fragrances ↗︎</a>');
}
