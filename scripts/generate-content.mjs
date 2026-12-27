import {collectionCards} from '../js/collection-cards.js';
import { PERFUME_PRODUCTS } from '../js/catalogue-perfume.js';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {journalArticles} from '../content/journal.mjs';
import {journalPathways} from '../content/journal-pathways.mjs';
import {DEFAULT_PRODUCTS} from '../js/catalogue.js';
import {AGARBATTI_PRODUCTS} from '../js/catalogue-agarbatti.js';
const base='https://www.shivpremagencies.in';
const date='2026-10-31';
const displayDate = value => new Date(value + 'T12:00:00+05:30').toLocaleDateString('en-IN', {day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'});
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=value=>JSON.stringify(value).replace(/</g,'\\u003c');
const brand='<a class="brand" href="/"><img src="/assets/shivprem-logo.webp" width="42" height="42" alt=""><span class="brand-text">SHIV PREM<small>AGENCIES · EST. 2001</small></span></a>';
const header=`<a class="skip-link" href="#main-content">Skip to content</a><div class="journal-topnote"><span>25+ years of fragrance</span><span>✦</span><a href="/sample-box.html">Discover 7 fragrances · 10 ml each · ₹999.00</a></div><header class="site-header journal-header">${brand}<nav class="header-nav" aria-label="Main navigation"><a href="/candle-fragrances.html">Candle fragrances</a><a href="/agarbatti-fragrances.html">Agarbatti & dhoop</a><a href="/fragrance-oils.html">Fragrance oils</a><a href="/sample-box.html">Sample box</a><a href="/journal.html" aria-current="page">The journal</a></nav><a class="journal-shop" href="/#contact">Talk to our team ↗︎</a></header>`;
const footer=`<footer class="journal-footer"><div>${brand}<p>Fragrance for the makers. Rooted in Old Delhi, since 2001.</p><p>510, Kirti Shikhar, Ansal Plaza, Janak Puri, New Delhi — 110058</p></div><nav aria-label="Footer navigation"><a href="/">Home</a><a href="/sample-box.html">Sample box</a><a href="/journal.html">The journal</a><a href="tel:+919599777465">+91 95997 77465</a><a href="/#contact">Wholesale enquiries</a></nav></footer>`;
function head(title,description,path,image,schemas,type='website'){
 const brandedTitle = title + ' | Shiv Prem Agencies';
 const pageTitle = brandedTitle.length <= 70 ? brandedTitle : title;
 return `<!doctype html><html lang="en-IN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#123c2b"><title>${esc(pageTitle)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${base}/${path}"><meta property="og:type" content="${type}"><meta property="og:locale" content="en_IN"><meta property="og:site_name" content="Shiv Prem Agencies"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${base}/${path}"><meta property="og:image" content="${base}${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${base}${image}"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="manifest" href="/site.webmanifest"><link rel="alternate" type="application/rss+xml" title="The Shiv Prem Journal" href="/journal.xml"><link rel="stylesheet" href="/atelier.css"><link rel="stylesheet" href="/journal.css"><script type="application/ld+json">${json({'@context':'https://schema.org','@graph':schemas})}</script></head><body class="journal-page">`;
}
function breadcrumb(title,path){return {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:base+'/'},{'@type':'ListItem',position:2,name:'The fragrance journal',item:base+'/journal.html'},...(path==='journal.html'?[]:[{'@type':'ListItem',position:3,name:title,item:base+'/'+path}])]};}
const card=a=>`<article class="journal-card" data-category="${esc(a.category)}" data-search="${esc((a.title+' '+a.description).toLowerCase())}"><a href="/${a.slug}.html"><div class="journal-card-image"><img src="${a.image}" alt="${esc(a.imageAlt)}" width="640" height="460" loading="lazy"><span class="journal-card-arrow" aria-hidden="true">↗︎</span></div><div class="journal-meta"><span>${a.category}</span><span>${a.readTime}</span></div><h3>${esc(a.shortTitle)}</h3><p>${esc(a.description)}</p></a></article>`;
const cta=`<section class="journal-cta"><div><p class="eyebrow">PUT YOUR IDEAS INTO PRACTICE</p><h2>Seven notes. Your next beginning.</h2><p>Choose seven fragrance oils, 10 ml each, in the ₹999.00 discovery box.</p></div><a href="/sample-box.html" class="button primary">Build your sample box <span>↗︎</span></a></section>`;
const feature=journalArticles[0];
const categories=[...new Set(journalArticles.map(a=>a.category))];
const journal=head('Fragrance Oil Buying & Making Guides','Compare agarbatti samples, plan candle batches and choose oils for perfume, soap and detergent with buying guides for fragrance makers.','journal.html','/assets/sample-discovery-v2.webp',[breadcrumb('The fragrance journal','journal.html'),{'@type':'Blog',name:'The Shiv Prem Fragrance Journal',url:base+'/journal.html',publisher:{'@id':base+'/#organization'},blogPost:journalArticles.map(a=>({'@type':'BlogPosting',headline:a.title,url:base+'/'+a.slug+'.html'}))}])+header+`<main id="main-content"><nav class="journal-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><span aria-current="page">The journal</span></nav><section class="journal-hero"><div><p class="eyebrow">GOOD IDEAS BEGIN WITH A LITTLE KNOWLEDGE</p><h1>The fragrance<br><em>journal.</em></h1></div><p>Compare incense samples and candle fragrance loads, choose perfume and soap oils, and plan a bulk order.</p></section><a href="/${feature.slug}.html" class="journal-feature"><div class="journal-feature-image"><img src="${feature.image}" alt="${feature.imageAlt}" width="640" height="640" fetchpriority="high"></div><div class="journal-feature-copy"><div class="journal-meta"><span>START HERE</span><span>${feature.readTime}</span></div><h2>${feature.shortTitle}</h2><p>${feature.description}</p><span class="underlined-link">Read the guide ↗︎</span></div></a><section class="journal-library"><div class="journal-library-head"><h2>A notebook for the makers.</h2><label class="journal-search"><span class="sr-only">Search articles</span><input type="search" id="journal-search" placeholder="Find a guide…"></label></div><div class="journal-filters" role="group" aria-label="Article topics"><button data-journal-filter="all" aria-pressed="true">All notes</button>${categories.map(c=>`<button data-journal-filter="${esc(c)}" aria-pressed="false">${c}</button>`).join('')}</div><div class="journal-grid" id="journal-grid">${journalArticles.map(card).join('')}</div><p class="journal-empty" id="journal-empty" hidden>No matching guides. Try a different topic or search.</p><p class="sr-only" id="journal-results" role="status">${journalArticles.length} guides</p></section><section class="journal-author" id="naman-sansi"><h2>Naman Sansi</h2><p>Shiv Prem Agencies · New Delhi</p><p>For questions about the products and order planning in these guides, <a href="/#contact">contact our team</a>.</p></section>${cta}</main>${footer}<script type="module" src="/js/journal.js"></script></body></html>`;
await writeFile(new URL('../journal.html',import.meta.url),journal);
const articlesBySlug = new Map(journalArticles.map(article => [article.slug, article]));
for (const a of journalArticles) {
 const path=a.slug+'.html';
 const published = a.published || date;
 const updated = a.updated || published;
 const articleAuthor = a.author ? {'@type':'Person',name:a.author,url:base+'/journal.html#naman-sansi',affiliation:{'@type':'Organization',name:'Shiv Prem Agencies'}} : {'@type':'Organization',name:'Shiv Prem Agencies',url:base+'/#about'};
 const customCta = a.cta;
 const articleCta = customCta
   ? `<section class="journal-cta"><div><h2>${esc(customCta.title)}</h2><p>${esc(customCta.description)}</p></div><a href="${esc(customCta.href)}" class="button primary">${esc(customCta.label)} →</a></section>`
   : a.category === 'Perfume making'  ? '<section class="journal-cta"><div><h2>Build your perfume shortlist.</h2><p>Compare scent profiles, keep the product codes and ask about the trial quantities for your base.</p></div><a href="/fragrance-oils.html" class="button primary">Explore perfume oils →</a></section>' : cta;
 const schema={'@type':'BlogPosting','@id':base+'/'+path+'#article',headline:a.title,description:a.description,image:[base+a.image],datePublished:published,dateModified:updated,author:articleAuthor,publisher:{'@type':'Organization',name:'Shiv Prem Agencies',url:base,logo:{'@type':'ImageObject',url:base+'/assets/shivprem-logo.webp'}},mainEntityOfPage:base+'/'+path,inLanguage:'en-IN',articleSection:a.category};
 const relatedSlugs = journalPathways[a.slug] ?? journalArticles.filter(article => article.slug !== a.slug && article.category === a.category).slice(0, 3).map(article => article.slug);
 const related = relatedSlugs.map(slug => articlesBySlug.get(slug)).filter(Boolean);
 const html=head(a.title,a.description,path,a.image,[schema,breadcrumb(a.title,path)],'article')+header+`<main id="main-content"><nav class="journal-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>›</span><a href="/journal.html">The journal</a><span>›</span><span aria-current="page">${esc(a.category)}</span></nav><article><header class="article-heading"><div class="journal-meta"><span>${a.category}</span><span>${a.readTime}</span></div><h1>${esc(a.title)}</h1><p>${esc(a.intro)}</p><div class="article-byline"><a href="${a.author ? '/journal.html#naman-sansi' : '/#about'}">By ${esc(a.author || 'Shiv Prem Agencies')}</a><time datetime="${published}">${displayDate(published)}</time></div></header><figure class="article-cover"><img src="${a.image}" alt="${esc(a.imageAlt)}" width="1024" height="1024" fetchpriority="high"></figure><div class="article-layout"><aside class="article-toc" aria-label="On this page"><p>Inside this note</p><ol>${a.sections.map(s=>`<li><a href="#${s.id}">${esc(s.title)}</a></li>`).join('')}</ol><div class="article-tools"><button id="article-share" type="button">Copy link ↗︎</button><button id="article-print" type="button">Print guide</button></div><p id="article-tool-status" class="article-tool-status" role="status"></p></aside><div class="article-prose">${a.sections.map(s=>`<section id="${s.id}"><h2>${esc(s.title)}</h2>${s.html}</section>`).join('')}<div class="article-takeaway"><span>A note to keep</span><p>${esc(a.takeaway)}</p></div><p class="article-author-note">From the Shiv Prem Agencies journal. These guides support your planning; application guidance and testing must relate to your own materials and finished product. <a href="/#contact">Contact our fragrance team</a> with your product code and requirements.</p></div></div></article>${articleCta}${related.length ? `<section class="journal-related"><div class="journal-related-inner"><p class="eyebrow">KEEP YOUR IDEAS GROWING</p><h2>A few more useful notes.</h2><div class="journal-grid">${related.map(card).join('')}</div></div></section>` : ''}</main>${footer}<script type="module" src="/js/journal.js"></script></body></html>`;
 await writeFile(new URL('../'+path,import.meta.url),html);
}
const homePath=new URL('../index.html',import.meta.url);let home=await readFile(homePath,'utf8');
home=home.replace(/(<div class="collection-grid" id="collection-grid">)(?:<!-- COLLECTIONS_START -->[\s\S]*?<!-- COLLECTIONS_END -->)?(<\/div>)/,(_,start,end)=>start+'<!-- COLLECTIONS_START -->'+collectionCards()+'<!-- COLLECTIONS_END -->'+end);
const homeSection=`<!-- JOURNAL_START --><section class="journal-home atelier-section" id="journal"><div class="section-top"><div><p class="eyebrow">FROM OUR NOTEBOOK TO YOUR NEXT CREATION</p><h2>A little inspiration.<br><em>A lot of possibility.</em></h2></div><a class="underlined-link" href="/journal.html">Read the fragrance journal ↗︎</a></div><div class="journal-grid">${['guide-agarbatti-fragrance-samples','guide-choosing-candle-fragrance-oils','guide-fragrance-sample-testing'].map(slug=>articlesBySlug.get(slug)).map(card).join('')}</div></section><!-- JOURNAL_END -->`;
home=home.includes('<!-- JOURNAL_START -->')?home.replace(/<!-- JOURNAL_START -->[\s\S]*?<!-- JOURNAL_END -->/,homeSection):home.replace('</main>',homeSection+'\n</main>');
if(!home.includes('href="journal.css"'))home=home.replace('href="marketplace.css">','href="marketplace.css"><link rel="stylesheet" href="journal.css"><link rel="alternate" type="application/rss+xml" title="The Shiv Prem Journal" href="/journal.xml">');
await writeFile(homePath,home);
for(const [filename,products] of [['candle-fragrances.html',DEFAULT_PRODUCTS],['agarbatti-fragrances.html',AGARBATTI_PRODUCTS],['fragrance-oils.html',PERFUME_PRODUCTS]]){
 const path=new URL('../'+filename,import.meta.url);let html=await readFile(path,'utf8');
 const directory=`<!-- DIRECTORY_START --><details class="catalogue-directory"><summary>Explore every fragrance in our supplied catalogue <span>+</span></summary><p>Browse by name. Current pack options, pricing and availability appear in the product details.</p><ul>${products.map(p=>`<li><a href="/${filename}?p=${encodeURIComponent(p.sku)}">${esc(p.name)} <small>${p.sku}</small></a></li>`).join('')}</ul></details><!-- DIRECTORY_END -->`;
 html=html.includes('<!-- DIRECTORY_START -->')?html.replace(/<!-- DIRECTORY_START -->[\s\S]*?<!-- DIRECTORY_END -->/,directory):html.replace('</main>',directory+'</main>');
 await writeFile(path,html);
}
await import('./generate-policies.mjs');
const urls=['','returns-refunds.html','shipping-delivery.html','terms-conditions.html','fragrance-oils.html','candle-fragrances.html','agarbatti-fragrances.html','sample-box.html','journal.html','privacy.html',...journalArticles.map(a=>a.slug+'.html')];
urls.push('essential-oils.html', 'wholesale-fragrance-oils.html', '500g-candle-fragrance-oils.html', 'christmas-candle-fragrance-kit.html', 'soap-detergent-cosmetic-fragrances.html');
await writeFile(new URL('../public/sitemap.xml',import.meta.url),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(path=>`\n<url><loc>${base}/${path}</loc></url>`).join('')}\n</urlset>\n`);
await writeFile(new URL('../public/journal.xml',import.meta.url),`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>The Shiv Prem Fragrance Journal</title><link>${base}/journal.html</link><description>Guides and calculators for incense, candles, perfume and soap makers.</description><language>en-IN</language>${journalArticles.map(a=>`<item><title>${esc(a.title)}</title><link>${base}/${a.slug}.html</link><guid>${base}/${a.slug}.html</guid><description>${esc(a.description)}</description><pubDate>${new Date((a.published || date) + 'T00:00:00+05:30').toUTCString()}</pubDate></item>`).join('')}</channel></rss>`);
await mkdir(new URL('../public/downloads/',import.meta.url),{recursive:true});
const trialFields = [
 'Trial', 'Fragrance name', 'Product code', 'Batch reference', 'Wax and batch', 'Wick',
 'Vessel and diameter', 'Wax g', 'Fragrance g', 'Pour date', 'Test date', 'Cold throw (0–5)',
 'Hot throw (0–5)', 'Assessment time', 'First impression', 'Later impression',
 'Fit with brief', 'Application questions', 'Next action'
];
const trialRows = ['Control (unscented)', ...'ABCDEFG'].map(label =>
 [label, ...Array(trialFields.length - 1).fill('')].join(','));
await writeFile(new URL('../public/downloads/fragrance-sample-scorecard.csv',import.meta.url),
 [trialFields.join(','), ...trialRows].join('\n') + '\n');
await import('./generate-product-pages.mjs');
const {unavailableSoapPaths} = await import('./generate-soap-products.mjs');
if (unavailableSoapPaths.length) {
 const map = new URL('../public/sitemap.xml', import.meta.url);
 const sitemap = await readFile(map, 'utf8');
 await writeFile(map, sitemap.replace('</urlset>', unavailableSoapPaths.map(file => `<url><loc>${base}/${file}</loc></url>`).join('\n') + '\n</urlset>'));
}
// The wholesale form needs the same current catalogue used by the product pages.
await import('./generate-support-pages.mjs');
await import('./collection-breadcrumbs.mjs');
console.log('Generated journal, guides, product pages, catalogue directories, RSS and sitemap.');
await import('./render-sample-packs.mjs');
await import('./link-policies.mjs');
await import('./link-storefront-navigation.mjs');
await import('./responsive-images.mjs');

await import('./finalize-sitemap.mjs');
