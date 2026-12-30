import {collectionCards} from './collection-cards.js';
import {BOTTLE, bottlePricing, packLabel, christmasPrice, refreshBagPrices} from './product-pricing.js';
import {BOTTLE_SHIPPING,cartShipping,CHECKOUT_PRICING_VERSION} from './shipping.js';
import {promoTotals} from './promo-totals.js';
import {applyResponsiveImages} from './optimized-images.js';
import {recordBag} from './store-activity.js';
import {trackCart, trackPurchase, cartItems} from './ecommerce.js';
import { productDetailUrl } from './product-links.js';
import {ensureCheckoutProfile} from './supabase.js';
import {loadPublicCatalogue} from './public-catalogue.js';
import {initPromoCheckout,refreshPromoTotals,checkoutPromoCode,initWelcomeOffer} from './welcome-promo.js';
import { PERFUME_PRODUCTS } from './catalogue-perfume.js';
import './ui-icons.js';
import { googleSignInButton, bindGoogleSignIn } from './google-auth.js';
import { siteSettingsReady } from './site-content.js';
import { DEFAULT_PRODUCTS } from './catalogue.js';
import { AGARBATTI_PRODUCTS } from './catalogue-agarbatti.js';
import { supabase, getCurrentProfile, friendlyError } from './supabase.js';
import { wishlistHeart, initWishlist, toggleWishlist, isWishlisted, renderWishlist } from './wishlist.js';
import { openRazorpayCheckout } from './razorpay.js';
import { recoverProductOrder } from './order-recovery.js';
import { isBottle, isValidCartItem, cartLinePrice, cartUnitPrice, cartQuantityLabel, cartPayload } from './cart-quantity.js';
import { productImageMarkup, bindProductImageFallbacks } from './product-art.js';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const money = n => '₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const price = p => Number(p.price_per_kg ?? p.price);
const LOCAL_PRODUCTS = [...DEFAULT_PRODUCTS, ...AGARBATTI_PRODUCTS, ...PERFUME_PRODUCTS];
let products = [...LOCAL_PRODUCTS], settings={}, profile=null, authMode='login', cart=[], lastFocus, toastTimer, galleryTimer, galleryPaused=false, accountData={addresses:[],orders:[]}, pendingOrder=null, pendingSignature='';
let retiredPacksRemoved=false;
try { const data=JSON.parse(localStorage.getItem('spa_cart')||'[]'); if(Array.isArray(data)) cart=data.filter(isValidCartItem); if(Array.isArray(data)&&cart.length!==data.length) { retiredPacksRemoved=data.some(p=>p?.quantity_unit==='ml'); localStorage.setItem('spa_cart',JSON.stringify(cart)); } } catch {}

