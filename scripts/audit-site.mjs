import {merchantProductImage} from '../lib/merchant-feed.js';
import {SAMPLE_PRICE} from '../js/sample-box-model.js';
import {readFile, readdir, access, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {BOTTLE_SHIPPING, shippingCharge} from '../js/shipping.js';
import {BOTTLE, PACK_OPTIONS, packLabel, packLandingPath, packPricing} from '../js/product-pricing.js';
const root=path.resolve('dist'),base='https://www.shivpremagencies.in';
const files=(await readdir(root)).filter(f=>f.endsWith('.html')&&!/^[0-9a-f-]{36}\.html$/.test(f));
const snapshot=JSON.parse(await readFile('content/catalogue-snapshot.json','utf8'));
const products=new Map(snapshot.products.map(p=>[p.sku,p]));
const errors=[],titles=new Map(),descriptions=new Map(),productIds=new Set(),incoming=new Map();
let links=0,schemas=0,variants=0;
const missingPhotoSkus = new Set();
const productImages = new Map();
const bottleGuide = '100ml-fragrance-oils.html';
const bottleGraph = [];
const htmlByFile=new Map(await Promise.all(files.map(async file=>[file,await readFile(path.join(root,file),'utf8')])));
const indexable=files.filter(file=>!['admin.html','404.html'].includes(file));
const dynamicAnchors=new Set(['account']);
const decode=v=>v.replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'");
const sitemap=await readFile(path.join(root,'sitemap.xml'),'utf8');
const sitemapUrls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
if(new Set(sitemapUrls).size!==sitemapUrls.length)errors.push('sitemap: duplicate URL');
const inventoryIds=new Set();for(const p of snapshot.products){if(inventoryIds.has(p.sku))errors.push('duplicate SKU '+p.sku);inventoryIds.add(p.sku);}
const required=(file,condition,message)=>{if(!condition)errors.push(file+': '+message);};
for(const [file,html]of htmlByFile){
 if (file === 'index.html') {
  // Catch homepage styles accidentally bundled into a different page.
  const sheets = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\.?\/assets\/[^"]+\.css)"/g)];
  const css = (await Promise.all(sheets.map(m => readFile(path.join(root, m[1]), 'utf8')))).join('\n');
  required(file, html.includes('class="maker-actions"') && css.includes('.maker-actions') && css.includes('.maker-intro'), 'missing homepage shopping controls or CSS');
 }
 const isIndexable=indexable.includes(file);
 required(file,/<html[^>]*lang="en-IN"/.test(html),'language missing');
 required(file,/<title>[^<]+<\/title>/.test(html),'title missing');
 required(file,/<meta[^>]*name="description"/.test(html),'description missing');
 if(isIndexable){
  const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description=html.match(/<meta[^>]*name="description"[^>]*content="([^"]+)"/)?.[1];
  required(file,[...decode(title || '')].length <= 70,'title exceeds 70 characters');
  required(file,[...decode(description || '')].length <= 160,'description exceeds 160 characters');
  for(const[value,map,label]of[[title,titles,'title'],[description,descriptions,'description']]){if(map.has(value))errors.push(`${file}: duplicate ${label} with ${map.get(value)}`);else map.set(value,file);}
  required(file,html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/)?.[1]===base+'/'+(file==='index.html'?'':file),'canonical mismatch');
  required(file,(html.match(/<h1[\s>]/g)||[]).length===1,'expected one H1');
  required(file,!/<meta[^>]*name="robots"[^>]*content="[^"]*(?:noindex|none)/.test(html),'unintended noindex');
  required(file,!/Loading fragrances…|lorem ipsum|TODO:|yourdomain\.com/i.test(html),'placeholder content');
 }
 for(const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)){
  try{
   const data=JSON.parse(match[1]);schemas++;
   required(file,data['@context']==='https://schema.org','invalid schema context');
   const graph=data['@graph']||[data];
   required(file,Array.isArray(graph)&&graph.every(item=>item&&typeof item==='object'&&item['@type']),'malformed schema graph');
   if(file===bottleGuide) bottleGraph.push(...graph);
   for(const item of graph){
    if(item['@type']==='ProductGroup'){
     const p=products.get(item.productGroupID);
     required(file,!!p,'unknown product group');
     const photo = merchantProductImage(p);
     if (!photo) missingPhotoSkus.add(p.sku);
     else {
      const image = item.image?.[0];
      required(file,!!image && image===html.match(/property="og:image" content="([^"]+)"/)?.[1],'product photo and share image differ');
      required(file,!productImages.has(image),'photo already used by '+productImages.get(image));
      productImages.set(image,p.sku);
     }
     required(file,!productIds.has(item.productGroupID),'duplicate product group ID');productIds.add(item.productGroupID);
     required(file,item.hasVariant?.length===PACK_OPTIONS.length,'missing pack variants');
     required(file,/<title>[^<]*100 ml[^<]*<\/title>/.test(html),'bottle missing from product title');
     required(file,html.match(/<meta name="description" content="([^"]+)"/)?.[1].includes('100 ml'),'bottle missing from product description');
     const seenPacks=new Set();
     for(const variant of item.hasVariant||[]){
      variants++;
      required(file,variant.sku&&variant.brand?.name==='Shiv Prem Agencies'&&Boolean(variant.image?.length)===Boolean(merchantProductImage(p)),'incomplete variant');
      if(photo) required(file,variant.image?.[0]===item.image?.[0],'pack photo differs from group');
      const bottle = variant.size === packLabel(BOTTLE);
      const pack = bottle ? BOTTLE : variant.weight?.value;
      required(file,PACK_OPTIONS.includes(pack) && !seenPacks.has(pack),'unexpected or duplicate pack variant');
      seenPacks.add(pack);
      if (bottle) {
       const volume = variant.additionalProperty;
       required(file,!variant.weight && volume?.unitCode === 'MLT' && volume.value === 100,'bottle must have volume without assumed weight');
       required(file,variant.sku === p.sku + '-100ML','incorrect bottle SKU');
      }
      const target = packLandingPath('/'+file, pack);
      const shipping = bottle ? BOTTLE_SHIPPING : shippingCharge(Math.round(pack*1000));
      const total = packPricing(p.price_per_kg,pack).total;
      if(snapshot.live){
       required(file,variant.offers?.priceCurrency==='INR'&&Number(variant.offers?.price)===total,'variant price differs from checkout');
       required(file,variant.offers?.url===base+target,'variant URL mismatch');
       required(file,Number(variant.offers?.shippingDetails?.shippingRate?.value)===shipping,'variant shipping differs from checkout');
      }
      required(file,html.includes(`data-price-row="${pack}"`),'variant missing from visible price table');
      const variantPath = bottle ? file : target.slice(1);
      const landing = bottle ? html : await readFile(path.join(root, variantPath), 'utf8');
      const price = landing.match(/data-pack-total>₹([\d,.]+)/)?.[1];
      const delivered = landing.match(/data-pack-delivered>₹([\d,.]+)/)?.[1];
      const quoteParam = bottle ? `pack=${BOTTLE}` : `quantity=${pack}`;
      required(variantPath, landing.includes(quoteParam+'#quote'), 'wholesale selection differs from selected pack');
      required(variantPath, Number(price?.replaceAll(',', '')) === total, 'initial price differs from checkout');
      required(variantPath, Number(delivered?.replaceAll(',', '')) === Number((total+shipping).toFixed(2)), 'incorrect delivered amount');
      required(variantPath, landing.includes(`<option value="${pack}" selected>`) && landing.includes(`name="pack" value="${pack}"`) && landing.includes(`data-buy-label>Buy now · ${packLabel(pack)}`), 'wrong pack selected in initial HTML');
      const options = landing.match(/<select [^>]*data-product-pack[^>]*>([\s\S]*?)<\/select>/)?.[1] || '';
      required(variantPath, (options.match(/<option [^>]* selected>/g)||[]).length===1,'expected one preselected pack');
      required(variantPath, landing.includes(`rel="canonical" href="${base}/${file}"`), 'pack landing canonical mismatch');
     }
     required(file,graph.some(x=>x['@type']==='BreadcrumbList'),'missing product breadcrumbs');
    }
    if(item['@type']==='Product'&&item.offers){
     required(file,item.sku&&item.image?.length&&Number.isFinite(Number(item.offers.price))&&item.offers.priceCurrency==='INR','incomplete product offer');
     if(file==='sample-box.html')required(file,Number(item.offers.price)===SAMPLE_PRICE,'sample offer differs from checkout price');
     const visible=html.match(/data-sample-total[^>]*>₹([\d,.]+)/)?.[1];
     if(visible)required(file,Number(visible.replaceAll(',',''))===Number(item.offers.price),'offer differs from visible price');
    }
   }
  }catch(error){errors.push(`${file}: invalid JSON-LD (${error.message})`);}
 }
 for(const match of html.matchAll(/<img\b([^>]+)>/g)){
  required(file,/\balt="[^"]*"/.test(match[1]),'image missing alt');
  if(file!=='admin.html')required(file,/\bwidth="\d+"/.test(match[1])&&/\bheight="\d+"/.test(match[1]),'image dimensions missing');
 }
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);required(file,new Set(ids).size===ids.length,'duplicate element IDs');
 const socialImage=html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/)?.[1];
 if(socialImage?.startsWith(base))try{await access(path.join(root,new URL(socialImage).pathname));}catch{errors.push(`${file}: missing social image`);}
 for(const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)){
  const href=decode(match[1]);if(/^(tel:|mailto:|data:|blob:)/.test(href))continue;
  const url=new URL(href,base+'/'+file);if(url.origin!==base)continue;
  required(file,url.protocol==='https:','mixed-content asset');
  const target=decodeURIComponent(url.pathname).slice(1)||'index.html';links++;
  try{await access(path.join(root,target));}catch{errors.push(`${file}: missing ${href}`);continue;}
  if(target.endsWith('.html')&&target!==file){if(!incoming.has(target))incoming.set(target,new Set());incoming.get(target).add(file);}
  if(url.hash&&target.endsWith('.html')){const targetHTML=htmlByFile.get(target)??await readFile(path.join(root,target),'utf8');const anchor=decodeURIComponent(url.hash.slice(1));if(!dynamicAnchors.has(anchor)&&!targetHTML.includes(`id="${anchor}"`))errors.push(`${file}: missing anchor ${href}`);}
 }
}
for(const file of indexable){const url=base+'/'+(file==='index.html'?'':file);required(file,sitemapUrls.includes(url),'missing from sitemap');if(file!=='index.html')required(file,incoming.has(file),'orphan page');}
for(const url of sitemapUrls){const u=new URL(url),file=u.pathname.slice(1)||'index.html';required('sitemap',u.origin===base&&!u.search&&!u.hash&&indexable.includes(file),'noncanonical or nonindexable URL '+url);}
for(const [filename,category]of[['candle-fragrances.html','candle'],['fragrance-oils.html','fragrance-oil'],['agarbatti-fragrances.html','agarbatti'],['essential-oils.html','essential-oil'],['all-products.html',null]]){
 const html=htmlByFile.get(filename),list=snapshot.products.filter(p=>category===null||p.category===category);
 required(filename,(html.match(/data-static-sku=/g)||[]).length===list.length,'initial HTML misses catalogue cards');
 for(const p of list)required(filename,html.includes(`data-static-sku="${p.sku}"`),'missing static product '+p.sku);
 const lower=html.match(/<input[^>]*id="price-min"[^>]*min="(\d+)"[^>]*max="(\d+)"[^>]*value="(\d+)"/);
 const upper=html.match(/<input[^>]*id="price-max"[^>]*min="(\d+)"[^>]*max="(\d+)"[^>]*value="(\d+)"/);
 const prices=list.map(p=>Number(p.price_per_kg));
 required(filename,!!lower&&!!upper,'price filter is missing its server-rendered bounds');
 if(lower&&upper&&prices.length)required(filename,Number(lower[2])>=Math.max(...prices)&&Number(lower[3])<=Math.min(...prices)&&Number(upper[2])>=Math.max(...prices),'static price filter excludes catalogue products');
}
for(const [file,html]of htmlByFile){
 if(file!=='admin.html'){
  required(file,!/href="\/?admin\.html"/.test(html),'public navigation exposes admin dashboard');
  required(file,!/href="(?:\/?#collections)">Essential oils<\/a>/i.test(html),'essential oils link does not lead to its enquiry page');
 }
 required(file,!/shipping charges vary by destination and weight/i.test(html),'contradictory shipping charge remains');
}
// Compare the initial, crawlable bottle catalogue with the checkout and product pages.
function auditBottleGuide(html, graph, pages) {
 const check=(condition,message)=>required(bottleGuide,condition,message);
 const url=base+'/'+bottleGuide;
 const money=new Intl.NumberFormat('en-IN',{currency:'INR',style:'currency'});
 const page=graph.find(node=>node['@type']==='CollectionPage' && node.url===url);
 const trail=graph.find(node=>node['@type']==='BreadcrumbList' && node['@id']===page?.breadcrumb?.['@id']);
 const crumbs=trail?.itemListElement;
 const expectedTrail=[base+'/',base+'/all-products.html',url];
 check(crumbs?.length===expectedTrail.length && expectedTrail.every((item,i)=>crumbs[i]?.item===item && crumbs[i].position===i+1),'incorrect bottle breadcrumbs');
 const nav=html.match(/<nav[^>]+aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/)?.[1]||'';
 check(nav.includes('href="/"') && nav.includes('href="/all-products.html"') && /aria-current="page"[^>]*>100 ml/i.test(nav),'missing visible bottle breadcrumbs');

 const listed=new Set(), categories=new Set();
 const lists=graph.filter(node=>node['@type']==='ItemList');
 for(const [,category,id,section] of html.matchAll(/<section\b[^>]*data-category="([^"]+)"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)){
  check(!categories.has(category),'duplicate 100 ml category '+category);
  categories.add(category);
  const list=lists.find(node=>node['@id']===url+'#list-'+id);
  const rows=[...section.matchAll(/<li\b[^>]*data-code="([^"]+)"([^>]*)>([\s\S]*?)<\/li>/g)];
  check(rows.length>0 && list?.numberOfItems===rows.length && list.itemListElement?.length===rows.length &&
    page?.mainEntity?.some(ref=>ref['@id']===list['@id']),'incorrect structured list for '+category);
  for(const [i,[,sku,attrs,row]] of rows.entries()){
   const p=products.get(sku);
   check(p && p.active!==false && p.category===category && !listed.has(sku),'unexpected, misplaced or duplicate bottle '+sku);
   listed.add(sku);
   if(!p)continue;
   const path=pages[sku], entry=list?.itemListElement?.[i];
   check(path && row.includes(`href="${path}"`) && htmlByFile.get(path.slice(1))?.includes(`data-product-sku="${sku}"`),'incorrect canonical product link for '+sku);
   check(entry?.url===base+path && entry.position===i+1 && entry['@type']==='ListItem','incorrect structured product link for '+sku);
   const form=row.match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0]||'';
   check(/<form\b[^>]*action="\/all-products\.html"[^>]*method="get"/i.test(form) &&
     [['p',sku],['pack',BOTTLE],['buy','1']].every(([key,value])=>form.includes(`name="${key}" value="${value}"`)) &&
     /<button\b[^>]*>Buy 100 ml/.test(form),'incorrect 100 ml purchase action for '+sku);
   const {total}=packPricing(p.price_per_kg,BOTTLE);
   check(Number(attrs.match(/data-rate="([^"]+)"/)?.[1])===Number(p.price_per_kg) &&
     row.includes('>'+money.format(total)+' incl. GST<') && row.includes('>'+money.format(total+BOTTLE_SHIPPING)+' delivered<'),
     'incorrect bottle rate, GST or delivered price for '+sku);
  }
 }
 check(lists.length===categories.size && page?.mainEntity?.length===categories.size,'incorrect bottle category coverage');
 for(const p of products.values())if(p.active!==false)check(listed.has(p.sku),'missing 100 ml bottle '+p.sku);
}
auditBottleGuide(htmlByFile.get(bottleGuide)||'',bottleGraph,JSON.parse(await readFile('content/product-pages.json','utf8')));
const sample=htmlByFile.get('sample-box.html')||'';
required('sample-box.html',(sample.match(/class="sample-shipping-note"/g)||[]).length===1,'sample shipping note missing or duplicated');
const checkout = htmlByFile.get('index.html')?.match(/<dialog id="checkout-dialog"[^>]*>([\s\S]*?)<\/dialog>/)?.[1] || '';
required('checkout',checkout.includes('₹50 for the first 100 g') && checkout.includes('₹30 for each additional 100 g') && /Discovery Box[^.]{0,50}₹50/.test(checkout), 'checkout does not state the weight and sample box shipping rules');
required('checkout',checkout.includes('100 ml') && checkout.includes('₹'+BOTTLE_SHIPPING), 'checkout is missing bottle delivery charges');
const feed=await readFile(path.join(root,'merchant-feed.xml'),'utf8');
const feedIds=[...feed.matchAll(/<g:id>([^<]+)<\/g:id>/g)].map(m=>m[1]);
required('feed',new Set(feedIds).size===feedIds.length,'duplicate pack ID');
required('feed',feedIds.length===(snapshot.live?snapshot.products.filter(p=>merchantProductImage(p)).length*PACK_OPTIONS.length+1:0),'incorrect offer count');
const config=JSON.parse(await readFile('vercel.json','utf8'));
required('redirect',config.redirects.some(r=>r.source==='/index.html'&&r.destination==='/'&&r.statusCode===301),'homepage must use 301');
const robots=await readFile(path.join(root,'robots.txt'),'utf8');required('robots',!/^Disallow:\s*\/\s*$/m.test(robots)&&robots.includes('Sitemap: '+base+'/sitemap.xml'),'robots blocks public pages or omits sitemap');
const report={time:new Date().toISOString(),pages:files.length,indexablePages:indexable.length,products:productIds.size,productsWithPhotos:productImages.size,productsAwaitingPhotos:missingPhotoSkus.size,variants,schemas,links,sitemapUrls:sitemapUrls.length,feedOffers:feedIds.length,errors:[...new Set(errors)]};
await writeFile('content/technical-seo-audit.json',JSON.stringify(report,null,2)+'\n');
if(errors.length){console.error(report.errors.join('\n'));process.exitCode=1;}else console.log(JSON.stringify(report));
