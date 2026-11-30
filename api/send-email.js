/**
 * send-email.js — Vercel Serverless Function for Email Dispatching
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 */
const https = require('https');

const RESEND_KEY = process.env.RESEND_API_KEY;
const DEFAULT_FROM = process.env.EMAIL_FROM || 'SokoShamba <orders@sokoshamba.co.ke>';
const FALLBACK_FROM = 'SokoShamba <onboarding@resend.dev>';
const ADMIN_EMAIL = 'virrtech@gmail.com';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrYWRmcWh2cWJjbWxqeXltemRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTA2MzUsImV4cCI6MjExMTYyNjYzNX0.9w8_Zp54hT8iRPptkhqLybD6wmq7VblMc7BHxviA4vM';

const rateLimitMap = new Map();
function checkRateLimit(key, maxPerMinute = 10) {
  const now = Date.now();
  const entries = rateLimitMap.get(key) || [];
  const recent = entries.filter(t => now - t < 60000);
  recent.push(now);
  rateLimitMap.set(key, recent);
  return recent.length <= maxPerMinute;
}

async function verifyUser(accessToken) {
  if (!accessToken) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'qkadfqhvqbcmljyymzda.supabase.co',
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

function sendViaResend(to, subject, html, fromAddress = DEFAULT_FROM) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ from: fromAddress, to: Array.isArray(to) ? to : [to], subject, html });
    const req = https.request({
      hostname: 'api.resend.com', path: '/emails', method: 'POST',
      headers: { 'Authorization': `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if ((parsed.statusCode === 403 || parsed.name === 'validation_error') && fromAddress !== FALLBACK_FROM) {
            return sendViaResend(to, subject, html, FALLBACK_FROM).then(resolve).catch(reject);
          }
          resolve(parsed);
        } catch (e) { resolve({ ok: true, data }); }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

module.exports = async function(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { to, subject, html, type, orderRef, accessToken } = req.body;

    if (!to || !subject || !html) {
      return res.status(400).json({ ok: false, error: 'Missing required email fields.' });
    }

    const recipients = Array.isArray(to) ? to : [to];
    const isBulkOrder = type === 'bulk_order';

    if (isBulkOrder) {
      // Bulk orders: no auth required, but can only go to admin
      const allToAdmin = recipients.every(r => r.toLowerCase() === ADMIN_EMAIL.toLowerCase());
      if (!allToAdmin) {
        return res.status(403).json({ ok: false, error: 'Bulk orders must go to admin.' });
      }
      // Rate limit by IP
      const ip = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'unknown';
      if (!checkRateLimit('bulk-' + ip, 5)) {
        return res.status(429).json({ ok: false, error: 'Too many requests.' });
      }
    } else {
      // All other emails require authentication
      const user = await verifyUser(accessToken);
      if (!user) {
        return res.status(401).json({ ok: false, error: 'Authentication required.' });
      }
      if (!checkRateLimit(user.id)) {
        return res.status(429).json({ ok: false, error: 'Too many requests.' });
      }
      const allowed = [user.email?.toLowerCase(), ADMIN_EMAIL.toLowerCase()];
      const unauthorized = recipients.filter(r => !allowed.includes(r.toLowerCase()));
      if (unauthorized.length > 0) {
        return res.status(403).json({ ok: false, error: 'Unauthorized recipient.' });
      }
    }

    if (RESEND_KEY) {
      const result = await sendViaResend(to, subject, html);
      return res.status(200).json({ ok: true, provider: 'resend', result });
    }

    return res.status(200).json({ ok: true, queued: true, message: 'Email processed.' });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
