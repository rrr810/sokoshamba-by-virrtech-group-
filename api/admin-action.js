/**
 * admin-action.js — Vercel Serverless Function
 * Server-Side Admin Authorization & Actions
 * SokoShamba by VirrTech
 */
const https = require('https');

const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpaHNqZ2FxZnB6cmlnb2Z6ZnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4NDg5MTEsImV4cCI6MjEwMTQyNDkxMX0.DwdG_SDdhA5x_wflmKeuIhDoDtl6to539KydDnS3SH4';
const RESEND_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'SokoShamba <orders@sokoshamba.co.ke>';

async function verifyAdmin(token) {
  if (!token) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co', path: '/auth/v1/user', method: 'GET',
      headers: { 'Authorization': `Bearer ${token}`, 'apikey': SUPABASE_ANON_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          const user = JSON.parse(data);
          if (!user.id) { resolve(null); return; }
          const req2 = https.request({
            hostname: 'wihsjgaqfpzrigofzfzb.supabase.co',
            path: `/rest/v1/profiles?id=eq.${user.id}&select=id,full_name,email,account_type`,
            method: 'GET',
            headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_SERVICE_KEY }
          }, (res2) => {
            let d2 = '';
            res2.on('data', c => { d2 += c; });
            res2.on('end', () => {
              try {
                const p = JSON.parse(d2)?.[0];
                if (p && (p.account_type === 'admin' || p.email === 'virrtech@gmail.com')) {
                  resolve({ id: user.id, email: user.email, name: p.full_name, isAdmin: true });
                } else { resolve(null); }
              } catch (_) { resolve(null); }
            });
          });
          req2.on('error', () => resolve(null));
          req2.end();
        } catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

async function updateOrder(ref, patch) {
  if (!SUPABASE_SERVICE_KEY) return null;
  return new Promise((resolve) => {
    const payload = JSON.stringify(patch);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
    const filter = isUuid ? `id=eq.${ref}` : `reference=eq.${ref}`;
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co', path: `/rest/v1/orders?${filter}`, method: 'PATCH',
      headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (_) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.write(payload);
    req.end();
  });
}

async function fetchOrder(ref) {
  if (!SUPABASE_SERVICE_KEY) return null;
  return new Promise((resolve) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
    const filter = isUuid ? `id=eq.${ref}` : `reference=eq.${ref}`;
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co',
      path: `/rest/v1/orders?${filter}&select=*,items:order_items(*)`,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_SERVICE_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { try { resolve(JSON.parse(data)?.[0] || null); } catch (_) { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function sendEmail(to, subject, html) {
  if (!RESEND_KEY) return Promise.resolve({ skipped: true });
  return new Promise((resolve) => {
    const payload = JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html });
    const req = https.request({
      hostname: 'api.resend.com', path: '/emails', method: 'POST',
      headers: { 'Authorization': `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (_) { resolve({ ok: true, data }); } });
    });
    req.on('error', (e) => resolve({ ok: false, error: e.message }));
    req.write(payload);
    req.end();
  });
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { action, orderRef, accessToken } = req.body;

    const admin = await verifyAdmin(accessToken);
    if (!admin) return res.status(403).json({ ok: false, error: 'Admin authorization required.' });
    if (!orderRef) return res.status(400).json({ ok: false, error: 'Order reference required.' });

    const order = await fetchOrder(orderRef);
    if (!order) return res.status(404).json({ ok: false, error: 'Order not found.' });

    const now = new Date().toISOString();

    switch (action) {
      case 'mark-delivered': {
        const tl = [...(order.timeline || []), { label: `Marked Delivered by Admin (${admin.name})`, at: now.slice(0,16).replace('T',' ') }];
        await updateOrder(orderRef, { status: 'Confirmed by Buyer', timeline: tl });
        return res.status(200).json({ ok: true, action, orderRef });
      }

      case 'send-dispatch': {
        const tl = [...(order.timeline || []), { label: `Dispatch email sent by Admin (${admin.name})`, at: now.slice(0,16).replace('T',' ') }];
        await updateOrder(orderRef, { status: 'Out for Delivery', timeline: tl });
        const buyerEmail = order.address?.email || order.buyer_email;
        if (buyerEmail) {
          const html = `<div style="font-family:system-ui;max-width:600px;margin:0 auto;padding:20px"><div style="background:#2563eb;color:#fff;padding:24px;border-radius:12px 12px 0 0;text-align:center"><h1 style="margin:0;font-size:22px">🚚 Transport Dispatched!</h1><p style="margin:4px 0 0;font-size:13px;color:#dbeafe">Order #${orderRef} is En Route</p></div><div style="padding:28px;background:#fff;border:1px solid #e2e8f0;border-radius:0 0 12px 12px"><p style="font-size:14px;line-height:1.6;color:#334155">Your fresh farm produce has been collected from the farm depot and transport is dispatched to <strong>${order.address?.town || 'your location'}</strong>!</p><div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;color:#1e3a8a"><strong>📞 Keep your phone on.</strong> Our driver will call you upon arrival.</div><div style="text-align:center"><a href="https://sokoshamba.co.ke/pages/order-details.html?id=${encodeURIComponent(orderRef)}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:700;display:inline-block">📍 Track Order</a></div></div><div style="text-align:center;padding:18px;font-size:12px;color:#94a3b8">SokoShamba by VirrTech · virrtech@gmail.com · +254 740 793 959</div></div>`;
          await sendEmail(buyerEmail, `🚚 Order #${orderRef} Dispatched!`, html);
        }
        return res.status(200).json({ ok: true, action, orderRef });
      }

      case 'flag-dispute': {
        const tl = [...(order.timeline || []), { label: `Flagged Disputed by Admin (${admin.name})`, at: now.slice(0,16).replace('T',' ') }];
        await updateOrder(orderRef, { status: 'Disputed', timeline: tl });
        return res.status(200).json({ ok: true, action, orderRef });
      }

      case 'resolve-dispute': {
        const tl = [...(order.timeline || []), { label: `Dispute resolved by Admin (${admin.name})`, at: now.slice(0,16).replace('T',' ') }];
        await updateOrder(orderRef, { status: 'Payment Received', timeline: tl });
        return res.status(200).json({ ok: true, action, orderRef });
      }

      case 'mark-paid': {
        await updateOrder(orderRef, { payout_status: 'paid', payout_at: now, payout_by: admin.name });
        return res.status(200).json({ ok: true, action, orderRef });
      }

      default:
        return res.status(400).json({ ok: false, error: `Unknown action: ${action}` });
    }
  } catch (err) {
    console.error('[admin-action]', err);
    return res.status(500).json({ ok: false, error: 'Server error.' });
  }
}
