/**
 * create-order.js — Vercel Serverless Function
 * Secure Server-Side Order Creation & Paystack Initialization
 * SokoShamba by VirrTech
 */
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpaHNqZ2FxZnB6cmlnb2Z6ZnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4NDg5MTEsImV4cCI6MjEwMTQyNDkxMX0.DwdG_SDdhA5x_wflmKeuIhDoDtl6to539KydDnS3SH4';

const RATES = {
  boda: { maxPayloadKg: 30, baseFee: 80, perKmRate: 25, perKgRate: 2.0 },
  car: { maxPayloadKg: 1000, baseFee: 250, perKmRate: 40, perKgRate: 1.5 },
  canter: { maxPayloadKg: 3500, baseFee: 800, perKmRate: 75, perKgRate: 1.0 },
  lorry: { maxPayloadKg: 20000, baseFee: 1800, perKmRate: 120, perKgRate: 0.6 }
};
const WEIGHT_MAP = { 'kg':1,'90kg bag':90,'50kg bag':50,'crate':25,'tray':2,'litre':1,'bunch':3,'piece':5,'head':300,'tonne':1000,'acre':5,'day':5 };
const SERVICE_FEE = 70;

function getVehicle(w) {
  if (w <= 30) return RATES.boda;
  if (w <= 1000) return RATES.car;
  if (w <= 3500) return RATES.canter;
  return RATES.lorry;
}
function calcDelivery(dist, weight) {
  const v = getVehicle(weight);
  return Math.max(100, Math.round(v.baseFee + (Math.max(1, dist) * v.perKmRate) + (Math.max(1, weight) * v.perKgRate)));
}
function estimateWeight(items) {
  return (items || []).reduce((s, i) => s + (WEIGHT_MAP[i.unit] || 5) * (Number(i.qty) || 1), 0);
}

async function verifyUser(token) {
  if (!token) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co', path: '/auth/v1/user', method: 'GET',
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': SUPABASE_ANON_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { try { const j = JSON.parse(data); resolve(j.id ? j : null); } catch (_) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

async function fetchProducts(ids) {
  if (!SUPABASE_SERVICE_KEY || !ids.length) return {};
  return new Promise((resolve) => {
    const filter = ids.map(id => `eq.${id}`).join(',');
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co',
      path: `/rest/v1/products?id=in.(${filter})&select=id,price,quantity,name,unit,seller_id,county`,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_SERVICE_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { const rows = JSON.parse(data); const m = {}; (rows||[]).forEach(r => { m[r.id] = r; }); resolve(m); }
        catch (_) { resolve({}); }
      });
    });
    req.on('error', () => resolve({}));
    req.end();
  });
}

function initPaystack(email, amountKES, ref, meta) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ email, amount: Math.round(amountKES * 100), currency: 'KES', reference: ref, channels: ['card','mobile_money','bank_transfer'], metadata: meta });
    const req = https.request({
      hostname: 'api.paystack.co', path: '/transaction/initialize', method: 'POST',
      headers: { 'Authorization': `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { items, address, accessToken, distanceKm } = req.body;

    const user = await verifyUser(accessToken);
    if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });
    if (!items?.length) return res.status(400).json({ ok: false, error: 'Cart is empty.' });
    if (!address?.name || !address?.phone || !address?.email || !address?.county || !address?.town || !address?.line) {
      return res.status(400).json({ ok: false, error: 'Complete delivery address required.' });
    }

    const dbProducts = await fetchProducts(items.map(i => i.productId).filter(Boolean));

    let subtotal = 0;
    const verifiedItems = [];
    for (const item of items) {
      const db = dbProducts[item.productId];
      const price = db ? Number(db.price) : Number(item.price);
      const qty = Math.max(1, Number(item.qty) || 1);
      if (db && Number(db.quantity) < qty) {
        return res.status(400).json({ ok: false, error: `Insufficient stock for ${db.name}.` });
      }
      subtotal += price * qty;
      verifiedItems.push({ productId: item.productId, name: db?.name || item.name, price, unit: db?.unit || item.unit, qty, sellerId: db?.seller_id || item.sellerId, county: db?.county || item.county });
    }

    const weightKg = estimateWeight(verifiedItems);
    const deliveryFee = calcDelivery(Number(distanceKm) || 15, weightKg);
    const total = subtotal + SERVICE_FEE + deliveryFee;
    const orderRef = 'SS-' + Math.floor(100000 + Math.random() * 900000);

    if (!PAYSTACK_SECRET) return res.status(500).json({ ok: false, error: 'Payment gateway not configured.' });

    const ps = await initPaystack(address.email || user.email, total, orderRef, {
      order_reference: orderRef, buyer_id: user.id, buyer_name: address.name, buyer_phone: address.phone,
      delivery_county: address.county, delivery_town: address.town
    });

    if (!ps.status || !ps.data?.authorization_url) {
      return res.status(500).json({ ok: false, error: 'Could not initialize payment.' });
    }

    return res.status(200).json({
      ok: true, orderRef,
      authorizationUrl: ps.data.authorization_url,
      accessCode: ps.data.access_code,
      financials: { subtotal, buyerServiceFee: SERVICE_FEE, deliveryFee, total, farmerCommission: Math.round(subtotal * 0.05), farmerNetPayout: Math.round(subtotal * 0.95) },
      verifiedItems,
      delivery: { weightKg, distanceKm: Number(distanceKm) || 15, vehicle: getVehicle(weightKg) }
    });
  } catch (err) {
    console.error('[create-order]', err);
    return res.status(500).json({ ok: false, error: 'Server error.' });
  }
}
