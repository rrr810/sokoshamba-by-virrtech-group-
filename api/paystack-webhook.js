/**
 * paystack-webhook.js — Vercel Serverless Function
 * SokoShamba by VirrTech
 * CRITICAL: ALWAYS verifies HMAC-SHA512 signature.
 */
const crypto = require('crypto');
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const ZAPIER_URL = process.env.ZAPIER_WEBHOOK_URL;

// Vercel needs raw body for signature verification
export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };

function forwardToZapier(payload) {
  if (!ZAPIER_URL) return Promise.resolve({ skipped: true });
  return new Promise((resolve) => {
    try {
      const url = new URL(ZAPIER_URL);
      const data = JSON.stringify(payload);
      const req = https.request({
        hostname: url.hostname, path: url.pathname + url.search, method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
      }, (res) => {
        let body = '';
        res.on('data', c => { body += c; });
        res.on('end', () => resolve({ ok: true, status: res.statusCode, body }));
      });
      req.on('error', (e) => resolve({ ok: false, error: e.message }));
      req.write(data);
      req.end();
    } catch (err) { resolve({ ok: false, error: err.message }); }
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  if (!PAYSTACK_SECRET) {
    console.error('[webhook] PAYSTACK_SECRET_KEY not configured');
    return res.status(500).json({ error: 'Webhook not configured' });
  }

  try {
    const hash = req.headers['x-paystack-signature'];
    if (!hash) return res.status(401).json({ error: 'Missing signature' });

    // Get raw body for signature verification
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    const expected = crypto.createHmac('sha512', PAYSTACK_SECRET).update(rawBody).digest('hex');
    if (hash !== expected) return res.status(401).json({ error: 'Invalid signature' });

    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const eventType = payload.event;
    const data = payload.data || {};

    if (eventType === 'charge.success') {
      const orderSummary = {
        event: 'order.payment_received',
        orderReference: data.reference,
        amountPaidKES: Number(data.amount || 0) / 100,
        customerName: data.customer?.first_name ? `${data.customer.first_name} ${data.customer.last_name || ''}`.trim() : (data.metadata?.buyer_name || 'Customer'),
        customerEmail: data.customer?.email,
        customerPhone: data.customer?.phone || data.metadata?.buyer_phone,
        deliveryLocation: data.metadata?.delivery_location || 'Kenya',
        paidAt: data.paid_at || new Date().toISOString(),
        gateway: 'Paystack Live'
      };
      const zapResult = await forwardToZapier(orderSummary);
      return res.status(200).json({ ok: true, event: eventType, zapier: zapResult });
    }

    return res.status(200).json({ ok: true, received: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
