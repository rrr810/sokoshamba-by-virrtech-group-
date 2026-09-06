/**
 * send-email.js — Netlify Serverless Function for Email Dispatching
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * SECURITY: Requires valid Supabase JWT token.
 * Only allows sending to: the authenticated user's own email, or admin email.
 * Rate limited to prevent abuse.
 */
const https = require('https');

const RESEND_KEY = process.env.RESEND_API_KEY;
const DEFAULT_FROM = process.env.EMAIL_FROM || 'SokoShamba <orders@sokoshamba.co.ke>';
const FALLBACK_FROM = 'SokoShamba <onboarding@resend.dev>';
const ADMIN_EMAIL = 'virrtech@gmail.com';
const SUPABASE_URL = 'https://kilwyaeizxyliiklozfj.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_ZeIqM3vP7ZLrZ7hup-L41Q_8b7n6c9k';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// Simple in-memory rate limiter (resets on cold start)
const rateLimitMap = new Map();
function checkRateLimit(key, maxPerMinute = 5) {
  const now = Date.now();
  const windowMs = 60000;
  const entries = rateLimitMap.get(key) || [];
  const recent = entries.filter(t => now - t < windowMs);
  recent.push(now);
  rateLimitMap.set(key, recent);
  return recent.length <= maxPerMinute;
}

// Verify Supabase JWT token
async function verifyUser(accessToken) {
  if (!accessToken) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'kilwyaeizxyliiklozfj.supabase.co',
      path: '/auth/v1/user',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'apikey': SUPABASE_ANON_KEY
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json.id ? { id: json.id, email: json.email } : null);
        } catch (_) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.end();
  });
}

function sendViaResend(to, subject, html, fromAddress = DEFAULT_FROM) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      from: fromAddress,
      to: Array.isArray(to) ? to : [to],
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
        try {
          const parsed = JSON.parse(data);
          if (parsed.statusCode === 403 || parsed.name === 'validation_error' || (parsed.message && parsed.message.includes('not verified'))) {
            if (fromAddress !== FALLBACK_FROM) {
              console.log('[send-email] Custom domain issue, retrying with fallback...');
              return sendViaResend(to, subject, html, FALLBACK_FROM).then(resolve).catch(reject);
            }
          }
          resolve(parsed);
        } catch (e) {
          resolve({ ok: true, data });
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
    const { to, subject, html, type, orderRef, accessToken } = body;

    // 1. Verify authentication
    const user = await verifyUser(accessToken);
    if (!user) {
      return {
        statusCode: 401,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Authentication required.' })
      };
    }

    // 2. Rate limit per user
    if (!checkRateLimit(user.id, 10)) {
      return {
        statusCode: 429,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Too many requests. Please wait a moment.' })
      };
    }

    // 3. Validate required fields
    if (!to || !subject || !html) {
      return {
        statusCode: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'Missing required email fields (to, subject, html).' })
      };
    }

    // 4. Security: Only allow sending to the user's own email or admin email
    const allowedRecipients = [
      user.email?.toLowerCase(),
      ADMIN_EMAIL.toLowerCase()
    ];
    const recipientList = Array.isArray(to) ? to : [to];
    const unauthorized = recipientList.filter(r => !allowedRecipients.includes(r.toLowerCase()));

    if (unauthorized.length > 0) {
      console.warn(`[send-email] User ${user.email} tried to send to unauthorized: ${unauthorized.join(', ')}`);
      return {
        statusCode: 403,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: false, error: 'You can only send emails to your own address.' })
      };
    }

    console.log(`[send-email] Dispatched ${type || 'email'} for Order ${orderRef} to ${to} by ${user.email}`);

    if (RESEND_KEY) {
      const result = await sendViaResend(to, subject, html);
      return {
        statusCode: 200,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ok: true, provider: 'resend', result })
      };
    }

    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        queued: true,
        to,
        subject,
        message: 'Email processed (no API key configured).'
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
