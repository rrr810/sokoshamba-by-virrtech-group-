/**
 * paystack-webhook.js — Paystack Live Webhook & Zapier Automation Dispatcher
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * SECURITY: ALWAYS verifies HMAC-SHA512 signature. Rejects if PAYSTACK_SECRET_KEY missing.
 * No CORS headers needed — Paystack posts server-to-server.
 */
const crypto = require('crypto');
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const ZAPIER_URL = process.env.ZAPIER_WEBHOOK_URL;

function forwardToZapier(payload) {
  if (!ZAPIER_URL) return Promise.resolve({ skipped: true });

  return new Promise((resolve) => {
    try {
      const url = new URL(ZAPIER_URL);
      const data = JSON.stringify(payload);

      const req = https.request({
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        }
      }, (res) => {
        let body = '';
        res.on('data', c => { body += c; });
        res.on('end', () => resolve({ ok: true, status: res.statusCode, body }));
      });

      req.on('error', (e) => resolve({ ok: false, error: e.message }));
      req.write(data);
      req.end();
    } catch (err) {
      resolve({ ok: false, error: err.message });
    }
  });
}

exports.handler = async (event) => {
  // Only accept POST (Paystack sends POST)
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  // CRITICAL: Require PAYSTACK_SECRET_KEY to be configured
  if (!PAYSTACK_SECRET) {
    console.error('[paystack-webhook] PAYSTACK_SECRET_KEY not configured — rejecting all webhooks');
    return { statusCode: 500, body: 'Webhook not configured' };
  }

  try {
    const rawBody = event.body || '';
    const hash = event.headers['x-paystack-signature'];

    // CRITICAL: ALWAYS verify signature — never skip
    if (!hash) {
      console.warn('[paystack-webhook] Missing x-paystack-signature header');
      return { statusCode: 401, body: 'Missing signature' };
    }

    const expected = crypto.createHmac('sha512', PAYSTACK_SECRET).update(rawBody).digest('hex');
    if (hash !== expected) {
      console.warn('[paystack-webhook] Invalid signature — possible spoofed webhook');
      return { statusCode: 401, body: 'Invalid signature' };
    }

    const payload = JSON.parse(rawBody || '{}');
    const eventType = payload.event;
    const data = payload.data || {};

    console.log(`[paystack-webhook] Verified ${eventType} for Ref: ${data.reference} | Amount: KES ${Number(data.amount || 0) / 100}`);

    if (eventType === 'charge.success') {
      const orderSummary = {
        event: 'order.payment_received',
        orderReference: data.reference,
        amountPaidKES: Number(data.amount || 0) / 100,
        customerName: data.customer?.first_name
          ? `${data.customer.first_name} ${data.customer.last_name || ''}`.trim()
          : (data.metadata?.buyer_name || 'Customer'),
        customerEmail: data.customer?.email,
        customerPhone: data.customer?.phone || data.metadata?.buyer_phone || data.authorization?.mobile_money_number,
        deliveryLocation: data.metadata?.delivery_location || 'Kenya',
        paidAt: data.paid_at || new Date().toISOString(),
        gateway: 'Paystack Live (Card & M-Pesa)'
      };

      // Forward to Zapier Automation
      const zapResult = await forwardToZapier(orderSummary);

      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true, event: eventType, zapier: zapResult })
      };
    }

    return { statusCode: 200, body: JSON.stringify({ ok: true, received: true }) };
  } catch (err) {
    console.error('[paystack-webhook] Error:', err);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
