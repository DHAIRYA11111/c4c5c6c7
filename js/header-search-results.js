import snapshot from '../content/catalogue-snapshot.json' with {type:'json'};
import {collectionForProduct,namedCollection,matchesCatalogueQuery,resultListing} from './catalogue-search.js';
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
 products=data.map(product=>({...product,image_url:product.image_url||defaults.get(product.sku)?.image_url||null}));
}

function urlFor(product){
 const catalogueUrl=collectionForProduct(product)?.path;
 return catalogueUrl?productDetailUrl(product,catalogueUrl):'/#contact';
}

export function renderHeaderSearchResults(results,query){
 const q=query.toLowerCase();
 const collection=namedCollection(q);
 if(collection){
  results.innerHTML='<a class="search-res-view-all" href="'+collection.path+'">Browse '+esc(collection.label)+' ↗︎</a>';
  return;
 }
 const matches=products.filter(product=>matchesCatalogueQuery(product,q))
  .sort((a,b)=>Number(b.name.toLowerCase().startsWith(q))-Number(a.name.toLowerCase().startsWith(q)));
 results.innerHTML=matches.length?matches.slice(0,7).map(p=>'<a class="search-res-item" href="'+urlFor(p)+'">'+productImageMarkup(p,{className:'search-res-thumb',width:52,height:52})+'<span class="search-res-info"><span class="search-res-title">'+esc(productDisplayName(p))+'</span><span class="search-res-meta">'+esc(p.category==='soap-detergent'?'Soap & detergent':p.category==='essential-oil'?'Essential oils & ingredients':p.category==='fragrance-oil'?'Fragrance oils':p.category==='agarbatti'?'Agarbatti & dhoop':p.category==='candle'?'Candle fragrance':p.category||'Fragrance')+'</span></span><span class="search-res-price">'+'₹'+Number(p.price_per_kg??p.price).toLocaleString('en-IN')+'<small>/ kg</small></span></a>').join(''):'<div class="search-res-empty"><p>No matches for “'+esc(query)+'”. Try a different note or ask our team.</p><a href="/#contact">Help me find a fragrance ↗︎</a></div>';
 bindProductImageFallbacks(results);
 if(matches.length)results.insertAdjacentHTML('beforeend','<a class="search-res-view-all" href="'+esc(resultListing(matches,q))+'">Explore matching fragrances ↗︎</a>');
}
