import './botanical-carousel.js';
const $ = selector => document.querySelector(selector);
const directions = {
 floral: { title:'Let something beautiful bloom.', note:'Explore floral directions, from familiar rose to aromatic lavender.', candle:[['Rose Oil','rose'],['Geranium & Lavender','geranium'],['Cherry Blossom','cherry blossom']], agarbatti:[['Mogra','mogra'],['Rose','rose'],['Jasmine','jasmine']] },
 woody: { title:'Find your warmer side.', note:'A starting point for woody, resinous and deeper fragrance ideas.', candle:[['Oud','oud'],['Cedar','cedar'],['Patchouli','patchouli']], agarbatti:[['Sandal','sandal'],['Amber','amber'],['Wood','wood']] },
 fresh: { title:'Make a little room for freshness.', note:'Discover green, citrus and airy directions for your next concept.', candle:[['Bergamot','bergamot'],['Green Bamboo','green bamboo'],['Fresh Linen','fresh linen']], agarbatti:[['Geranium Green','geranium green'],['Pineapple','pineapple'],['Flora Bouquet','flora bouquet']] },
 sweet: { title:'A note worth lingering over.', note:'Explore a sweeter direction, from fruit to warming gourmand ideas.', candle:[['Vanilla','vanilla'],['Coffee','coffee'],['Apple Cinnamon','apple cinnamon']], agarbatti:[['Pineapple','pineapple'],['Frooti','frooti'],['Gulab','gulab']] }
};
let mood='floral';
function renderFinder(){
 const application=$('[name="finder-application"]:checked')?.value||'candle', data=directions[mood];
 const page=application==='candle'?'candle-fragrances.html':'agarbatti-fragrances.html';
 $('#finder-result').innerHTML=`<p>YOUR NEXT EXPLORATION</p><h3>${data.title}</h3><p>${data.note}</p><div class="finder-links">${data[application].map(([name,query])=>`<a href="${page}?search=${encodeURIComponent(query)}">${name} ↗︎</a>`).join('')}</div>`;
}
document.querySelectorAll('[data-mood]').forEach(button=>button.addEventListener('click',()=>{mood=button.dataset.mood;document.querySelectorAll('[data-mood]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));renderFinder();}));
document.querySelectorAll('[name="finder-application"]').forEach(input=>input.addEventListener('change',renderFinder));
renderFinder();
$('#storefront-search-trigger')?.addEventListener('click',()=>$('#header-search-toggle')?.click());

const slides=[...document.querySelectorAll('[data-hero-slide]')],dots=[...document.querySelectorAll('[data-hero-dot]')],carousel=$('.market-hero');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let active=0,paused=reduced.matches,timer,hovered=false,focused=false,initialSlideReady=false;
function show(index){active=(index+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.hidden=i!==active;slide.classList.toggle('is-active',i===active);});dots.forEach((dot,i)=>{dot.classList.toggle('active',i===active);dot.setAttribute('aria-pressed',String(i===active));});$('#hero-slide-label').textContent=slides[active].dataset.slideLabel || (active===0?'01 / THE DISCOVERY BOX':'02 / FRAGRANCE FOR THE MAKERS');}
function schedule(){clearInterval(timer);if(initialSlideReady&&!paused&&!document.hidden&&!hovered&&!focused)timer=setInterval(()=>show(active+1),7500);}
function syncPause(){const button=$('[data-hero-pause]');button.textContent=paused?'Play':'Pause';button.setAttribute('aria-label',paused?'Play campaign slideshow':'Pause campaign slideshow');schedule();}
$('[data-hero-prev]')?.addEventListener('click',()=>{show(active-1);schedule();});$('[data-hero-next]')?.addEventListener('click',()=>{show(active+1);schedule();});dots.forEach(dot=>dot.addEventListener('click',()=>{show(Number(dot.dataset.heroDot));schedule();}));
$('[data-hero-pause]')?.addEventListener('click',()=>{paused=!paused;syncPause();});carousel?.addEventListener('mouseenter',()=>{hovered=true;schedule();});carousel?.addEventListener('mouseleave',()=>{hovered=false;schedule();});carousel?.addEventListener('focusin',()=>{focused=true;schedule();});carousel?.addEventListener('focusout',event=>{focused=carousel.contains(event.relatedTarget);schedule();});document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',()=>{paused=true;syncPause();});syncPause();
async function startHeroAutoplay(){
 const image=slides[0]?.querySelector('img');
 try{await image?.decode?.();}catch{}
 initialSlideReady=true;
 if(slides.length>1)schedule();
}
if(document.readyState==='complete')startHeroAutoplay();
else window.addEventListener('load',startHeroAutoplay,{once:true});

if(!reduced.matches&&'IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');observer.unobserve(entry.target);}}),{threshold:.07});document.querySelectorAll('.section-top,.studio-intro,.about-copy,.journal-card,.making-grid article').forEach(el=>{el.classList.add('reveal-ready');observer.observe(el);});}
