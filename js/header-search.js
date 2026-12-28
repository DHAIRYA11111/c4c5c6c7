export function initHeaderSearch(){
 const input=document.querySelector('#header-search-input'),overlay=document.querySelector('#header-search-overlay'),results=document.querySelector('#header-search-dropdown'),toggle=document.querySelector('#header-search-toggle'),close=document.querySelector('#header-search-close');
 if(!input||!overlay||!results||!toggle)return;
 let returnFocus,renderResults,resultsRequest;
 input.placeholder='Scent, SKU or application';
 input.maxLength=100;
 const hint=overlay.querySelector('.search-hint');
 if(hint)hint.textContent='Try C-039, vanilla candle, FO023 or oud.';
 results.setAttribute('aria-live','polite');

 function prepareResults(){
  if(resultsRequest)return;
  resultsRequest=import('./header-search-results.js').then(({renderHeaderSearchResults,refreshSearchCatalogue})=>{
   renderResults=renderHeaderSearchResults;
   search();
   refreshSearchCatalogue().then(()=>{if(!overlay.hidden)search();}).catch(()=>{});
  }).catch(()=>{
   resultsRequest=undefined;
   if(!overlay.hidden&&input.value.trim())results.textContent='Search is temporarily unavailable.';
  });
 }

 function search(){
  const query=input.value.trim();
  if(!query){results.replaceChildren();return;}
  if(renderResults){renderResults(results,query);return;}
  results.textContent='Loading fragrances…';
  prepareResults();
 }

 function open(){returnFocus=document.activeElement;overlay.hidden=false;overlay.classList.add('open');input.focus();search();prepareResults();}
 function shut(){overlay.classList.remove('open');overlay.hidden=true;returnFocus?.focus();}
 toggle.addEventListener('click',()=>overlay.hidden?open():shut());close?.addEventListener('click',shut);overlay.addEventListener('click',e=>{if(e.target===overlay)shut();});input.addEventListener('input',search);
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){shut();e.preventDefault();}if(e.key==='Enter'&&e.target===input){const first=results.querySelector('a');if(first){e.preventDefault();first.click();}}if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const links=[...results.querySelectorAll('a')],i=links.indexOf(document.activeElement);
   const next=e.key==='ArrowDown'?links[i+1]:i===0?input:links[i-1];
   if(next){e.preventDefault();next.focus();}
  }if(e.key==='Tab'){const controls=[input,close,...results.querySelectorAll('a')].filter(Boolean),first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});
}
