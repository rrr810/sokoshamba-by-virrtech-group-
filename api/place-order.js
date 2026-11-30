/**
 * place-order.js — Vercel Serverless Function
 * Creates a SokoShamba order (and its delivery job) server-side so that
 * guest checkouts work without loosening Row Level Security.
 *
 * SokoShamba by VirrTech
 * ENV: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
 */
const https = require('https');

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://qkadfqhvqbcmljyymzda.supabase.co')
  .replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const HOST = SUPABASE_URL.replace(/^https?:\/\//, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON_KEY = process.env.SUPABASE_ANON_KEY;

const ALLOWED_ORIGIN = 'https://sokoshamba.co.ke';

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.end(JSON.stringify(body));
}

function request(path, method, body, token) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: HOST,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
        'Prefer': 'return=representation',
        ...(token ? { 'x-sb-user-token': token } : {}),
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
      }
    }, (resp) => {
      let data = '';
      resp.on('data', c => { data += c; });
      resp.on('end', () => {
        let parsed = null;
        try { parsed = data ? JSON.parse(data) : null; } catch { parsed = data; }
        if (resp.statusCode >= 200 && resp.statusCode < 300) resolve(parsed);
        else reject(new Error(`Supabase ${method} ${path} -> ${resp.statusCode}: ${String(data).slice(0, 300)}`));
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function verifyToken(token) {
  if (!token) return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = https.request({
      hostname: HOST,
      path: '/auth/v1/user',
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': ANON_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { const j = JSON.parse(data); resolve(j && j.id ? j : null); }
        catch { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

const num = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
  if (!SERVICE_KEY) return json(res, 500, { ok: false, error: 'Server not configured' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { return json(res, 400, { ok: false, error: 'Invalid JSON' }); }
  }
  if (!body || typeof body !== 'object') return json(res, 400, { ok: false, error: 'Missing body' });

  const { order, items, deliveryJob } = body;
  if (!order || !order.reference) return json(res, 400, { ok: false, error: 'Missing order payload' });

  // Identify the buyer from the bearer token when present
  let buyer = null;
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) {
    // A Supabase access token is accepted here; service key is never trusted from a client
    const token = auth.slice(7).trim();
    if (token && token !== SERVICE_KEY) buyer = await verifyToken(token);
  }

  const reference = String(order.reference).slice(0, 40);

  try {
    const existing = await request(`/rest/v1/orders?select=id,reference&reference=eq.${encodeURIComponent(reference)}`, 'GET');
    if (Array.isArray(existing) && existing.length) {
      return json(res, 200, { ok: true, duplicate: true, reference, orderId: existing[0].id });
    }

    const subtotal = num(order.subtotal);
    const deliveryFee = num(order.deliveryFee);
    const serviceFee = num(order.serviceFee, 70);
    const total = num(order.total, subtotal + deliveryFee + serviceFee);

    const row = {
      reference,
      buyer_id: buyer ? buyer.id : null,
      seller_id: order.sellerId || null,
      subtotal,
      delivery_fee: deliveryFee,
      buyer_service_fee: serviceFee,
      total,
      farmer_commission_rate: num(order.farmerCommissionRate, 0.05),
      farmer_commission: num(order.farmerCommission, Math.round(subtotal * 0.05)),
      farmer_net_payout: num(order.farmerNetPayout, Math.round(subtotal * 0.95)),
      payment_method: String(order.paymentMethod || 'M-Pesa (Till 6978116)').slice(0, 80),
      payment_status: 'Paid',
      status: 'Payment Received',
      payout_status: 'pending',
      mpesa_receipt: String(order.mpesaReceipt || '').slice(0, 40) || null,
      address: order.address || {},
      timeline: Array.isArray(order.timeline) ? order.timeline.slice(-40) : []
    };

    const created = await request('/rest/v1/orders', 'POST', [row]);
    const createdOrder = Array.isArray(created) ? created[0] : created;
    if (!createdOrder || !createdOrder.id) throw new Error('Order insert returned no row');

    if (Array.isArray(items) && items.length) {
      const itemRows = items.slice(0, 50).map(i => ({
        order_id: createdOrder.id,
        product_id: i.productId || null,
        name_snapshot: String(i.name || 'Item').slice(0, 160),
        price_snapshot: num(i.price),
        qty: num(i.qty, 1),
        unit: String(i.unit || 'kg').slice(0, 24),
        image_url: i.image || null
      }));
      try { await request('/rest/v1/order_items', 'POST', itemRows); }
      catch (e) { console.warn('[place-order] order_items:', e.message); }
    }

    if (deliveryJob && deliveryJob.orderId !== '') {
      const jobRow = {
        order_id: createdOrder.id,
        status: 'available',
        vehicle_type: String(deliveryJob.vehicleType || 'Boda-boda').slice(0, 40),
        distance_km: num(deliveryJob.distanceKm),
        weight_kg: num(deliveryJob.weightKg),
        fee_total: num(deliveryJob.feeTotal, deliveryFee),
        rider_earns: num(deliveryJob.riderEarns, Math.round(deliveryFee * 0.9)),
        platform_earns: num(deliveryJob.platformEarns, Math.round(deliveryFee * 0.1)),
        pickup_county: String(deliveryJob.pickupCounty || order.address?.county || 'Nairobi').slice(0, 60),
        pickup_location: String(deliveryJob.pickupLocation || 'Farm Depot').slice(0, 160),
        dropoff_county: String(deliveryJob.dropoffCounty || order.address?.county || 'Nairobi').slice(0, 60),
        dropoff_location: String(deliveryJob.dropoffLocation || '').slice(0, 200)
      };
      try { await request('/rest/v1/delivery_jobs', 'POST', [jobRow]); }
      catch (e) { console.warn('[place-order] delivery_jobs:', e.message); }
    }

    return json(res, 200, {
      ok: true,
      orderId: createdOrder.id,
      reference,
      buyerLinked: !!buyer,
      total
    });
  } catch (err) {
    console.error('[place-order]', err.message);
    return json(res, 500, { ok: false, error: 'Could not create order', detail: err.message });
  }
};
