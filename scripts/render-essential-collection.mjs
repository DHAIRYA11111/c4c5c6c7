const title = 'Wholesale Essential Oils & Ingredients | Shiv Prem Agencies';
const description = 'Shop essential oils, carrier oils, rosewater and cassia paste in 500 g to 10 kg packs. Compare per kilogram prices from Shiv Prem Agencies, New Delhi.';
const url = 'https://www.shivpremagencies.in/essential-oils.html';
const families = ['Citrus and herbs', 'Floral', 'Woods and spices', 'Carrier and plant oils', 'Waters and pastes'];

const hero = `<section class="page-hero">
 <div class="catalogue-hero-copy">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span>Essential oils &amp; ingredients</span></nav>
  <p class="eyebrow">THE INGREDIENT COLLECTION</p>
  <h1>Essential oils <em>&amp; ingredients.</em></h1>
  <p class="hero-desc">Shop citrus and herbal oils, floral and woody ingredients, carrier oils, rosewater and cassia paste. Compare packs from 500 g to 10 kg, with 18% GST added to the listed per kilogram rates.</p>
  <a class="button primary" href="#catalogue">Browse the collection <span aria-hidden="true">↓</span></a>
 </div>
 <figure class="essential-collection-art"><img src="/assets/essential-oils-editorial-800.webp" alt="Amber oil bottles with rosemary, lavender and bergamot" width="800" height="400" decoding="async"></figure>
</section>`;
const faq = `<section class="catalogue-faq" aria-labelledby="collection-faq-title">
 <div><p class="eyebrow">BEFORE YOU ORDER</p><h2 id="collection-faq-title">Pack sizes and ingredients</h2></div>
 <div class="faq-list">
  <details><summary>How are the oils priced?</summary><p>Rates are in rupees per kilogram before 18% GST. Each product page shows the price including GST for every listed pack size.</p></details>
  <details><summary>How do I check the grade or request batch documents?</summary><p>Share the product code, your required grade and your intended application. Ask which specification, Certificate of Analysis or Safety Data Sheet is available for that item and batch. See <a href="/guide-fragrance-oil-ifra-sds-coa.html">which supplier documents to ask for</a> before you order.</p></details>
  <details><summary>Which oils should I compare for candles?</summary><p>Check the intended application and product specification. Our <a href="/guide-candle-fragrance-oils-vs-essential-oils.html">guide to fragrance oils and essential oils for candles</a> explains what to ask for before testing an oil in wax.</p></details>
  <details><summary>Where can I find carrier oils, rosewater and cassia paste?</summary><p>Use the collection filters. Jojoba, almond, wheat germ and neem are grouped under carrier and plant oils. Rosewater and cassia paste appear under waters and pastes.</p></details>
 </div>
</section>`;

export function renderEssentialCollection(template, list) {
 const schema = {'@context':'https://schema.org','@graph':[
  {'@type':'CollectionPage',name:'Essential oils & ingredients',url,description},
  {'@type':'BreadcrumbList',itemListElement:[
   {'@type':'ListItem',position:1,name:'Home',item:'https://www.shivpremagencies.in/'},
   {'@type':'ListItem',position:2,name:'Essential oils & ingredients',item:url}
  ]}
 ]};
 const filters = ['All ingredients', ...families.filter(family => list.some(p => p.family === family))];
 return template
  .replace(/<title>[^<]+<\/title>/, `<title>${title.replaceAll('&','&amp;')}</title>`)
  .replace(/(<meta name="description" content=")[^"]+/, `$1${description}`)
  .replace(/(<meta property="og:title" content=")[^"]+/, `$1${title.replaceAll('&','&amp;')}`)
  .replace(/(<meta property="og:description" content=")[^"]+/, `$1${description}`)
  .replace(/https:\/\/www\.shivpremagencies\.in\/all-products\.html/g, url)
  .replace(/(<meta property="og:image" content=")[^"]+/, '$1https://www.shivpremagencies.in/assets/catalogue-illustrations/lemongrass-oil.webp')
  .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(schema)}</script>`)
  .replace('data-catalogue="all"', 'data-catalogue="essential-oil"')
  .replace(/<section class="page-hero">[\s\S]*?<\/section>/, hero)
  .replace(/<section class="catalogue-(?:sample-banner|learning)"[\s\S]*?<\/section>/g, '')
  .replace(/<section class="catalogue-faq"[\s\S]*?<\/section>/, faq)
  .replace('/wholesale-fragrance-oils.html#quote">Request a bulk quote', '/wholesale-fragrance-oils.html?collection=essential-oil#quote">Request a bulk quote')
  .replace('Explore the fragrance library', 'Browse oils and ingredients')
  .replace('Skip to fragrances', 'Skip to ingredients')
  .replace('Search fragrances', 'Search ingredients')
  .replace('Explore every fragrance in our catalogue', 'Explore every ingredient in this collection')
  .replace(/<div class="scent-direction"[^>]*>[\s\S]*?<\/div>/, '')
  .replace(/<div class="filters" id="filters"[^>]*>[\s\S]*?<\/div>/,
   `<div class="filters" id="filters" aria-label="Ingredient groups">${filters.map((family,i) =>
    `<button type="button" data-filter="${i ? family : 'all'}" aria-pressed="${!i}"${i ? '' : ' class="active"'}>${family}</button>`
   ).join('')}</div>`)
  .replace(/(<nav class="collection-nav"[^>]*>)[\s\S]*?<\/nav>/,
   '$1<a href="/all-products.html">All products</a><a href="/candle-fragrances.html">Candle fragrance oils</a><a href="/agarbatti-fragrances.html">Agarbatti &amp; dhoop</a><a href="/fragrance-oils.html">Perfume oils</a><a class="active" href="/essential-oils.html" aria-current="page">Essential oils &amp; ingredients</a></nav>')
  .replace(/<a href="\/all-products\.html" aria-current="page">/, '<a href="/all-products.html">');
}
