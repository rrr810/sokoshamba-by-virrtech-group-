/**
 * admin-action.js — Server-Side Admin Authorization & Actions
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * All admin operations go through this function:
 * - Verifies the user's JWT token
 * - Checks admin role from Supabase profiles table (not client-side)
 * - Performs the requested action
 *
 * Actions: mark-delivered, send-dispatch, flag-dispute, resolve-dispute, mark-paid
 */
const https = require('https');

const SUPABASE_URL = 'https://kilwyaeizxyliiklozfj.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const RESEND_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'SokoShamba <orders@sokoshamba.co.ke>';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// Verify Supabase JWT and check admin status
async function verifyAdmin(accessToken) {
  if (!accessToken) return null;

  return new Promise((resolve) => {
    // Step 1: Get user from token
    const userReq = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: '/auth/v1/user',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'apikey': process.env.SUPABASE_ANON_KEY || 'sb_publishable_ZeIqM3vP7ZLrZ7hup-L41Q_8b7n6c9k'
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          const user = JSON.parse(data);
          if (!user.id) { resolve(null); return; }

          // Step 2: Check if user is admin in profiles table
          const adminReq = https.request({
            hostname: 'kilwyaeizxyliiklozfj.supabase.co',
            path: `/rest/v1/profiles?id=eq.${user.id}&select=id,full_name,email,account_type`,
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
              'apikey': SUPABASE_SERVICE_KEY,
              'Content-Type': 'application/json'
            }
          }, (res2) => {
            let data2 = '';
            res2.on('data', c => { data2 += c; });
            res2.on('end', () => {
              try {
                const profiles = JSON.parse(data2);
                const profile = profiles?.[0];
                if (profile && (profile.account_type === 'admin' || profile.email === 'virrtech@gmail.com')) {
                  resolve({ id: user.id, email: user.email, name: profile.full_name, isAdmin: true });
                } else {
                  resolve(null);
                }
              } catch (_) { resolve(null); }
            });
          });
          adminReq.on('error', () => resolve(null));
          adminReq.end();

        } catch (_) { resolve(null); }
      });
    });
    userReq.on('error', () => resolve(null));
    userReq.end();
  });
}

// Update order in Supabase
async function updateOrder(orderRef, patch) {
  if (!SUPABASE_SERVICE_KEY) return null;

  return new Promise((resolve) => {
    const payload = JSON.stringify(patch);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderRef);
    const filter = isUuid ? `id=eq.${orderRef}` : `reference=eq.${orderRef}`;

    const req = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: `/rest/v1/orders?${filter}`,
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
        'apikey': SUPABASE_SERVICE_KEY,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation'
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.write(payload);
    req.end();
  });
}

// Fetch order from Supabase
async function fetchOrder(orderRef) {
  if (!SUPABASE_SERVICE_KEY) return null;

  return new Promise((resolve) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderRef);
    const filter = isUuid ? `id=eq.${orderRef}` : `reference=eq.${orderRef}`;

    const req = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: `/rest/v1/orders?${filter}&select=*,items:order_items(*)`,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
        'apikey': SUPABASE_SERVICE_KEY,
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          const rows = JSON.parse(data);
          resolve(rows?.[0] || null);
        } catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

