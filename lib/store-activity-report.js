const DAY = 86400000;
const IST = 19800000;
const idle = 30 * 60000;
export function reportStart(days, now) {
  return Math.floor((now + IST) / DAY) * DAY - IST - (days-1) * DAY;
}
function increment(map, key) { if (key) map.set(key, (map.get(key) || 0) + 1); }
function ranking(map) {
  return Array.from(map, ([name,count])=>({name,count})).sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name)).slice(0,8);
}
export function summarizeVisit(rows, now) {
  const first = rows[0], last = rows.at(-1);
  const pages = rows.filter(e=>e.kind==='page');
  const clicks = rows.filter(e=>e.kind==='click');
  const hook = rows.find(e=>e.kind==='attention' || e.kind==='click' || e.kind==='checkout' ||
    (e.kind==='bag' && !e.target.startsWith('carried') && e.items.length));
  const bags = {bag:[],box:[]};
  let held=false, checkout=false, paid=false;
  for (const e of rows) {
    if (e.kind==='bag') {
      bags[e.target.endsWith('box')?'box':'bag']=e.items;
      held ||= e.items.length>0;
    }
    if (e.kind==='checkout' || e.kind==='payment_link') checkout=true;
    if (e.kind==='payment_link' && e.orders?.payment_status==='paid') paid=true;
  }
  const items=[...bags.bag,...bags.box];
  const inactive = now-Date.parse(last.occurred_at) >= idle;
  const outcome = paid ? 'paid' : !inactive ? 'open' : items.length ? 'left_bag' : checkout ? 'left_checkout' : 'ended';
  return {visit:first.visit,start:first.occurred_at,last:last.occurred_at,entry:first.page,exit:last.page,
    pages:pages.length,clicks:clicks.length,hook:hook?.page || null,held,checkout,paid,inactive,outcome,items};
}
export function buildReport(events,{now,start,days,filter='all',offset=0}) {
  const groups=new Map();
  for (const e of events) {
    if (!groups.has(e.visit)) groups.set(e.visit,[]);
    groups.get(e.visit).push(e);
  }
  const totals={visits:0,engaged:0,held:0,checkout:0,paid:0,left:0};
  const maps=Object.fromEntries(['pages','clicks','entry','exit','hooks','left'].map(k=>[k,new Map()]));
  const trend = Array.from({length:days},(_,i)=>({day:new Date(start+i*DAY+IST).toISOString().slice(0,10),visits:0,engaged:0}));
  const sessions=[];
  for (const rows of groups.values()) {
    const v=summarizeVisit(rows,now);
    if (Date.parse(v.start)<start || !rows.some(e=>e.kind!=='payment_link')) continue;
    totals.visits++;
    if(v.hook) totals.engaged++;
    if(v.held) totals.held++;
    if(v.checkout) totals.checkout++;
    if(v.paid) totals.paid++;
    if(v.outcome==='left_bag') {
      totals.left++;
      for(const sku of new Set(v.items.map(i=>i.sku))) increment(maps.left,sku);
    }
    const bucket=trend[Math.floor((Date.parse(v.start)-start)/DAY)];
    if (bucket) { bucket.visits++; if(v.hook) bucket.engaged++; }
    increment(maps.entry,v.entry);
    if(v.inactive) increment(maps.exit,v.exit);
    increment(maps.hooks,v.hook);
    for (const row of rows) {
      if(row.kind==='page') increment(maps.pages,row.page);
      if(row.kind==='click') increment(maps.clicks,row.target);
    }
    if(filter==='all' || v.outcome===filter || (filter==='engaged' && v.hook) || (filter==='checkout' && v.checkout && !v.paid && v.inactive)) sessions.push(v);
  }
  sessions.sort((a,b)=>b.last.localeCompare(a.last)||a.visit.localeCompare(b.visit));
  return {totals,trend,ranks:Object.fromEntries(Object.entries(maps).map(([k,m])=>[k,ranking(m)])),
    sessions:sessions.slice(offset,offset+15),matching:sessions.length,asOf:new Date(now).toISOString()};
}
export function timeline(rows) {
  return rows.map(({occurred_at,kind,page,target,items,orders})=>({at:occurred_at,kind,page,target,items,
    ...(kind==='payment_link'?{payment:orders?.payment_status || 'unpaid'}:{})}));
}
