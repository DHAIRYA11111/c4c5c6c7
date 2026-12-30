import {readFile,writeFile} from 'node:fs/promises';
import {bottlePricing} from '../js/product-pricing.js';
import {BOTTLE_SHIPPING} from '../js/shipping.js';
import {scentProfile} from '../js/scent-guide.js';
import {productHeading} from '../js/product-heading.js';

const root=new URL('../',import.meta.url);
const data=async file=>JSON.parse(await readFile(new URL('content/'+file+'.json',root),'utf8'));
const {products}=await data('catalogue-snapshot');
const pages=await data('product-pages');
const path='100ml-fragrance-oils.html';
const origin='https://www.shivpremagencies.in', url=origin+'/'+path;
const money=new Intl.NumberFormat('en-IN',{currency:'INR',style:'currency'});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups=[
 ['candles','candle','Candles','Candle fragrance oils','C-039 C-030 C-004 S-021 S-006','candle-fragrances.html','For a sweet candle, compare Vanilla with Ylang & Vanilla. Test each scent in the same wax and wick combination before scaling up.'],
 ['perfume','fragrance-oil','Perfume','Perfume fragrance oils','FO-027 FO-023 FO-057 FO-048','fragrance-oils.html','These are perfume concentrates for formulation. Compare the scent on separate labelled blotters and ask for application guidance before blending.'],
 ['incense','agarbatti','Incense','Agarbatti and dhoop fragrances','AG-007 AG-006 AG-008 DH-011 AG-020 AG-039','agarbatti-fragrances.html','Compare Rose 600 with Rose 200 by product code. For a sandalwood direction, look at Sandal 202 for agarbatti and Sandal DLX for dhoop.'],
 ['soap','soap-detergent','Soap','Soap and detergent fragrances','SD-027 SD-025 SD-054 SD-055','soap-detergent-cosmetic-fragrances.html','Start with the base you already use. Compare Lavender, Jasmine and Rose in separate trials and record any colour or scent changes.'],
 ['ingredients','essential-oil','Ingredients','Essential oils and ingredients','EO-023 EO-008 EO-004 EO-001','essential-oils.html','An essential oil and a fragrance oil with the same name are different materials. Check the ingredient identity and request specifications by product code.']
];
const listed=new Set();
const lists=[];
function section([id,category,label,title,favourites,categoryPath,intro]){
 const picks=favourites.split(' ');
 const rank=p=>picks.includes(p.sku)?picks.indexOf(p.sku):picks.length;
 const items=products.filter(p=>p.category===category&&p.active!==false).sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name,'en-IN'));
 if(!items.length)return '';
 const rows=items.map(p=>{
  const page=pages[p.sku];
  if(!page||listed.has(p.sku)||!(p.price_per_kg>0))throw Error('Invalid 100 ml listing '+p.sku);
  listed.add(p.sku);
  const name=productHeading(p),price=bottlePricing(p.price_per_kg);
  const nameShort=name.replace(/ (Candle|Perfume|Soap) Fragrance Oil$/,'').replace(/ Agarbatti Fragrance$/,'');
  const notes=scentProfile(p)?.notes?.join(' · ')||'';
  const kind=category==='agarbatti'?(p.sku.startsWith('DH-')?'Dhoop':'Agarbatti'):p.kind;
  return `<li data-code="${esc(p.sku)}" data-rate="${Number(p.price_per_kg)}" data-kind="${esc(kind)}">
   <div class="oil"><span>${esc(p.sku)}${kind?' · '+esc(kind):''}</span>
   <h3><a href="${esc(page)}" aria-label="${esc(name)}, 100 ml, ${esc(p.sku)}">${esc(nameShort)}</a></h3>
   <small>${esc(notes)}</small></div>
   <p class="cost"><strong>${money.format(price.total+BOTTLE_SHIPPING)} delivered</strong><small>${money.format(price.total)} incl. GST</small></p>
   <form action="/all-products.html" method="get"><input type="hidden" name="p" value="${esc(p.sku)}"><input type="hidden" name="pack" value="100ml"><input type="hidden" name="buy" value="1"><button aria-label="Buy ${esc(name)}, ${esc(p.sku)}, 100 ml">Buy 100 ml <span aria-hidden="true">→</span></button></form>
  </li>`;
 });
 lists.push({'@type':'ItemList','@id':url+'#list-'+id,name:title+' · 100 ml',numberOfItems:items.length,
  itemListElement:items.map((p,i)=>({'@type':'ListItem',position:i+1,name:productHeading(p)+' 100 ml',url:origin+pages[p.sku]}))});
 return `<section class="range" data-category="${category}" id="${id}" aria-labelledby="label-${id}">
 <div class="story"><h2 id="label-${id}">${title}</h2><p>${esc(intro)}</p><a href="/${categoryPath}">All pack sizes <span aria-hidden="true">↗</span></a></div>
 <div><ul>${rows.join('')}</ul><button type="button" class="more" hidden></button></div></section>`;
}
const sections=groups.map(section).join('\n');
if(listed.size!==products.filter(p=>p.active!==false).length)throw Error('100 ml listings incomplete');
const title='100 ml Fragrance Oils in India | Prices & Delivery | Shiv Prem';
const description='Compare 100 ml fragrance oils for candles, perfume, agarbatti and soap. Search by scent or code and see prices with GST plus ₹80 delivery per bottle in India.';
const schema={'@context':'https://schema.org','@graph':[
 {'@type':'CollectionPage','@id':url+'#page',url,name:title,description,inLanguage:'en-IN',breadcrumb:{'@id':url+'#breadcrumb'},
  mainEntity:lists.map(list=>({'@id':list['@id']})),isPartOf:{'@type':'WebSite',name:'Shiv Prem Agencies',url:origin+'/'}},
 {'@type':'BreadcrumbList','@id':url+'#breadcrumb',itemListElement:[
  {'@type':'ListItem',position:1,name:'Home',item:origin+'/'},
  {'@type':'ListItem',position:2,name:'All products',item:origin+'/all-products.html'},
  {'@type':'ListItem',position:3,name:'100 ml bottles',item:url}]},...lists]};
