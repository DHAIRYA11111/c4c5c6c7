import '../admin-activity.css';
import {productDisplayName} from './product-identity.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = n => Number(n).toLocaleString('en-IN');
const percent = (a,b) => b ? Math.round(100*a/b)+'%' : '—';
const date = (v,options) => new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',...options}).format(new Date(v));
const time = v=>date(v,{hour:'2-digit',minute:'2-digit',hour12:true});
const day = v=>date(v,{day:'numeric',month:'short'});
const names={open_bag:'Open bag',checkout_button:'Continue to checkout',buy_now:'Buy now',add_item:'Add to bag',remove_item:'Remove from bag',
  change_quantity:'Adjust quantity',choose_pack:'Choose pack size',filter:'Filter products',save_item:'Save fragrance',open_product:'Open fragrance',
  select_sample:'Change sample selection',open_search:'Open search',phone:'Call the team',email:'Email the team',whatsapp:'Open WhatsApp',
  enquiry_sent:'Send enquiry',contact_section:'Open contact section',page_section:'Jump to page section'};
const outcomes={open:'Recently active',ended:'Visit ended',left_bag:'Left a bag',left_checkout:'Left checkout',paid:'Paid'};
const descriptions={
  pages:'Total page views, including return visits.',hooks:'Visits ranked by the first page with a shopping action, a tracked click or 15 seconds visible.',
  clicks:'Recorded storefront links and shopping controls.',entry:'First recorded page of each visit.',exit:'Last recorded page of visits inactive for 30 minutes.',
  left:'Number of inactive, unpaid visits with this product still selected.'};
