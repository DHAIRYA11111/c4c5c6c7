import '../accessibility-tune.css';
import '../welcome-promo.css';
import './home-enhancements.js';
import {initHeaderSearch} from './header-search.js';

initHeaderSearch();

const welcomeTrigger=document.createElement('button');
welcomeTrigger.type='button';
welcomeTrigger.className='welcome-trigger';
welcomeTrigger.textContent='Your first order · 5% off';
welcomeTrigger.setAttribute('aria-haspopup','dialog');
document.body.append(welcomeTrigger);

document.querySelector('[data-open-policy]')?.addEventListener('click',()=>document.querySelector('#policy-dialog').showModal());
for(const close of document.querySelectorAll('.modal-close'))close.addEventListener('click',()=>close.closest('dialog').close());

const controlSelector='#account-btn,#cart-btn,#wishlist-btn,.welcome-trigger,[data-slide-prev],[data-slide-next],[data-slide-pause]';
let appRequest;
let appReady=false;
let pendingAction;
let statusTimer;

function storedCount(key,isItem){
 try{
  const items=JSON.parse(localStorage.getItem(key)||'[]');
  return Array.isArray(items)?items.filter(isItem).length:0;
 }catch{return 0;}
}

function updateSavedCounts(){
 const bag=storedCount('spa_cart',item=>item?.id&&item.quantity_unit!=='ml'&&Number(item.litres)>0&&Number.isFinite(Number(item.price_per_kg??item.price)));
 const wishlist=storedCount('spa_wishlist',item=>item&&typeof item==='object'&&item.id);
 document.querySelector('#cart-count').textContent=bag;
 document.querySelector('#wishlist-count').textContent=wishlist;
 document.querySelector('#wishlist-btn').setAttribute('aria-label',`Open wishlist (${wishlist} saved)`);
}

updateSavedCounts();
window.addEventListener('storage',event=>{
 if(!appReady&&['spa_cart','spa_wishlist',null].includes(event.key))updateSavedCounts();
});

function loadStorefront(){
 return appRequest ||= import('./app.js').then(()=>{appReady=true;}).catch(error=>{
  appRequest=undefined;
  throw error;
 });
}

const preloadStorefront=()=>{void loadStorefront().catch(()=>{});};

function whenStorefrontReady(action){
 const toast=document.querySelector('#toast');
 const loadingMessage='Loading store controls…';
 pendingAction=action;
 clearTimeout(statusTimer);
 toast.textContent=loadingMessage;
 toast.classList.add('show');
 loadStorefront().then(()=>{
  if(pendingAction!==action)return;
  if(toast.textContent===loadingMessage)toast.classList.remove('show');
  action();
 },()=>{
  if(pendingAction!==action)return;
  toast.textContent='The store controls could not load. Refresh this page to try again.';
  statusTimer=setTimeout(()=>toast.classList.remove('show'),5000);
 });
}

document.addEventListener('pointerdown',event=>{
 if(event.target.closest(controlSelector))preloadStorefront();
},{passive:true});
document.addEventListener('click',event=>{
 if(appReady)return;
 const control=event.target.closest(controlSelector);
 if(!control)return;
 event.preventDefault();
 whenStorefrontReady(()=>control.click());
});

const contactForm=document.querySelector('#contact-form');
contactForm?.addEventListener('focusin',preloadStorefront,{once:true});
contactForm?.addEventListener('submit',event=>{
 if(appReady)return;
 event.preventDefault();
 whenStorefrontReady(()=>contactForm.requestSubmit(event.submitter || undefined));
});

const prepareAccount=()=>{if(location.hash==='#account')preloadStorefront();};
window.addEventListener('hashchange',prepareAccount);
const params=new URLSearchParams(location.search);
if(params.get('reset')==='1'||params.get('auth')==='google'||location.hash.startsWith('#access_token='))preloadStorefront();
else prepareAccount();

if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  observer.disconnect();
  preloadStorefront();
 },{rootMargin:'240px 0px'});
 for(const section of document.querySelectorAll('#collections,#shop,#contact'))observer.observe(section);
}else preloadStorefront();