const brand='<a class="product-brand" href="/"><img src="/assets/shivprem-logo.webp" width="40" height="40" alt=""><span class="brand-text">SHIV PREM<small>AGENCIES · EST. 2001</small></span></a>';
const html=`<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:url" content="${url}"><meta property="og:site_name" content="Shiv Prem Agencies">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${origin}/assets/fragrance-atelier.webp"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/product-detail.css">
<link rel="stylesheet" href="/brand-price.css"><link rel="stylesheet" href="/bottles.css">
<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head>
<body class="bottles"><a class="product-skip" href="#main-content">Skip to 100 ml bottles</a>
<header class="product-header">${brand}<nav aria-label="Main navigation"><a href="/all-products.html">All products</a></nav><a class="bag-link" href="/all-products.html?bag=1">Your bag ↗</a></header>
<main id="main-content">
<nav class="product-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/all-products.html">All products</a><span>/</span><span aria-current="page">100 ml bottles</span></nav>
<div class="bottle-lead"><div><p class="kicker">Shiv Prem Agencies · New Delhi</p>
<h1>100 ml fragrance oils</h1><p>Find a scent for your next batch. Compare bottles by use, scent notes and price delivered in India.</p>
<p class="delivery">18% GST included &nbsp;·&nbsp; ₹${BOTTLE_SHIPPING} delivery per bottle</p></div>
<img src="/assets/fragrance-atelier-800.webp" srcset="/assets/fragrance-atelier-480.webp 480w, /assets/fragrance-atelier-800.webp 800w" sizes="(max-width: 700px) 100vw, 45vw" width="800" height="533" fetchpriority="high" alt="Amber fragrance bottles, scent strips and a candle on a workbench"></div>
<nav class="use-links" aria-label="Compare 100 ml bottles by use">${groups.map(([id,,label])=>`<a href="#${id}">${label}</a>`).join('')}</nav>
<section aria-label="Find a 100 ml bottle" class="filters" hidden>
<div class="fields"><label>Search by scent or code<input type="search" id="scent" placeholder="Try vanilla, gulab or AG-007" autocomplete="off"></label>
<label>Delivered price<select id="budget"><option value="">Any price</option>${[200,250,300,400,500,750,1000].map(n=>`<option value="${n}">Up to ₹${n}</option>`).join('')}</select></label>
<label>Sort within each range<select id="sort"><option value="match">Suggested</option><option value="price">Lowest price</option><option value="name">Name A–Z</option></select></label></div>
<div class="suggestions">${['Vanilla','Lavender','Rose','Sandalwood','Jasmine'].map(s=>`<button type="button" data-note="${s}">${s}</button>`).join('')}<button class="reset" type="button" hidden>Reset</button></div>
<p role="status" id="matches" aria-live="polite"></p></section>
<div id="bottle-ranges">${sections}</div>
<section class="choosing"><h2>Which size should I buy?</h2><div>
<h3>Comparing several scents</h3><p>The <a href="/sample-box.html">Discovery Box</a> includes seven different 10 ml samples. Choose from the eligible ranges. Perfume concentrates are sold separately.</p>
<h3>Testing a single oil</h3><p>Choose 100 ml when you know the scent and want to run a trial. Note the product code so you can order the same oil again. The delivered price includes ₹${BOTTLE_SHIPPING} for one bottle. Two bottles ship for ₹${BOTTLE_SHIPPING*2}.</p>
<h3>Planning a larger batch</h3><p>Compare <a href="/wholesale-fragrance-oils.html#pack-price-heading">bulk pack prices</a> after your trial. A 100 ml bottle measures volume. You need the oil’s density to calculate its weight. <a href="/wholesale-fragrance-oils.html?intent=documents#quote">Ask for product documents</a> using the code on your bottle.</p>
</div></section></main>
<footer class="product-footer">${brand}<p>Shiv Prem Agencies · Janak Puri, New Delhi</p><a href="tel:+919599777465">+91 95997 77465</a></footer>
<script type="module" src="/js/bottle-guide.js"></script></body></html>`;
await writeFile(new URL(path,root),html);
