import {ensureCheckoutProfile} from './supabase.js';
import {supabase} from './supabase.js';
import {promoTotals,normalisePromoCode} from './promo-totals.js';
import '../welcome-promo.css';
const money=n=>'₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const controllers = new Map();
let activeUser = null;
async function signedInUser(){ await ensureCheckoutProfile(); const {data,error}=await supabase.auth.getUser(); if(error||!data?.user)throw new Error('Your welcome code could not be prepared. Please try again.');activeUser=data.user.id;return data.user; }
async function claim(){await ensureCheckoutProfile(); if(!supabase)throw new Error('The welcome offer is temporarily unavailable. Please try again.');await signedInUser();const {data,error}=await supabase.rpc('claim_first_order_promo');if(error)throw error;if(!data?.eligible)throw new Error(data?.message||'The welcome offer is only available on your first order.');return data; }
async function check(code){if(!supabase)throw new Error('The welcome offer is temporarily unavailable.');await signedInUser();const {data,error}=await supabase.rpc('check_first_order_promo',{p_code:normalisePromoCode(code)});if(error)throw error;return data;}
export function refreshPromoTotals(form){controllers.get(form)?.render();}
export function checkoutPromoCode(form){const c=controllers.get(form);if(!c)return '';if(c.input.value.trim()&&!c.hidden.value)throw new Error('Apply your promo code or clear the promo field before continuing.');return c.hidden.value;}
export function initPromoCheckout(form,{subtotal,shipping=()=>0,sample=false}){
 if(!form||controllers.has(form))return;
 const block=document.createElement('section');block.className='checkout-promo wide';block.setAttribute('aria-label','First-order promo code');
 block.innerHTML='<div class="promo-field-heading"><strong>A welcome for your first order.</strong><span>5% off</span></div><label>Promo code<div class="promo-input-row"><input class="promo-code-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" placeholder="Enter your personal code"><button type="button" class="promo-apply">Apply</button></div></label><input type="hidden" name="promo_code"><div class="promo-field-actions"><button type="button" class="promo-claim">Get my first-order code</button><button type="button" class="promo-remove" hidden>Remove</button></div><p class="promo-feedback" role="status">One use on your first order. Applies to current product prices, including sample boxes.</p><p class="promo-discount-row" hidden><span>Welcome saving · 5%</span><strong></strong></p>';
 const anchor=form.querySelector('.checkout-summary,.checkout-totals,.sample-checkout-total')||form.querySelector('button[type="submit"]');
 form.insertBefore(block,anchor);
 const input=block.querySelector('.promo-code-input'),hidden=block.querySelector('[name="promo_code"]'),feedback=block.querySelector('.promo-feedback'),apply=block.querySelector('.promo-apply'),claimButton=block.querySelector('.promo-claim'),remove=block.querySelector('.promo-remove');
 function render(){const totals=promoTotals(subtotal(),!!hidden.value,shipping());const row=block.querySelector('.promo-discount-row');row.hidden=!hidden.value;row.querySelector('strong').textContent='−'+money(totals.discount);remove.hidden=!hidden.value;
  if(sample){const box=form.querySelector('.sample-checkout-total');box.querySelector('b').textContent=money(totals.total);box.querySelector('small').textContent=`Includes ${money(totals.gst)} GST and ${money(shipping())} shipping.${hidden.value?' Welcome discount applied.':''} Dispatch in 3–4 business days after confirmation.`;}
  else{const gst=form.querySelector('#checkout-gst'),total=form.querySelector('#checkout-total');if(gst)gst.textContent=money(totals.gst);if(total)total.textContent=money(totals.total);}
 }
 function reset(){hidden.value='';render();form.dispatchEvent(new CustomEvent('promochange'));}
 function accepted(data){hidden.value=data.code;input.value=data.code;feedback.textContent=data.reserved_order_id?'Your code is reserved for a saved order. Keep the same bag and delivery details to retry that payment.':'Applied: an extra 5% off your first order. Final eligibility and totals are checked securely at checkout.';render();form.dispatchEvent(new CustomEvent('promochange'));}
 async function run(action){apply.disabled=claimButton.disabled=true;feedback.textContent='Checking your offer…';try{accepted(await action());}catch(e){reset();feedback.textContent=e.message||'The code could not be applied.';}finally{apply.disabled=claimButton.disabled=false;}}
 apply.onclick=()=>run(()=>check(input.value));claimButton.onclick=()=>run(claim);remove.onclick=()=>{input.value='';reset();feedback.textContent='Promo removed.';};input.addEventListener('input',reset);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply.click();}});
 controllers.set(form,{input,hidden,render,reset});render();
}
if(supabase)supabase.auth.onAuthStateChange((_event,session)=>{if(activeUser!==session?.user?.id){activeUser=session?.user?.id||null;for(const c of controllers.values()){c.input.value='';c.reset();}}});

