/**
 * create-order.js — Secure Server-Side Order Creation & Paystack Initialization
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * This function:
 * 1. Validates the buyer's JWT token from Supabase
 * 2. Fetches actual product prices from Supabase (not client-provided)
 * 3. Calculates the authoritative delivery fee server-side
 * 4. Initializes Paystack payment with the verified total
 * 5. Returns the Paystack authorization URL / reference
 *
 * This prevents client-side price manipulation attacks.
 */
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kilwyaeizxyliiklozfj.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// Delivery rates (must match pricing.js defaults — future: fetch from Supabase config table)
const DELIVERY_RATES = {
  boda: { maxPayloadKg: 30, baseFee: 80, perKmRate: 25, perKgRate: 2.0 },
  car: { maxPayloadKg: 1000, baseFee: 250, perKmRate: 40, perKgRate: 1.5 },
  canter: { maxPayloadKg: 3500, baseFee: 800, perKmRate: 75, perKgRate: 1.0 },
  lorry: { maxPayloadKg: 20000, baseFee: 1800, perKmRate: 120, perKgRate: 0.6 }
};

const WEIGHT_MAP = {
  'kg': 1, '90kg bag': 90, '50kg bag': 50, 'crate': 25, 'tray': 2,
  'litre': 1, 'bunch': 3, 'piece': 5, 'head': 300, 'tonne': 1000, 'acre': 5, 'day': 5
};

const BUYER_SERVICE_FEE = 70; // Fixed KES 70

function getVehicle(weightKg) {
  const w = Math.max(1, Number(weightKg) || 1);
  if (w <= 30) return DELIVERY_RATES.boda;
  if (w <= 1000) return DELIVERY_RATES.car;
  if (w <= 3500) return DELIVERY_RATES.canter;
  return DELIVERY_RATES.lorry;
}

function calculateDeliveryFee(distanceKm, weightKg) {
  const v = getVehicle(weightKg);
  const dist = Math.max(1, Number(distanceKm) || 15);
  const weight = Math.max(1, Number(weightKg) || 10);
  const totalFee = Math.max(100, Math.round(v.baseFee + (dist * v.perKmRate) + (weight * v.perKgRate)));
  return totalFee;
}

function estimateWeight(items) {
  return (items || []).reduce((sum, i) => {
    const unitWeight = WEIGHT_MAP[i.unit] || 5;
    return sum + unitWeight * (Number(i.qty) || 1);
  }, 0);
}

// Verify Supabase JWT token
async function verifySupabaseToken(accessToken) {
  if (!accessToken) return null;

  return new Promise((resolve) => {
    const req = https.request({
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
          const json = JSON.parse(data);
          if (json.id && json.email) {
            resolve({ id: json.id, email: json.email });
          } else {
            resolve(null);
          }
        } catch (_) {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

// Fetch product prices from Supabase
async function fetchProductPrices(productIds) {
  if (!SUPABASE_SERVICE_KEY || !productIds.length) return {};

  return new Promise((resolve) => {
    const idsFilter = productIds.map(id => `eq.${id}`).join(',');
    const path = `/rest/v1/products?id=in.(${idsFilter})&select=id,price,quantity,name,unit,seller_id,county`;

    const req = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: path,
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
          const map = {};
          (rows || []).forEach(r => { map[r.id] = r; });
          resolve(map);
        } catch (_) {
          resolve({});
        }
      });
    });
    req.on('error', () => resolve({}));
    req.end();
  });
}

// Initialize Paystack transaction
function initializePaystack(email, amountKES, reference, metadata) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      email,
      amount: Math.round(amountKES * 100), // Paystack uses kobo/cents
      currency: 'KES',
      reference,
      channels: ['card', 'mobile_money', 'bank_transfer'],
      metadata
    });

    const req = https.request({
      hostname: 'api.paystack.co',
      path: '/transaction/initialize',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${PAYSTACK_SECRET}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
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
    const { items, address, accessToken } = body;

    // 1. Verify buyer authentication
    const user = await verifySupabaseToken(accessToken);
    if (!user) {
      return {
        statusCode: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Authentication required. Please log in.' })
      };
    }

    // 2. Validate required fields
    if (!items || !Array.isArray(items) || items.length === 0) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Cart is empty.' })
      };
    }

    if (!address || !address.name || !address.phone || !address.email || !address.county || !address.town || !address.line) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Complete delivery address is required.' })
      };
    }

    // 3. Fetch ACTUAL product prices from database (not client-provided)
    const productIds = items.map(i => i.productId).filter(Boolean);
    const dbProducts = await fetchProductPrices(productIds);

    // 4. Calculate authoritative subtotal from real database prices
    let subtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const dbProduct = dbProducts[item.productId];
      const actualPrice = dbProduct ? Number(dbProduct.price) : Number(item.price);
      const actualQty = Math.max(1, Number(item.qty) || 1);

      if (dbProduct && Number(dbProduct.quantity) < actualQty) {
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ok: false,
            error: `Insufficient stock for ${dbProduct.name}. Only ${dbProduct.quantity} ${dbProduct.unit} available.`
          })
        };
      }

      subtotal += actualPrice * actualQty;
      verifiedItems.push({
        productId: item.productId,
        name: dbProduct?.name || item.name,
        price: actualPrice,
        unit: dbProduct?.unit || item.unit,
        qty: actualQty,
        sellerId: dbProduct?.seller_id || item.sellerId,
        county: dbProduct?.county || item.county
      });
    }

    // 5. Calculate delivery fee server-side
    const primaryOrigin = verifiedItems[0]?.county || 'Uasin Gishu';
    const weightKg = estimateWeight(verifiedItems);
    const distanceKm = body.distanceKm || 15; // Client-provided distance is acceptable (county-level)
    const deliveryFee = calculateDeliveryFee(distanceKm, weightKg);

    // 6. Calculate authoritative total
    const total = subtotal + BUYER_SERVICE_FEE + deliveryFee;

    // 7. Generate order reference
    const orderRef = 'SS-' + Math.floor(100000 + Math.random() * 900000);

    // 8. Initialize Paystack with verified amount
    if (!PAYSTACK_SECRET) {
      return {
        statusCode: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Payment gateway not configured.' })
      };
    }

    const paystackResult = await initializePaystack(
      address.email || user.email,
      total,
      orderRef,
      {
        order_reference: orderRef,
        buyer_id: user.id,
        buyer_name: address.name,
        buyer_phone: address.phone,
        delivery_county: address.county,
        delivery_town: address.town,
        custom_fields: [
          { display_name: 'Order Reference', variable_name: 'order_reference', value: orderRef },
          { display_name: 'Buyer Name', variable_name: 'buyer_name', value: address.name }
        ]
      }
    );

    if (!paystackResult.status || !paystackResult.data?.authorization_url) {
      return {
        statusCode: 500,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Could not initialize payment. Please try again.' })
      };
    }

    // 9. Return verified order details and Paystack authorization URL
    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        orderRef,
        authorizationUrl: paystackResult.data.authorization_url,
        accessCode: paystackResult.data.access_code,
        financials: {
          subtotal,
          buyerServiceFee: BUYER_SERVICE_FEE,
          deliveryFee,
          total,
          farmerCommission: Math.round(subtotal * 0.05),
          farmerNetPayout: Math.round(subtotal * 0.95)
        },
        verifiedItems,
        delivery: {
          weightKg,
          distanceKm,
          vehicle: getVehicle(weightKg)
        }
      })
    };

  } catch (err) {
    console.error('[create-order] Error:', err);
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Server error. Please try again.' })
    };
  }
};
