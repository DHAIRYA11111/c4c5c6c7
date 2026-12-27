import { handlePaymentWebhook } from '../lib/payments.js';

// The Web Request interface preserves the exact bytes Razorpay signed. Never
// JSON.stringify an already parsed request to validate a webhook signature.
export default {
  async fetch(request) {
    if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } });
    if (Number(request.headers.get('content-length') || 0) > 1048576) return Response.json({ error: 'Payload too large' }, { status: 413 });
    try {
      const rawBody = Buffer.from(await request.arrayBuffer());
      const signature = request.headers.get('x-razorpay-signature');
      const result = await handlePaymentWebhook({ rawBody, signature });
      return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
    } catch {
      return Response.json({ error: 'Unable to read payment notification' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
    }
  }
};
