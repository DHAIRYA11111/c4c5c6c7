import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {cleanEvent} from '../api/store-activity.js';
import {buildReport,reportStart,timeline} from '../lib/store-activity-report.js';

const now=Date.parse('2026-11-18T05:00:00Z'),start=reportStart(1,now);
const page='/candle-fragrances.html', sku='C-036', item={sku,qty:2,unit:'kg'};
function visit(mins,events) {
  const visit=crypto.randomUUID();
  return events.map(([kind,target='',items=[],orders=null],i)=>({id:crypto.randomUUID(),visit,step:i+1,kind,page,target,items,orders,occurred_at:new Date(now-mins*60000+i*1000).toISOString()}));
}
test('only public site routes, known controls and minimal bag fields enter storage',()=>{
  const raw={id:crypto.randomUUID(),visit:crypto.randomUUID(),step:1,at:new Date(now).toISOString(),kind:'bag',page,target:'bag',items:[{...item,email:'private'}],email:'private'};
  assert.deepEqual(cleanEvent(raw).items,[item]);
  assert.equal('email' in cleanEvent(raw),false);
  for(const patch of [{kind:'payment_link'},{page:'/admin.html'},{page:page+'?email=private'},{kind:'click',target:'private input'},{visit:'bad'},{step:501}]) assert.equal(cleanEvent({...raw,...patch}),null);
});
test('counts real bag contents, payment state and 30-minute inactivity per visit',()=>{
  const abandoned=visit(70,[['page'],['click','open_bag'],['bag','bag',[item]],['checkout','bag']]);
  const cleared=visit(60,[['page'],['bag','bag',[item]],['bag','bag',[]]]);
  const paid=visit(55,[['page'],['attention'],['bag','bag',[item]],['checkout','bag'],['payment_link','',[],{payment_status:'paid'}]]);
  const active=visit(5,[['page'],['bag','carried_bag',[item]]]);
  const beforeMidnight=visit(800,[['page']]);
  const all=[...abandoned,...cleared,...paid,...active,...beforeMidnight];
  const r=buildReport(all,{now,start,days:1});
  assert.deepEqual(r.totals,{visits:4,engaged:3,held:4,checkout:2,paid:1,left:1});
  assert.equal(r.ranks.left[0].count,1);
  assert.equal(r.trend[0].visits,4);
  assert.equal(buildReport(all,{now,start,days:1,filter:'checkout'}).matching,1);
  assert.equal(timeline(paid).at(-1).payment,'paid');
  assert.equal('id' in timeline(paid)[0],false);
});
test('separates a sample box from the main bag and ignores removed products',()=>{
  const rows=visit(40,[['page'],['bag','box',[{sku:'C-001',qty:10,unit:'ml'}]],['bag','bag',[item]],['bag','bag',[]]]);
  const r=buildReport(rows,{now,start,days:1});
  assert.deepEqual(r.ranks.left,[{name:'C-001',count:1}]);
});