function showToast(message) { const t=$('#toast'); if(!t)return; clearTimeout(toastTimer); t.textContent=message; t.classList.add('show'); toastTimer=setTimeout(()=>t.classList.remove('show'),5000); }
function openDrawer(id) { closeDrawers(false); lastFocus=document.activeElement; const d=$('#'+id); if(!d)return; d.inert=false; d.setAttribute('aria-hidden','false'); d.classList.add('open'); $('#overlay')?.classList.add('show'); d.querySelector('button,input,a')?.focus(); }
function closeDrawers(restore=true) { document.querySelectorAll('.drawer').forEach(d=>{d.classList.remove('open');d.inert=true;d.setAttribute('aria-hidden','true');}); $('#overlay')?.classList.remove('show'); if(restore)lastFocus?.focus(); }
function saveCart() { recordBag(cart); try{localStorage.setItem('spa_cart',JSON.stringify(cart));}catch{showToast('Keep this page open: your browser could not save your bag.');} pendingOrder=null;renderCart();syncCart(); }
async function syncCart() { if(!profile||!supabase)return; try { await supabase.from('carts').upsert({user_id:profile.id,items:cart}); } catch {} }
function renderCollections() {
 const template=document.createElement('template');
 template.innerHTML=collectionCards(settings);
 applyResponsiveImages(template.content);
 for(const img of template.content.querySelectorAll('img[srcset]'))img.sizes='(max-width:768px) 44vw, (max-width:1600px) 16vw, 256px';
 $('#collection-grid').replaceChildren(template.content);
}
const soapCatalogue = $('#soap-detergent-products');
if (soapCatalogue) {
 const showSoapCatalogue = () => { soapCatalogue.open = true; };
 if (location.hash === '#' + soapCatalogue.id) showSoapCatalogue();
 window.addEventListener('hashchange', () => {
  if (location.hash === '#' + soapCatalogue.id) showSoapCatalogue();
 });
 $('#collection-grid').addEventListener('click', event => {
  if (event.target.closest('a[href="#soap-detergent-products"]')) showSoapCatalogue();
 });
}
function renderFeaturedProducts() {
 const grid=$('#featured-products-grid'); if(!grid)return;
 const chosen=settings.featured?.ids||[];
 grid.innerHTML=[['candle','Candle fragrances','candle-fragrances.html'],['agarbatti','Agarbatti & dhoop','agarbatti-fragrances.html'],['fragrance-oil','Fragrance oils for perfume making','fragrance-oils.html']].map(([category,title,url])=>{
   const categoryProducts=products.filter(p=>p.category===category);
   const selected=chosen.map(id=>categoryProducts.find(p=>String(p.id)===String(id))).filter(Boolean);
   const rest=categoryProducts.filter(p=>!selected.some(s=>s.id===p.id)).sort((a,b)=>Number(Boolean(b.image_url))-Number(Boolean(a.image_url)));
   const picks=[...selected,...rest].slice(0,3);
   return '<section class="featured-group" aria-label="'+title+'"><div class="featured-group-head"><h3>'+title+' <small>YOUR NEXT CREATION STARTS HERE</small></h3><a class="underlined-link" href="'+url+'">See all fragrances <svg class="ui-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M5 19 19 5M5 5h14v14"/></svg></a></div><div class="featured-grid">'+picks.map(p=>{
    const path=productDetailUrl(p, url);
    const href=esc(path+(path.includes('?')?'&':'?')+'pack='+BOTTLE);
    const saved=isWishlisted(p.id), tag=p.collection||p.tag;
    const original=christmasPrice(p)?'<del class="sale-original">'+money(bottlePricing(p.original_price_per_kg).total)+'</del> ':'';
    return '<article class="featured-card"><div class="featured-img-wrap"><span class="featured-badge">'+(tag==='signature'?'Signature blend':category==='fragrance-oil'?'Perfume concentrate':category==='candle'?'Candle fragrance':'Incense fragrance')+'</span><button class="wishlist-toggle '+(saved?'saved':'')+'" data-wishlist-id="'+esc(p.id)+'" aria-label="Save '+esc(p.name)+' to wishlist" aria-pressed="'+saved+'">'+wishlistHeart+'</button><a href="'+href+'">'+productImageMarkup(p)+'</a></div><div class="featured-info"><div><a href="'+href+'"><h4>'+esc(p.name)+'</h4></a><p class="featured-category">'+(category==='fragrance-oil'?'THE PERFUME ATELIER':category==='candle'?'THE CANDLE LIBRARY':'AGARBATTI & DHOOP')+'</p></div><div class="featured-price">'+original+money(bottlePricing(price(p)).total)+' <small>/ '+packLabel(BOTTLE)+' incl. GST</small><a class="view-fragrance" href="'+href+'">Explore fragrance ↗︎</a><form action="'+url+'" method="get" class="featured-buy-form"><input type="hidden" name="p" value="'+esc(p.sku||p.id)+'"><input type="hidden" name="buy" value="1"><input type="hidden" name="pack" value="'+BOTTLE+'"><button class="buy-now" type="submit" aria-label="Buy 100 ml of '+esc(p.name)+'">Buy 100 ml</button></form></div></div></article>';
   }).join('')+'</div></section>';
 }).join('');
 applyResponsiveImages(grid);
 grid.querySelectorAll('[data-wishlist-id]').forEach(b=>b.onclick=()=>toggleWishlist(products.find(p=>String(p.id)===b.dataset.wishlistId)));
 renderWishlist();
 bindProductImageFallbacks(grid);
}
async function loadCatalog() {
 if(!supabase)return;
 try {
 const {data,error}=await loadPublicCatalogue();
 if(error||!data?.length)return;
 if(refreshBagPrices(cart,data)) saveCart();
 const bySku=new Map(LOCAL_PRODUCTS.map(p=>[p.sku,p]));
 products=data.map(p=>({...p,image_url:p.image_url||bySku.get(p.sku)?.image_url||null}));
 // Keep each published catalogue discoverable while a new category is being imported.
 for(const cat of ['candle','agarbatti'])if(!products.some(p=>p.category===cat))products.push(...LOCAL_PRODUCTS.filter(p=>p.category===cat));
 renderFeaturedProducts();
 } catch { /* The supplied catalogue remains available when the live service cannot be reached. */ }
}
function renderCart() {
 const shipping=cartShipping(cart), {subtotal,gst,total}=promoTotals(cart.reduce((sum,item)=>sum+cartLinePrice(item),0),false,shipping);
 for(const id of ['cart-count','drawer-count']){const el=$('#'+id);if(el)el.textContent=cart.length;}
 for(const [id,value]of Object.entries({'cart-subtotal':subtotal,'checkout-subtotal':subtotal,'cart-gst':gst,'checkout-gst':gst,'cart-shipping':shipping,'checkout-shipping':shipping,'cart-total':total,'checkout-total':total}))if($('#'+id))$('#'+id).textContent=money(value);
 refreshPromoTotals($('#checkout-form'));
 $('#cart-items').innerHTML=cart.length?cart.map((p,i)=>{
  const bottle=isBottle(p);
  const unit=bottle?packLabel(BOTTLE):'kg';
  const step=bottle?1:0.5;
  const title=esc(p.name)+' ('+unit+')';
  const delivery=bottle?' · '+money(BOTTLE_SHIPPING)+' shipping per bottle':'';
  return `<article class="cart-line"><div><h4>${esc(p.name)}</h4><p>${money(cartUnitPrice(p))}/${unit}${delivery}</p>
   <div class="cart-stepper"><button type="button" data-cart-step="${i}" data-step="${-step}" aria-label="Reduce ${title} quantity" ${Number(p.litres)<=(bottle?1:0.1)?'disabled':''}>−</button>
   <span>${cartQuantityLabel(p)}</span><button type="button" data-cart-step="${i}" data-step="${step}" aria-label="Increase ${title} quantity" ${Number(p.litres)>=(bottle?1000:10000)?'disabled':''}>+</button></div>
   <button class="remove" type="button" data-remove="${i}" aria-label="Remove ${title}">Remove</button></div><strong>${money(cartLinePrice(p))}</strong></article>`;
 }).join(''):'<div class="wishlist-empty"><span>↗︎</span><h3>Make room for a new favourite.</h3><p>Your bag is waiting for its first fragrance.</p><a href="candle-fragrances.html" class="button primary">Explore candle fragrances ↗︎</a></div>';
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart.splice(Number(b.dataset.remove),1);saveCart();});
 document.querySelectorAll('[data-cart-step]').forEach(b=>b.onclick=()=>{
  const index=Number(b.dataset.cartStep), item=cart[index], step=Number(b.dataset.step);
  const next=Math.round((Number(item.litres)+step)*100)/100;
  item.litres=isBottle(item)?Math.min(1000,Math.max(1,next)):Math.min(10000,Math.max(.1,next));
  saveCart();
  const buttons=[...document.querySelectorAll(`[data-cart-step="${index}"]:enabled`)];
  (buttons.find(button=>Number(button.dataset.step)===step)||buttons[0])?.focus();
 });
 $('#checkout-btn').disabled=!cart.length;
}
async function fetchAccountData(){
 if(!profile||!supabase)return {addresses:[],orders:[]};
 const [a,o]=await Promise.all([supabase.from('addresses').select('*').eq('user_id',profile.id).order('created_at',{ascending:false}),supabase.from('orders').select('id,order_number,total_amount,status,created_at').eq('user_id',profile.id).order('created_at',{ascending:false})]);
 return {addresses:a.data||[],orders:o.data||[]};
}
async function renderAccount(){
 if(!profile)return renderAuth();
 accountData=await fetchAccountData();
 const {addresses,orders}=accountData;
 $('#account-title').textContent='Hello, '+(profile?.full_name||'there').split(' ')[0];
 $('#account-body').innerHTML='<p class="drawer-intro">'+esc(profile?.email)+'</p><div class="account-summary"><p><b>'+addresses.length+'</b><br>saved addresses</p><p><b>'+orders.length+'</b><br>orders placed</p></div>'+(profile.role==='admin'?'<a class="button primary full" href="/admin.html">Open admin dashboard ↗︎</a>':'')+'<section class="account-orders"><h3>Your recent orders</h3>'+(orders.length?orders.slice(0,6).map(o=>'<div class="account-order"><span><b>'+esc(o.order_number)+'</b><small>'+new Date(o.created_at).toLocaleDateString('en-IN')+'</small></span><span>'+money(o.total_amount)+'<small>'+esc(o.status.replaceAll('_',' '))+'</small></span></div>').join(''):'<p class="empty">Your orders will appear here after checkout.</p>')+'</section><section class="account-addresses"><h3>Saved addresses</h3>'+(addresses.length?addresses.map(a=>'<article class="address-card"><b>'+esc(a.recipient_name)+'</b><p>'+esc(a.address_line_1)+', '+esc(a.city)+' '+esc(a.pin_code)+'</p><p>'+esc(a.phone)+'</p></article>').join(''):'<p class="empty">Save a delivery address at checkout for next time.</p>')+'</section><button id="logout" class="logout-button">Log out</button>';
 $('#logout').onclick=async()=>{await supabase.auth.signOut();profile=null;accountData={addresses:[],orders:[]};renderAuth();showToast('You are now logged out.');};
}
function renderAuth(){
 const create=authMode==='create',recover=authMode==='recover';
 $('#account-title').textContent=recover?'Reset your password':create?'A place for your creations.':'Welcome back.';
 $('#account-body').innerHTML='<p class="drawer-intro">'+(recover?'Enter your email and we’ll send a password reset link.':'Save your delivery details. Keep track of your orders. Find your next favourite.')+'</p><form id="auth-form">'+(create?'<label>Full name<input name="full_name" autocomplete="name" required placeholder="Your name"></label>':'')+'<label>Email address<input name="email" type="email" autocomplete="email" required placeholder="you@yourbrand.com"></label>'+(!recover?'<label>Password<input name="password" type="password" autocomplete="'+(create?'new-password':'current-password')+'" required minlength="6" placeholder="At least 6 characters"></label>':'')+'<button class="button primary full" type="submit">'+(recover?'Send reset link':create?'Create account ↗︎':'Sign in ↗︎')+'</button></form><p class="auth-feedback" id="auth-feedback" role="status"></p><p class="auth-switch">'+(create?'Already have an account?':'New to Shiv Prem?')+' <button id="auth-mode">'+(create?'Sign in':'Create an account')+'</button></p>'+(!create?'<p class="auth-switch"><button id="forgot-password">'+(recover?'Back to sign in':'Forgot your password?')+'</button></p>':'');
 if(!recover){$('#auth-form').insertAdjacentHTML('beforebegin',googleSignInButton);bindGoogleSignIn($('#account-body'),$('#auth-feedback'));}
 $('#auth-mode').onclick=()=>{authMode=create?'login':'create';renderAuth();};
 $('#forgot-password')?.addEventListener('click',()=>{authMode=recover?'login':'recover';renderAuth();});
 $('#auth-form').onsubmit=async event=>{
 event.preventDefault();const feedback=$('#auth-feedback'),button=event.target.querySelector('button');feedback.textContent='';
 if(!supabase){feedback.textContent='Account service is unavailable. Please contact our team for help.';return;}
 button.disabled=true;const data=Object.fromEntries(new FormData(event.target));
 try{
 const result=recover?await supabase.auth.resetPasswordForEmail(data.email,{redirectTo:location.origin+'/?reset=1'}):create?await supabase.auth.signUp({email:data.email,password:data.password,options:{data:{full_name:data.full_name},emailRedirectTo:location.origin}}):await supabase.auth.signInWithPassword({email:data.email,password:data.password});
 if(result.error)throw result.error;
 if(recover){feedback.style.color='var(--green)';feedback.textContent='If an account exists for this address, a reset email is on its way.';return;}
 if(create&&!result.data.session){feedback.style.color='var(--green)';feedback.textContent='Check your email to confirm your account, then sign in.';return;}
 profile=await getCurrentProfile();await renderAccount();showToast('You are signed in.');
 }catch(error){feedback.textContent=friendlyError(error);}finally{if(button.isConnected)button.disabled=false;}
 };
}
function renderPasswordUpdate(){
 $('#account-title').textContent='A fresh start.';
 $('#account-body').innerHTML='<p class="drawer-intro">Choose a new password for your Shiv Prem account.</p><form id="password-update-form"><label>New password<input name="password" type="password" autocomplete="new-password" required minlength="8" placeholder="At least 8 characters"></label><label>Confirm new password<input name="confirm" type="password" autocomplete="new-password" required minlength="8" placeholder="Enter the same password"></label><button class="button primary full" type="submit">Save new password ↗︎</button><p class="auth-feedback" id="password-feedback" role="status"></p></form>';
 $('#password-update-form').onsubmit=async event=>{
  event.preventDefault();const data=Object.fromEntries(new FormData(event.target)),feedback=$('#password-feedback'),button=event.target.querySelector('button');
  if(data.password!==data.confirm){feedback.textContent='The passwords do not match. Please try again.';return;}
  button.disabled=true;
  try{const {error}=await supabase.auth.updateUser({password:data.password});if(error)throw error;history.replaceState(null,'',location.pathname+'#account');await renderAccount();showToast('Your new password is saved.');}catch(error){feedback.textContent=friendlyError(error);button.disabled=false;}
 };
}
async function startCheckout(){
 if(!cart.length)return;
 closeDrawers();const form=$('#checkout-form');
 form.elements.name.value ||= profile?.full_name||'';form.elements.email.value ||= profile?.email||'';form.elements.phone.value ||= profile?.phone||'';
 $('#saved-address-field')?.remove();
 accountData=await fetchAccountData();
 if(accountData.addresses.length){
 const label=document.createElement('label');label.className='wide';label.id='saved-address-field';label.innerHTML='Use a saved address<select id="saved-address-select"><option value="">Enter a new address</option>'+accountData.addresses.map((a,i)=>'<option value="'+i+'">'+esc(a.address_line_1+', '+a.city)+'</option>').join('')+'</select>';form.prepend(label);
 $('#saved-address-select').onchange=e=>{const a=accountData.addresses[Number(e.target.value)];if(e.target.value===''||!a)return;for(const[n,v]of Object.entries({name:a.recipient_name,phone:a.phone,address:a.address_line_1,city:a.city,pin:a.pin_code,notes:a.notes||''}))form.elements[n].value=v;};
 }
 $('#checkout-dialog').showModal();trackCart('begin_checkout',cart);
}
async function saveAddress(form){
 if(!profile||!form.save_address)return;
 const exists=accountData.addresses.some(a=>a.address_line_1===form.address.trim()&&a.pin_code===form.pin);
 if(exists)return;
 const {error}=await supabase.from('addresses').insert({user_id:profile.id,recipient_name:form.name,phone:form.phone,address_line_1:form.address.trim(),city:form.city,pin_code:form.pin,notes:form.notes||null});
 if(error)showToast('Your order was saved, but this address could not be added to your account.');
}
async function submitCheckout(event){
 event.preventDefault();if(!cart.length)return;if(!supabase)return showToast('Online ordering is temporarily unavailable.');
 const form=Object.fromEntries(new FormData(event.target)),button=$('#checkout-submit-btn'),status=$('#checkout-status'),original=button.innerHTML;
 button.disabled=true;button.textContent='Preparing your order…';status.textContent='';status.className='form-status wide';
 const reset=()=>{button.disabled=false;button.innerHTML=original;};
 try{
 profile=await ensureCheckoutProfile();
 const {data:live,error:liveError}=await supabase.from('products').select('*').eq('active',true);if(liveError)throw liveError;
 const byId=new Map((live||[]).map(p=>[String(p.id),p])),bySku=new Map((live||[]).map(p=>[p.sku,p]));
 const missing=cart.filter(p=>!byId.has(String(p.id))&&!bySku.has(p.sku));if(missing.length)throw new Error('Please contact our team to order '+missing.map(p=>p.name).join(', ')+'. These items are not yet available for online checkout.');
 const refreshed=cart.map(p=>({...p,...(byId.get(String(p.id))||bySku.get(p.sku)),litres:p.litres,quantity_unit:p.quantity_unit}));
 if(refreshed.some((p,i)=>Math.round(cartUnitPrice(p)*100)!==Math.round(cartUnitPrice(cart[i])*100))){cart=refreshed;saveCart();status.className='form-status wide';status.textContent='A product price has changed. Please review your updated total, then continue.';reset();return;}
 const items=cart.map(p=>({...cartPayload(p),id:(byId.get(String(p.id))||bySku.get(p.sku)).id}));
 const signature=JSON.stringify({user:profile.id,items,form});
 if(!pendingOrder||signature!==pendingSignature){
 const orderData={pricing_version:CHECKOUT_PRICING_VERSION,promo_code:checkoutPromoCode(event.target),name:form.name,email:form.email,phone:form.phone,address:{address:form.address,city:form.city,pin:form.pin,notes:form.notes}};
 const pricedItems=items.map(item=>({...item,price_per_kg:byId.get(String(item.id)).price_per_kg}));
 pendingOrder=await recoverProductOrder(supabase,profile.id,pricedItems,orderData);
 if(!pendingOrder){const {data,error}=await supabase.rpc(items.some(isBottle)?'create_bottle_order':'create_order',{order_data:orderData,item_data:items});if(error)throw error;pendingOrder=data;await saveAddress(form);}
 pendingSignature=signature;
 }
 const order=pendingOrder;
 const expected=promoTotals(cart.reduce((sum,item)=>sum+cartLinePrice(item),0),!!checkoutPromoCode(event.target),cartShipping(cart));
 if(!order?.id||Number(order.total_amount)!==expected.total){pendingOrder=null;throw new Error('Your order total changed. Review your bag and try again.');}
 button.textContent='Opening secure payment…';
 await openRazorpayCheckout({amountInRupees:order.total_amount,receipt:order.order_number,name:form.name,email:form.email,phone:form.phone,notes:{order_number:order.order_number,order_id:order.id},onSuccess:async()=>{trackPurchase(order,cartItems(cart));cart=[];saveCart();$('#checkout-dialog').close();event.target.reset();reset();await renderAccount();showToast('Payment verified. Order '+order.order_number+' is confirmed.');},onError:error=>{status.className='form-status error wide';status.textContent='Order '+order.order_number+' is saved. '+friendlyError(error);reset();},onDismiss:()=>{status.textContent='Order '+order.order_number+' is saved, awaiting payment. Continue when you’re ready.';reset();}});
 }catch(error){status.className='form-status error wide';status.textContent=friendlyError(error);reset();}
}
async function submitEnquiry(event){
 event.preventDefault();const form=event.target,button=form.querySelector('button'),status=$('#contact-status');button.disabled=true;status.textContent='';
 try{if(!supabase)throw new Error('Online enquiries are temporarily unavailable. Please call or message us on WhatsApp.');
 const data=Object.fromEntries(new FormData(form));const {error}=await supabase.from('enquiries').insert({...data,user_id:profile?.id||null});if(error)throw error;trackEcommerce('generate_lead',{lead_source:'wholesale_enquiry'});form.reset();status.className='form-status success wide';status.textContent='Thank you. Your enquiry has reached our team.';showToast('Your enquiry has been received.');
 }catch(error){status.className='form-status error wide';status.textContent=friendlyError(error);}finally{button.disabled=false;}
}
function initGallery(){
 clearInterval(galleryTimer);const stage=$('#campaign-gallery'),slides=[...stage.querySelectorAll('.gallery-slide')];if(!slides.length)return;let active=0;
 const show=i=>{active=(i+slides.length)%slides.length;slides.forEach((slide,n)=>{slide.classList.toggle('active',n===active);slide.setAttribute('aria-hidden',String(n!==active));});$('#gallery-counter').textContent=String(active+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');};
 const start=()=>{clearInterval(galleryTimer);if(!galleryPaused&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&slides.length>1)galleryTimer=setInterval(()=>show(active+1),6000);};
 $('[data-slide-prev]').onclick=()=>{show(active-1);start();};$('[data-slide-next]').onclick=()=>{show(active+1);start();};
 const pause=$('[data-slide-pause]');pause.onclick=()=>{galleryPaused=!galleryPaused;pause.textContent=galleryPaused?'Play':'Pause';pause.setAttribute('aria-label',galleryPaused?'Play slideshow':'Pause slideshow');start();};
 stage.onmouseenter=()=>clearInterval(galleryTimer);stage.onmouseleave=start;document.addEventListener('visibilitychange',()=>document.hidden?clearInterval(galleryTimer):start());
 show(0);start();
}
function bindEvents(){
 initPromoCheckout($('#checkout-form'),{subtotal:()=>cart.reduce((sum,item)=>sum+cartLinePrice(item),0),shipping:()=>cartShipping(cart)});
 initWelcomeOffer($('.welcome-trigger'));
 $('#cart-btn').onclick=()=>openDrawer('cart-drawer');$('#account-btn').onclick=()=>{openDrawer('account-drawer');renderAccount();};
 $('#overlay').addEventListener('click',()=>closeDrawers());document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDrawers());
 $('#checkout-btn').onclick=startCheckout;$('#checkout-form').onsubmit=submitCheckout;$('#contact-form').onsubmit=submitEnquiry;

 document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeDrawers();
 if(e.key==='Tab'){const d=$('.drawer.open');if(!d)return;const controls=[...d.querySelectorAll('button,a[href],input,select,textarea')].filter(x=>!x.disabled);if(!controls.length)return;const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault();}else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault();}}
 });
 const hash=()=>{if(location.hash==='#account'){openDrawer('account-drawer');renderAccount();}};window.addEventListener('hashchange',hash);hash();
 window.addEventListener('storage',event=>{if(event.key==='spa_cart'){try{const data=JSON.parse(event.newValue||'[]');cart=Array.isArray(data)?data.filter(isValidCartItem):[];renderCart();}catch{}}});
 initWishlist();
}
async function init(){
 renderCollections();renderFeaturedProducts();renderCart();renderAuth();initGallery();bindEvents();
 siteSettingsReady.then(s=>{settings=s;renderCollections();renderFeaturedProducts();initGallery();});
 loadCatalog();
 if(supabase){
   const resetRequested=new URLSearchParams(location.search).get('reset')==='1';
   try{profile=await getCurrentProfile();if(profile)await renderAccount();if(new URLSearchParams(location.search).get('auth')==='google')openDrawer('account-drawer');if(resetRequested){openDrawer('account-drawer');if(profile)renderPasswordUpdate();else{authMode='recover';renderAuth();}}}catch{}
   supabase.auth.onAuthStateChange((event,session)=>{setTimeout(async()=>{try{profile=session?await getCurrentProfile():null;if(event==='PASSWORD_RECOVERY'){openDrawer('account-drawer');renderPasswordUpdate();}else if(!$('#password-update-form'))await renderAccount();}catch{profile=null;renderAuth();}},0);});
 }
}
init();
if(retiredPacksRemoved) showToast('Individual 10 ml bottles are no longer available and were removed from your bag. You can still choose the seven-fragrance sample box.');
