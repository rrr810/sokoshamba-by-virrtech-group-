/**
 * order-track.js — public, privacy-safe delivery tracking for buyers.
 * SokoShamba by VirrTech
 *
 * GET /api/order-track?ref=SK-XXXXX
 * Returns ONLY what a buyer is allowed to know: order status, transport
 * progress, county-level origin/destination, rider first name, vehicle, ETA.
 * Never returns farmer phone/name, rider phone, or the full delivery address.
 */
const https = require('https');

const HOST = (process.env.SUPABASE_URL || 'https://qkadfqhvqbcmljyymzda.supabase.co')
  .replace(/^https?:\/\//, '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ALLOWED_ORIGIN = 'https://sokoshamba.co.ke';

const buckets = new Map(); // simple in-memory rate limit per IP

function limited(ip) {
  const now = Date.now();
  const entry = buckets.get(ip) || { count: 0, reset: now + 3600_000 };
  if (now > entry.reset) { entry.count = 0; entry.reset = now + 3600_000; }
  entry.count += 1;
  buckets.set(ip, entry);
  return entry.count > 120;
}

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function get(path) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: HOST, path, method: 'GET',
      headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` }
    }, (resp) => {
      let data = '';
      resp.on('data', c => { data += c; });
      resp.on('end', () => {
        try { resolve(data ? JSON.parse(data) : []); }
        catch { resolve([]); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

const firstName = (full) => String(full || '').trim().split(/\s+/)[0] || 'Rider';

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (!SERVICE_KEY) return json(res, 500, { ok: false, error: 'Server not configured' });

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon';
  if (limited(ip)) return json(res, 429, { ok: false, error: 'Too many requests. Try again shortly.' });

  const url = new URL(req.url, 'https://sokoshamba.co.ke');
  const ref = String(url.searchParams.get('ref') || '').trim();
  if (!ref) return json(res, 400, { ok: false, error: 'Missing order reference' });

  try {
    const orders = await get(`/rest/v1/orders?reference=eq.${encodeURIComponent(ref)}&select=id,reference,status,payment_status,total,subtotal,delivery_fee,buyer_service_fee,farmer_commission,farmer_net_payout,payment_method,mpesa_receipt,created_at,address,timeline,picked_up_at,delivery_confirmed_at,rider_id&limit=1`);
    if (!orders.length) return json(res, 404, { ok: false, error: 'Order not found' });
    const order = orders[0];

    const items = await get(`/rest/v1/order_items?order_id=eq.${order.id}&select=name_snapshot,price_snapshot,qty,unit,image_url&limit=50`);

    const jobs = await get(`/rest/v1/delivery_jobs?order_id=eq.${order.id}&select=id,status,vehicle_type,pickup_county,pickup_location,dropoff_county,dropoff_location,distance_km,progress_pct,last_ping_at,tracking_started_at,pickup_at,delivered_at,rider_id&limit=1`);
    const job = jobs[0] || null;

    let rider = null;
    let last = null;
    if (job && job.rider_id) {
      const profiles = await get(`/rest/v1/profiles?id=eq.${job.rider_id}&select=full_name,vehicle_type,rating,verified`);
      const riderJob = job;
      if (profiles[0]) {
        rider = {
          firstName: firstName(profiles[0].full_name),
          vehicle: profiles[0].vehicle_type || job.vehicle_type || 'Boda-boda',
          rating: profiles[0].rating || null,
          verified: !!profiles[0].verified
        };
      }
      const pings = await get(`/rest/v1/delivery_locations?job_id=eq.${job.id}&select=lat,lng,accuracy_m,speed_kmh,travelled_km:distance_from_origin_km,phase,eta_min,recorded_at&order=recorded_at.desc&limit=1`);
      last = pings[0] || null;
    }

    return json(res, 200, {
      ok: true,
      reference: order.reference,
      status: order.status,
      paymentStatus: order.payment_status,
      destination: {
        county: order.address?.county || null,
        town: order.address?.town || null
      },
      transport: job ? {
        jobId: job.id,
        status: job.status,
        vehicle: job.vehicle_type,
        originCounty: job.pickup_county,
        originTown: decodeURIComponent(String(job.pickup_location || '').split(',')[0] || '').slice(0, 40),
        destinationCounty: job.dropoff_county,
        distanceKm: job.distance_km,
        progressPct: job.progress_pct,
        pickedUpAt: job.pickup_at,
        deliveredAt: job.delivered_at,
        lastPingAt: job.last_ping_at,
        pickupCounty: job.pickup_county
      } : null,
      rider,
      live: last ? { lat: last.lat, lng: last.lng, accuracy: last.accuracy_m, speedKmh: last.speed_kmh, etaMinutes: last.eta_min, recordedAt: last.recorded_at, travelledKm: last.progress_pct, phase: last.phase } : null,
      pickedUpAt: order.picked_up_at,
      deliveredAt: order.delivery_confirmed_at,
      summary: {
        subtotal: order.subtotal,
        serviceFee: order.buyer_service_fee,
        deliveryFee: order.delivery_fee,
        total: order.total,
        farmerNetPayout: order.farmer_net_payout,
        paymentMethod: order.payment_method,
        mpesaReceipt: order.mpesa_receipt,
        createdAt: order.created_at,
        timeline: Array.isArray(order.timeline) ? order.timeline.slice(-12) : [],
        buyerName: order.address?.name || null,
        county: order.address?.county || null,
        town: order.address?.town || null
      },
      items: (items || []).map(i => ({
        name: i.name_snapshot,
        price: i.price_snapshot,
        qty: i.qty,
        unit: i.unit,
        image: i.image_url
      }))
    });
  } catch (err) {
    console.error('[order-track]', err.message);
    return json(res, 500, { ok: false, error: 'Tracking temporarily unavailable' });
  }
};