// Send email via Resend
function sendEmail(to, subject, html) {
  if (!RESEND_KEY) return Promise.resolve({ skipped: true });

  return new Promise((resolve) => {
    const payload = JSON.stringify({
      from: EMAIL_FROM,
      to: [to],
      subject,
      html
    });

    const req = https.request({
      hostname: 'api.resend.com',
      path: '/emails',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_KEY}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (_) { resolve({ ok: true, data }); }
      });
    });
    req.on('error', (e) => resolve({ ok: false, error: e.message }));
    req.write(payload);
    req.end();
  });
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: CORS_HEADERS };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS_HEADERS, body: 'Method Not Allowed' };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const { action, orderRef, accessToken } = body;

    // 1. Verify admin authorization from Supabase (NOT client-side)
    const admin = await verifyAdmin(accessToken);
    if (!admin) {
      return {
        statusCode: 403,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Admin authorization required.' })
      };
    }

    if (!orderRef) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Order reference is required.' })
      };
    }

    // 2. Fetch the order
    const order = await fetchOrder(orderRef);
    if (!order) {
      return {
        statusCode: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Order not found.' })
      };
    }

    const now = new Date().toISOString();

    // 3. Perform the requested action
    switch (action) {
      case 'mark-delivered': {
        const timeline = [...(order.timeline || []), {
          label: `Marked as Delivered by Admin (${admin.name})`,
          at: now.slice(0, 16).replace('T', ' ')
        }];
        await updateOrder(orderRef, {
          status: 'Confirmed by Buyer',
          timeline
        });
        return {
          statusCode: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, action: 'mark-delivered', orderRef })
        };
      }

      case 'send-dispatch': {
        const timeline = [...(order.timeline || []), {
          label: `Dispatch email sent by Admin (${admin.name})`,
          at: now.slice(0, 16).replace('T', ' ')
        }];
        await updateOrder(orderRef, {
          status: 'Out for Delivery',
          timeline
        });

        // Send dispatch email to buyer
        const buyerEmail = order.address?.email || order.buyer_email;
        if (buyerEmail) {
          const buyerName = order.address?.name || 'Customer';
          const town = order.address?.town || 'your location';
          const html = `<div style="font-family:system-ui;max-width:600px;margin:0 auto;padding:20px">
            <div style="background:#2563eb;color:#fff;padding:24px;border-radius:12px 12px 0 0;text-align:center">
              <h1 style="margin:0;font-size:22px">🚚 SokoShamba — Transport Dispatched!</h1>
              <p style="margin:4px 0 0;font-size:13px;color:#dbeafe">Order #${orderRef} is En Route</p>
            </div>
            <div style="padding:28px;background:#fff;border:1px solid #e2e8f0;border-radius:0 0 12px 12px">
              <h2 style="font-size:17px;color:#1e3a8a;margin-top:0">Hi ${buyerName},</h2>
              <p style="font-size:14px;line-height:1.6;color:#334155">
                Your fresh farm produce has been verified, collected from the farm depot, and transport is officially dispatched to <strong>${town}</strong>!
              </p>
              <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px;margin:18px 0;font-size:13px;color:#1e3a8a">
                <strong>📞 Delivery Arrival Notice:</strong><br>
                Please keep your phone on and reachable. SokoShamba logistics operations and your dedicated driver will call you upon arrival.
              </div>
              <div style="text-align:center">
                <a href="https://sokoshamba.co.ke/pages/order-details.html?id=${encodeURIComponent(orderRef)}" style="background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:700;display:inline-block;margin-top:18px">
                  📍 Track Driver & Delivery Status
                </a>
              </div>
            </div>
            <div style="text-align:center;padding:18px;font-size:12px;color:#94a3b8">
              SokoShamba by VirrTech · Support: virrtech@gmail.com · +254 740 793 959
            </div>
          </div>`;

          await sendEmail(buyerEmail, `🚚 SokoShamba: Order #${orderRef} Dispatched & En Route!`, html);
        }

        return {
          statusCode: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, action: 'send-dispatch', orderRef })
        };
      }

      case 'flag-dispute': {
        const timeline = [...(order.timeline || []), {
          label: `Flagged as Disputed by Admin (${admin.name}) — Escrow Locked`,
          at: now.slice(0, 16).replace('T', ' ')
        }];
        await updateOrder(orderRef, { status: 'Disputed', timeline });
        return {
          statusCode: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, action: 'flag-dispute', orderRef })
        };
      }

      case 'resolve-dispute': {
        const timeline = [...(order.timeline || []), {
          label: `Dispute resolved by Admin (${admin.name}) — Escrow Restored`,
          at: now.slice(0, 16).replace('T', ' ')
        }];
        await updateOrder(orderRef, { status: 'Payment Received', timeline });
        return {
          statusCode: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, action: 'resolve-dispute', orderRef })
        };
      }

      case 'mark-paid': {
        await updateOrder(orderRef, {
          payout_status: 'paid',
          payout_at: now,
          payout_by: admin.name
        });
        return {
          statusCode: 200,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, action: 'mark-paid', orderRef })
        };
      }

      default:
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: false, error: `Unknown action: ${action}` })
        };
    }

  } catch (err) {
    console.error('[admin-action] Error:', err);
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Server error.' })
    };
  }
};
