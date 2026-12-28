import {journeyChoice, recordCommerce, setJourneyChoice, storefrontAnalytics} from './store-activity.js';
import analyticsConfig from '../content/analytics-config.json';
import {ecommerceItem, cartItems, purchasePayload} from './ecommerce-model.js';
export {ecommerceItem, cartItems};
const measurementId=import.meta.env.VITE_GA4_MEASUREMENT_ID || analyticsConfig.measurementId || '';
const enabled=/^G-[A-Z0-9]+$/.test(measurementId) && storefrontAnalytics;
let consent='denied', loaded=false;
try {consent=localStorage.getItem('spa_analytics_consent') || 'unset';} catch {}
function initTag(){
 if (!enabled || consent!=='granted' || loaded) return;
 loaded=true;
 window.dataLayer ||= [];
 window.gtag ||= function(){window.dataLayer.push(arguments);};
 window.gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
 window.gtag('js',new Date());
 let referrer='';try{const previous=new URL(document.referrer);referrer=previous.origin+previous.pathname;}catch{}
 const canonical=document.querySelector('link[rel=canonical]')?.href || location.origin+location.pathname;
 window.gtag('config',measurementId,{send_page_view:true,page_location:canonical,page_referrer:referrer,allow_google_signals:false,allow_ad_personalization_signals:false});
 const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+measurementId;document.head.append(script);
}
export function trackEcommerce(name,payload={}){
 recordCommerce(name,payload);
 if(!enabled || consent!=='granted')return false;
 initTag();window.gtag('event',name,payload);return true;
}
export function trackCart(name,cart){
 const items=cartItems(cart);
 return trackEcommerce(name,{currency:'INR',value:Math.round(items.reduce((sum,p)=>sum+p.price,0)*100)/100,items});
}
export function trackPurchase(order,items){
 const payload=purchasePayload(order,items);
 if(!payload || !enabled || consent!=='granted')return;
 const key='spa_analytics_purchase_'+order.id;
 try {if(localStorage.getItem(key))return;} catch {}
 if(trackEcommerce('purchase',payload))try{localStorage.setItem(key,'sent');}catch{}
}
function choose(value,banner){
 consent=value;
 try{localStorage.setItem('spa_analytics_consent',value);}catch{}
 setJourneyChoice(value);
 if(value==='granted'){
  if(loaded)window.gtag('consent','update',{analytics_storage:'granted'});
  else initTag();
 }
 else if(loaded)window.gtag('consent','update',{analytics_storage:'denied'});
 banner.remove();
}
function showPreferences(){
 if(document.querySelector('[data-analytics-consent]'))return;
 const banner=document.createElement('section');banner.dataset.analyticsConsent='';banner.setAttribute('aria-label','Optional analytics');
 banner.style.cssText='position:fixed;bottom:max(8px,env(safe-area-inset-bottom));left:8px;right:8px;z-index:10000;max-width:540px;max-height:45dvh;overflow:auto;box-sizing:border-box;padding:12px;background:#fff;color:#163e2c;border:1px solid #b7c6bc;border-radius:10px;box-shadow:0 4px 24px #0002;font:15px/1.5 Arial,sans-serif';
 banner.innerHTML='<p style="margin:0 0 8px;color:inherit;font:inherit">Allow our team and Google Analytics to measure visits, clicks, time on pages, bag contents and purchases? <a style="text-decoration:underline" href="/privacy.html">Privacy</a></p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-decline style="flex:1;min-height:44px;border:1px solid #24563e;border-radius:5px;background:white;color:inherit;font:inherit">Decline</button><button type="button" data-allow style="flex:1;min-height:44px;border:1px solid #24563e;border-radius:5px;background:white;color:inherit;font:inherit">Allow analytics</button></div>';
 banner.querySelector('[data-decline]').onclick=()=>choose('denied',banner);
 banner.querySelector('[data-allow]').onclick=()=>choose('granted',banner);
 document.body.append(banner);
}
if(storefrontAnalytics){
 window.addEventListener('storage',event=>{
  if(event.key!=='spa_analytics_consent') return;
  consent=event.newValue || 'unset';
  if(loaded) window.gtag('consent','update',{analytics_storage:consent==='granted'?'granted':'denied'});
  else if(consent==='granted') initTag();
 });
 initTag();
 const initPreferences=()=>{
  if(consent==='unset' || (consent==='granted' && !journeyChoice()))showPreferences();
  const footer=document.querySelector('footer');
  if(footer){const button=document.createElement('button');button.type='button';button.textContent='Analytics preferences';button.style.cssText='font:inherit;color:inherit;background:none;border:0;text-decoration:underline;cursor:pointer;min-height:44px';button.onclick=showPreferences;footer.append(button);}
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initPreferences,{once:true});else initPreferences();
}
