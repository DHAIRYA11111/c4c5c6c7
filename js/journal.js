import './ui-icons.js';
import { calculateFragranceLoad } from './fragrance-maths.js';
const $=selector=>document.querySelector(selector);
let topic='all';
function filterArticles(){const q=$('#journal-search')?.value.trim().toLowerCase()||'';let count=0;document.querySelectorAll('#journal-grid .journal-card').forEach(card=>{const visible=(topic==='all'||card.dataset.category===topic)&&(!q||card.dataset.search.includes(q));card.hidden=!visible;if(visible)count++;});if($('#journal-empty'))$('#journal-empty').hidden=count>0;if($('#journal-results'))$('#journal-results').textContent=`${count} ${count===1?'guide':'guides'} found`;}
$('#journal-search')?.addEventListener('input',filterArticles);document.querySelectorAll('[data-journal-filter]').forEach(button=>button.addEventListener('click',()=>{topic=button.dataset.journalFilter;document.querySelectorAll('[data-journal-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));filterArticles();}));
$('#article-share')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+location.pathname);$('#article-tool-status').textContent='Link copied.';}catch{$('#article-tool-status').textContent='Copy this page’s address from your browser.';}});
$('#article-print')?.addEventListener('click',()=>window.print());
const gram=n=>Number(n.toFixed(2)).toLocaleString('en-IN',{maximumFractionDigits:2})+' g';
function showOilCost(grams) {
 const field = $('#calc-rate');
 const output = $('#calc-cost');
 if (!field || !output) return;
 const rate = field.valueAsNumber;
 output.hidden = !Number.isFinite(grams) || !Number.isFinite(rate) || rate < 0;
 output.textContent = output.hidden ? '' : 'Oil cost for this batch: ' +
  new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'}).format(grams * rate / 1000);
}
function calculate(){const weight=Number($('#calc-weight').value),load=Number($('#calc-load').value),basis=$('#calc-basis').value;try{if(!$('#calc-weight').value.trim()||!$('#calc-load').value.trim())throw new Error('Enter a weight and fragrance percentage.');const result=calculateFragranceLoad(weight,load,basis);showOilCost(result.oil);$('#calc-message').textContent=`For ${gram(weight)} ${basis==='wax'?'of wax':'combined weight'} at ${load}% of wax weight:`;$('#calc-wax').textContent=gram(result.wax);$('#calc-oil').textContent=gram(result.oil);$('#calc-total').textContent=gram(result.total);$('#calc-finished').textContent=`Fragrance is ${Number(result.finishedPercent.toFixed(2))}% of the combined weight.`;}catch(error){showOilCost();$('#calc-message').textContent=error.message;for(const id of ['calc-wax','calc-oil','calc-total'])$('#'+id).textContent='—';$('#calc-finished').textContent='';}}
if($('[data-load-calculator]')){['calc-basis','calc-weight','calc-load','calc-rate'].forEach(id=>$('#'+id)?.addEventListener('input',calculate));calculate();}
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){document.querySelectorAll('.article-toc a').forEach(a=>{if(a.hash==='#'+entry.target.id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});}});},{rootMargin:'-15% 0px -60% 0px'});document.querySelectorAll('.article-prose>section').forEach(section=>observer.observe(section));}