const tabs={pages:'Page views',hooks:'First engagement',clicks:'Clicks',entry:'Entry pages',exit:'Exit pages',left:'Products left'};
function titleCase(s){return s.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());}
function pageName(path) {
  if(path==='/') return 'Home';
  return titleCase(String(path).replace(/^\//,'').replace(/\.html$/,'').replace(/^fragrance-([a-z]+-\d+)-(.+)$/i,(_,sku,name)=>name+' · '+sku.toUpperCase()));
}
function busy(text) { return '<div class="ac-message" role="status">'+escape(text)+'</div>'; }
function errorBox(){return '<div class="ac-message" role="alert">Activity could not be loaded. <button class="ac-text" data-retry>Try again</button></div>';}
function pills(values,selected,key) {
  return Object.entries(values).map(([v,label])=>`<button type="button" data-${key}="${escape(v)}" aria-pressed="${selected===v}">${escape(label)}</button>`).join('');
}
function dailyChart(trend) {
  if(!trend.some(d=>d.visits)) return '<div class="ac-chart-empty">Your first visits will appear here.</div>';
  const max=Math.max(1,...trend.map(d=>d.visits));
  return `<div class="ac-bars" role="img" aria-label="${escape(trend.map(d=>day(d.day)+' '+d.visits+' visits').join(', '))}">${trend.map(d=>`<div title="${day(d.day)} · ${d.visits} visits"><i style="height:${Math.max(2,100*d.visits/max)}%"></i></div>`).join('')}</div><div class="ac-axis"><span>${day(trend[0].day)}</span>${trend.length>1?'<span>'+day(trend.at(-1).day)+'</span>':''}</div>`;
}
function overview(data) {
  const t=data.totals;
  const metrics=[['Engaged visits',t.engaged,percent(t.engaged,t.visits)+' of visits'],['Bags left behind',t.left,'Inactive for 30 minutes'],['Paid visits',t.paid,percent(t.paid,t.visits)+' of visits']];
  return `<section class="ac-overview" aria-label="Visit statistics"><div class="ac-hero"><div><h2>Tracked visits</h2><strong>${number(t.visits)}</strong><p>${day(data.trend[0].day)} – ${day(data.trend.at(-1).day)} · India time</p></div><div class="ac-chart">${dailyChart(data.trend)}</div></div><div class="ac-metrics">${metrics.map(([label,value,caption])=>`<div><span>${label}</span><strong>${number(value)}</strong><small>${caption}</small></div>`).join('')}</div></section>`;
}
function stages(t) {
  const rows=[['All visits',t.visits],['Engaged',t.engaged],['Held a bag or box',t.held],['Reached checkout',t.checkout],['Verified payment',t.paid]];
  return `<section class="ac-card"><h2>Shopping stages</h2><p>Share of tracked visits reaching each stage.</p><ol class="ac-stages">${rows.map(([name,n])=>`<li><div><span>${name}</span><strong>${number(n)}</strong><small>${percent(n,t.visits)}</small></div><div class="ac-track"><i style="width:${t.visits?100*n/t.visits:0}%"></i></div></li>`).join('')}</ol></section>`;
}
function rankPanel(ranks,mode,products) {
  const rows=ranks[mode];
  const label=k=>mode==='left'?(products.get(k) || k)+' · '+k : (names[k] || pageName(k));
  return `<div class="ac-panel-title"><h2>Where visitors engaged</h2><select aria-label="Activity ranking" data-ranking>${Object.entries(tabs).map(([v,n])=>`<option value="${v}" ${v===mode?'selected':''}>${n}</option>`).join('')}</select></div><p>${descriptions[mode]}</p>${rows.length?`<ol class="ac-ranking">${rows.map((r,i)=>`<li><small>${i+1}</small><div><span>${escape(label(r.name))}</span><div class="ac-track"><i style="width:${100*r.count/rows[0].count}%"></i></div></div><strong>${number(r.count)}</strong></li>`).join('')}</ol>`:busy('No matching activity in this period.')}`;
}
function bagList(items,products) {
  return items.map(p=>`<span class="ac-item">${escape(products.get(p.sku) || p.sku)} <small>${escape(p.sku)} · ${escape(p.qty)} ${escape(p.unit)}</small></span>`).join('');
}
function visitList(data, offset,filter) {
  return `<div class="ac-panel-title"><h2>Visit journeys</h2><select aria-label="Filter visits" data-filter-visits>${Object.entries({all:'All visits',engaged:'Engaged visits',left_bag:'Left a bag',checkout:'Unpaid, inactive checkout',paid:'Paid visits',open:'Recently active',ended:'Ended browsing'}).map(([v,n])=>`<option value="${v}" ${v===filter?'selected':''}>${n}</option>`).join('')}</select></div><p>Select a visit to follow its pages, clicks and bag changes.</p>
    ${data.sessions.length ? `<div class="ac-visits">${data.sessions.map(v=>`<button class="ac-visit" data-visit="${escape(v.visit)}" aria-expanded="false"><span><b>${escape(pageName(v.entry))}</b><small>${day(v.start)} · ${time(v.start)} · ${v.pages} page view${v.pages===1?'':'s'} · ${v.clicks} click${v.clicks===1?'':'s'}</small></span><span class="ac-outcome ${escape(v.outcome)}">${outcomes[v.outcome]}</span><span aria-hidden="true">›</span></button><div data-detail="${escape(v.visit)}" hidden></div>`).join('')}</div>` : busy(filter==='all'?'Journeys appear after a shopper allows analytics and visits the store.':'No visits match this filter.')}
    ${data.matching>15?`<nav class="ac-pager" aria-label="Visit pages"><button data-prev ${offset===0?'disabled':''}>Previous</button><span>${offset+1}–${Math.min(offset+15,data.matching)} of ${number(data.matching)}</span><button data-next ${offset+15>=data.matching?'disabled':''}>Next</button></nav>`:''}`;
}
function detail(v,events,products) {
  const labels={page:'Viewed page',attention:'Page visible for 15 seconds',click:'Clicked',product:'Viewed product',checkout:'Started checkout',bag:'Updated bag',payment_link:'Opened payment'};
  return `<section class="ac-detail" aria-label="Visit details"><div class="ac-path"><div><small>Entry page</small><b>${escape(pageName(v.entry))}</b></div><div><small>First engagement</small><b>${escape(v.hook?pageName(v.hook):'None recorded')}</b></div><div><small>Last recorded page</small><b>${escape(pageName(v.exit))}</b></div></div>
    ${v.items.length?`<h3>Last recorded selection</h3><div class="ac-items">${bagList(v.items,products)}</div>`:''}
    <h3>Activity timeline</h3><ol class="ac-timeline">${events.map(e=>{
      let action=labels[e.kind],subject=pageName(e.page);
      if(e.kind==='click') action+=' · '+(names[e.target] || pageName(e.target));
      if(e.kind==='product') action+=' · '+(products.get(e.target)||e.target);
      if(e.kind==='checkout') action+=' · '+(e.target==='box'?'Discovery box':'Shopping bag');
      if(e.kind==='payment_link') action+=' · '+(e.payment==='paid'?'verified paid':e.payment);
      if(e.kind==='bag') action=(e.target.startsWith('carried')?'Arrived with ':'Updated ')+(e.target.endsWith('box')?'sample box':'shopping bag');
      return `<li><time datetime="${escape(e.at)}">${time(e.at)}</time><div><b>${escape(action)}</b><small>${escape(subject)}</small>${e.kind==='bag'?`<div class="ac-items">${e.items.length?bagList(e.items,products):'Emptied'}</div>`:''}</div></li>`;
    }).join('')}</ol></section>`;
}
export function mountActivity(root, client, catalogue) {
  const products=new Map(catalogue.map(p=>[p.sku,productDisplayName(p)]));
  let days=7, mode='hooks', filter='all', offset=0, generation=0, data;
  async function request(params) {
    const {data:{session}}=await client.auth.getSession();
    if(!session) throw new Error('Sign in again');
    const response=await fetch('/api/store-activity?'+new URLSearchParams(params),{headers:{Authorization:'Bearer '+session.access_token},cache:'no-store'});
    if(!response.ok) throw new Error('Could not load report');
    return response.json();
  }
  async function load() {
    const turn=++generation;
    root.innerHTML=`<div class="ac-toolbar"><p>Visits with analytics consent · IST</p><div class="ac-pills" aria-label="Reporting period">${pills({1:'Today',7:'7 days',30:'30 days'},String(days),'days')}</div></div><div class="ac-report" aria-live="polite">${busy('Loading visitor activity…')}</div>`;
    const body=root.querySelector('.ac-report');
    try{
      data=await request({days,filter,offset});
      if(turn!==generation || !root.isConnected) return;
      body.innerHTML=overview(data)+`<div class="ac-grid">${stages(data.totals)}<section class="ac-card ac-ranks">${rankPanel(data.ranks,mode,products)}</section></div><section class="ac-card ac-journeys">${visitList(data,offset,filter)}</section><p class="ac-foot">Each visit uses a random ID. A bag is left behind after 30 minutes without activity when items remain and no linked order shows verified payment. Updated ${time(data.asOf)} IST.</p>`;
    }catch { if(turn===generation) body.innerHTML=errorBox(); }
  }
  root.onchange=e=>{
    if(e.target.matches('[data-ranking]')) { mode=e.target.value;root.querySelector('.ac-ranks').innerHTML=rankPanel(data.ranks,mode,products);root.querySelector('[data-ranking]').focus(); }
    if(e.target.matches('[data-filter-visits]')) { filter=e.target.value; offset=0; load(); }
  };
  root.onclick=async e=>{
    const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.days) {days=Number(b.dataset.days);offset=0;return load();}
    if(b.hasAttribute('data-prev') || b.hasAttribute('data-next')) {offset+=b.hasAttribute('data-next')?15:-15;return load();}
    if(b.hasAttribute('data-retry')) return load();
    if(!b.dataset.visit)return;
    const id=b.dataset.visit, pane=b.nextElementSibling, opening=pane.hidden;
    root.querySelectorAll('[data-detail]').forEach(p=>p.hidden=true);
    root.querySelectorAll('[data-visit]').forEach(btn=>btn.setAttribute('aria-expanded','false'));
    if(!opening)return;
    b.setAttribute('aria-expanded','true');pane.hidden=false;
    const visit=data.sessions.find(v=>v.visit===id);
    pane.innerHTML=busy('Loading timeline…');
    try {const result=await request({visit:id});if(pane.isConnected)pane.innerHTML=detail(visit,result.events,products);}
    catch {pane.innerHTML=errorBox();}
  };
  load();
}
