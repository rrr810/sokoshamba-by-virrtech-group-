/**
 * paystack-verify.js — Netlify Serverless Function for Secure Paystack Transaction Verification
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * Verifies transaction reference securely with Paystack API using secret key.
 * Requires authentication to prevent unauthorized transaction probing.
 */
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ZeIqM3vP7ZLrZ7hup-L41Q_8b7n6c9k';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

async function verifyUser(accessToken) {
  if (!accessToken) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: '/auth/v1/user',
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'apikey': SUPABASE_ANON_KEY }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { const j = JSON.parse(data); resolve(j.id ? { id: j.id, email: j.email } : null); }
        catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function verifyTransaction(reference) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.paystack.co',
      path: `/transaction/verify/${encodeURIComponent(reference)}`,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${PAYSTACK_SECRET}`,
        'Content-Type': 'application/json'
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: CORS_HEADERS };
  }

  // Accept both GET and POST, but require auth
  const body = event.body ? JSON.parse(event.body) : {};
  const params = event.queryStringParameters || {};
  const reference = params.reference || body.reference;
  const accessToken = params.accessToken || body.accessToken;

  // Verify authentication
  const user = await verifyUser(accessToken);
  if (!user) {
    return {
      statusCode: 401,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Authentication required.' })
    };
  }

  if (!reference) {
    return {
      statusCode: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, message: 'Transaction reference is required.' })
    };
  }

  if (!PAYSTACK_SECRET) {
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: 'Payment verification not configured.' })
    };
  }

  try {
    const result = await verifyTransaction(reference);
    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: result.status === true && result.data?.status === 'success',
        status: result.data?.status,
        amount: result.data?.amount ? result.data.amount / 100 : 0,
        currency: result.data?.currency,
        reference: result.data?.reference,
        gateway_response: result.data?.gateway_response,
        customer: result.data?.customer,
        paid_at: result.data?.paid_at,
        data: result.data
      })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
