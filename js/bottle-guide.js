import {searchCatalogue} from './catalogue-search.js';
import {bottlePricing,BOTTLE} from './product-pricing.js';
import {BOTTLE_SHIPPING} from './shipping.js';
import {ecommerceItem,trackEcommerce} from './ecommerce.js';

const byId=id=>document.getElementById(id);
const scent=byId('scent'),budget=byId('budget'),sort=byId('sort');
const status=byId('matches'),reset=document.querySelector('.filters .reset');
const shortcuts=[...document.querySelectorAll('[data-note]')];
const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const groups=[...document.querySelectorAll('.range')].map(section=>{
 const category=section.dataset.category;
 const list=section.querySelector('ul');
 const items=[...list.children].map(row=>{
  const name=row.querySelector('h3').textContent;
  const notes=row.querySelector('.oil small').textContent;
  const kind=row.dataset.kind;
  const rate=Number(row.dataset.rate);
  return {row,name,kind,category,sku:row.dataset.code,description:notes+(/chandan/i.test(name+" "+notes)?" sandal":""),price_per_kg:rate,total:bottlePricing(rate).total+BOTTLE_SHIPPING};
 });
 const more=section.querySelector('.more');
 return {section,list,items,more,link:document.querySelector('.use-links a[href="#'+section.id+'"]'),limit:4};
});

function render(restart=false){
 const query=scent.value.trim().replace(/\b(sandalwood|chandan)\b/gi,'sandal');
 const max=budget.value?Number(budget.value):Infinity;
 let count=0;
 for(const group of groups){
  const {section,list,items,more,link}=group;
  const matches=searchCatalogue(items,query).filter(p=>!p.inactive&&Math.round(p.total*100)<=max*100);
  if(sort.value==='price')matches.sort((a,b)=>a.total-b.total);
  if(sort.value==='name')matches.sort((a,b)=>a.name.localeCompare(b.name,'en-IN'));
  if(restart)group.limit=query?8:4;
  const order=new Map(matches.map((item,i)=>[item,i]));
  // Keep every server-rendered product link available, also without scripts.
  for (const item of items)item.row.hidden=!order.has(item)||order.get(item)>=group.limit;
  for(const item of matches)list.append(item.row);
  more.hidden=matches.length<=group.limit;
  more.textContent=more.hidden?"":"Show "+Math.min(matches.length-group.limit,12)+" more of "+matches.length;
  section.hidden=link.hidden=matches.length===0;
  count+=matches.length;
 }
 status.textContent=count? count+' '+(count===1?'match':'matches')+' · Prices for one 100 ml bottle':'No matching bottles. Try another scent or raise the price limit.';
 reset.hidden=!query&&!budget.value&&sort.value==='match';
 for(const button of shortcuts)button.setAttribute('aria-pressed',String(button.dataset.note.toLowerCase()===scent.value.toLowerCase()));
}
for(const group of groups){
 group.more.addEventListener('click',()=>{
  const previous=group.limit;
  group.limit+=12;render();
  group.list.querySelectorAll('li:not([hidden]) a')[previous]?.focus({preventScroll:true});
 });
}
for(const button of shortcuts)button.addEventListener('click',()=>{
 scent.value=button.getAttribute('aria-pressed')==='true'?'':button.dataset.note;
 render(true);
});
scent.addEventListener('input',()=>render(true));
for(const field of [budget,sort])field.addEventListener('change',()=>render(true));
reset.addEventListener('click',()=>{scent.value=budget.value='';sort.value='match';render(true);scent.focus()});
document.querySelector('.filters').hidden=false;
render(true);

const items=new Map(groups.flatMap(g=>g.items).map(item=>[item.sku,item]));
function selection(event){
 const item=items.get(event.target.closest('li[data-code]')?.dataset.code);
 if(!item)return;
 trackEcommerce('select_item',{item_list_id:'100ml',item_list_name:'100 ml bottles',items:[ecommerceItem(item,1,BOTTLE)]});
}
byId('bottle-ranges').addEventListener('click',event=>{if(event.target.closest('h3 a'))selection(event)});
byId('bottle-ranges').addEventListener('submit',selection);

// The build supplies crawlable prices. Refresh only stock and rates in a single request.
async function updatePrices(){
 const origin=import.meta.env.VITE_SUPABASE_URL,apikey=import.meta.env.VITE_SUPABASE_ANON_KEY;
 if(!origin||!apikey)return;
 const url=new URL('/rest/v1/products',origin);
 url.searchParams.set('select','sku,price_per_kg,active');
 url.searchParams.set('limit','1000');
 const response=await fetch(url,{headers:{apikey},signal:AbortSignal.timeout(7500)});
 if(!response.ok)return;
 const rates=await response.json();
 if(!Array.isArray(rates)||!rates.length)return;
 const current=new Map(rates.map(p=>[p.sku,p]));
 let changed=false;
 for(const item of items.values()){
  const live=current.get(item.sku);
  if(!live?.active||!(Number(live.price_per_kg)>0)){item.inactive=true;changed=true;continue}
  if(Number(live.price_per_kg)===item.price_per_kg)continue;
  item.price_per_kg=Number(live.price_per_kg);
  const cost=bottlePricing(item.price_per_kg).total;
  item.total=cost+BOTTLE_SHIPPING;
  item.row.querySelector('.cost strong').textContent=money.format(item.total)+' delivered';
  item.row.querySelector('.cost small').textContent=money.format(cost)+' incl. GST';
  changed=true;
 }
 if(changed)render();
}
updatePrices().catch(()=>{});
