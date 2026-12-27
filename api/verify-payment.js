import { handleVerifyPayment } from '../lib/payments.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
  }

  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};
  const accessToken = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const result = await handleVerifyPayment({ order_id, accessToken, razorpay_order_id, razorpay_payment_id, razorpay_signature });
  return res.status(result.status).json(result.body);
}