export function initWelcomeOffer(trigger){
 if(document.querySelector('#welcome-offer'))return;
 const dialog=document.createElement('dialog');dialog.id='welcome-offer';dialog.className='welcome-offer';dialog.setAttribute('aria-labelledby','welcome-offer-title');
 dialog.innerHTML='<button class="welcome-close" type="button" aria-label="Close welcome offer">×</button><div class="welcome-photo"><img src="/assets/perfume-atelier-square.webp" alt="Fragrance oils at the perfume atelier" width="1254" height="1254" loading="lazy"><span>SHIV PREM AGENCIES</span></div><div class="welcome-copy"><p class="welcome-eyebrow">YOUR FIRST CREATION STARTS HERE</p><h2 id="welcome-offer-title">A warm<br><em>welcome.</em></h2><div class="welcome-percent">5% <span>off your<br>first order</span></div><p>Something for your first blend. Get your own welcome code and use it at checkout.</p><button type="button" class="welcome-claim">Get my personal code <span aria-hidden="true">→</span></button><div class="welcome-code-box" hidden><output></output><button type="button" class="welcome-copy-code">Copy code</button></div><p class="welcome-status" role="status"></p><small>First order only. One use. Extra 5% off current product prices before GST; shipping excluded. Your code is reserved to one order when checkout starts and can be used to retry that order.</small></div>';
 document.body.append(dialog);
 if(!trigger){
  trigger=document.createElement('button');trigger.type='button';trigger.className='welcome-trigger';trigger.textContent='Your first order · 5% off';trigger.setAttribute('aria-haspopup','dialog');document.body.append(trigger);
 }
 const close=()=>dialog.close();dialog.querySelector('.welcome-close').onclick=close;dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
 const open=()=>{if(!document.querySelector('dialog[open],.drawer.open,#product-page.open'))dialog.showModal();};trigger.onclick=open;
 dialog.querySelector('.welcome-claim').onclick=async()=>{
  const button=dialog.querySelector('.welcome-claim'),status=dialog.querySelector('.welcome-status');button.disabled=true;status.textContent='Preparing your code…';
  try{const data=await claim();const box=dialog.querySelector('.welcome-code-box');box.hidden=false;box.querySelector('output').textContent=data.code;status.textContent=data.reserved_order_id?'Your code is reserved for your saved order. Retry using the same bag and delivery details.':'Your code is ready. Apply it in the delivery form at checkout.';button.textContent='Code ready';}
  catch(e){status.textContent=e.message||'Please try again.';if(/sign in/i.test(e.message||'')){dialog.close();if(document.querySelector('#account-btn'))document.querySelector('#account-btn').click();else location.href='/#account';}button.disabled=false;}
 };
 dialog.querySelector('.welcome-copy-code').onclick=async()=>{const code=dialog.querySelector('output').textContent;try{await navigator.clipboard.writeText(code);dialog.querySelector('.welcome-status').textContent='Copied. Paste this code at checkout.';}catch{dialog.querySelector('.welcome-status').textContent='Your code: '+code;}};
}
