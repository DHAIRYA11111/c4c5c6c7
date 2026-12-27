import {getDatabaseClient} from '../lib/payments.js';
import {prepareChristmasKit} from '../lib/christmas-kit-order.js';

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return res.status(405).json({error:'Use POST to prepare a kit order.'});
  }
  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
  catch { return res.status(400).json({error:'Invalid checkout details.'}); }
  if (!body || typeof body !== 'object') return res.status(400).json({error:'Missing checkout details.'});
  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i,'');
    const result = await prepareChristmasKit({requestId:body.request_id,customer:body.customer,token},getDatabaseClient());
    return res.status(result.status).json(result.body);
  } catch {
    return res.status(503).json({error:'Online kit checkout is temporarily unavailable.'});
  }
}
