import {createClient} from '@supabase/supabase-js';
import pageHistory from '../content/page-modifications.json' with {type:'json'};
import {buildReport,reportStart,timeline} from '../lib/store-activity-report.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sku = /^(?:[A-Z]{1,4}-\d{3,5}|SAMPLE-BOX-7)$/;
const pages=new Set(['/','/404.html',...Object.keys(pageHistory).filter(p=>p!=='admin.html').map(p=>'/'+p)]);
const actions=new Set('open_bag checkout_button buy_now add_item remove_item change_quantity choose_pack filter save_item open_product select_sample open_search phone email whatsapp enquiry_sent contact_section page_section'.split(' '));
const types=new Set(['page','click','attention','product','bag','checkout']);
const origin='https://www.shivpremagencies.in';
export function cleanEvent(body) {
  if(!body || !uuid.test(body.id) || !uuid.test(body.visit) || !types.has(body.kind) || !pages.has(body.page)) return null;
  if(!Number.isInteger(body.step) || body.step<1 || body.step>500 || !Number.isFinite(Date.parse(body.at))) return null;
  const {kind,target=''}=body;
  if (kind==='click' && !actions.has(target) && !pages.has(target)) return null;
  if (kind==='product' && !sku.test(target)) return null;
  if (kind==='bag' && !['bag','box','carried_bag','carried_box'].includes(target)) return null;
  if (kind==='checkout' && !['bag','box'].includes(target)) return null;
  if (['page','attention'].includes(kind) && target!=='') return null;
  const items=[];
  if(kind==='bag') {
    if(!Array.isArray(body.items) || body.items.length>100) return null;
    for(const item of body.items) {
      if(!item || !sku.test(item.sku) || !['kg','ml'].includes(item.unit) || !Number.isFinite(item.qty) || item.qty<=0 || item.qty>100000) continue;
      items.push({sku:item.sku,unit:item.unit,qty:Math.round(item.qty*1000)/1000});
    }
    if(body.items.length && !items.length) return null;
  }
  return {id:body.id,visit:body.visit,step:body.step,at:new Date(body.at).toISOString(),kind,page:body.page,target,items};
}
const requests=new Map();
function limited(ip,now) {
  const minute=Math.floor(now/60000);
  if(requests.get('minute')!==minute) {requests.clear(); requests.set('minute',minute);}
  const count=(requests.get(ip)||0)+1;
  requests.set(ip,count);
  return count>240;
}
function database() {
  return createClient(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function report(req,res,db) {
  const token=/^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];
  if(!token) return res.status(401).end();
  const {data:auth,error}=await db.auth.getUser(token);
  if(error || !auth.user) return res.status(401).end();
  const role=await db.from('profiles').select('role').eq('id',auth.user.id).maybeSingle();
  if(role.error) throw role.error;
  if(role.data?.role!=='admin') return res.status(403).end();
  const days=Number(req.query.days || 7), offset=Number(req.query.offset || 0), filter=req.query.filter || 'all', visit=req.query.visit;
  if(![1,7,30].includes(days) || !Number.isSafeInteger(offset) || offset<0 || !['all','engaged','paid','left_bag','open','checkout','ended'].includes(filter) || (visit && !uuid.test(visit))) return res.status(400).end();
  const now=Date.now(),start=reportStart(days,now);
  // A visit can cross midnight, but never lasts more than 24 hours.
  const since=new Date(visit?reportStart(30,now):start-86400000).toISOString();
  const until=new Date(now).toISOString(), rows=[];
  const chunk=1000;
  for(let i=0;;i+=chunk) {
    let q=db.from('store_activity').select('id,visit,step,occurred_at,kind,page,target,items,orders(payment_status)')
      .gte('occurred_at',since).lte('occurred_at',until).order('occurred_at').order('step').order('id');
    if(visit) q=q.eq('visit',visit);
    const {data,error}=await q.range(i,i+chunk-1);
    if(error) throw error;
    rows.push(...data);
    if(data.length<chunk) break;
  }
  if(visit) return res.status(200).json({events:timeline(rows)});
  return res.status(200).json(buildReport(rows,{now,start,days,filter,offset}));
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex');
  try {
    if(req.method==='GET') return await report(req,res,database());
    if(req.method!=='POST') return res.status(405).end();
    if(req.headers.origin!==origin || (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')) return res.status(403).end();
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return res.status(415).end();
    if(Number(req.headers['content-length'] || 0)>12000) return res.status(413).end();
    const event=cleanEvent(req.body);
    if(!event) return res.status(400).end();
    if(limited(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown',Date.now())) return res.status(429).end();
    const {error}=await database().rpc('record_store_activity',{event_data:event});
    if(error) return res.status(error.message?.includes('intake busy')?429:503).end();
    return res.status(204).end();
  } catch { return res.status(503).json({error:'Activity reporting is temporarily unavailable.'}); }
}
