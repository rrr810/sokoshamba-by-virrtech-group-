/**
 * send-email.js — Vercel Serverless Function for Email Dispatching
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 */
const https = require('https');

const RESEND_KEY = process.env.RESEND_API_KEY;
const DEFAULT_FROM = process.env.EMAIL_FROM || 'SokoShamba <orders@sokoshamba.co.ke>';
const FALLBACK_FROM = 'SokoShamba <onboarding@resend.dev>';
const ADMIN_EMAIL = 'virrtech@gmail.com';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_HOST = (process.env.SUPABASE_URL || 'https://qkadfqhvqbcmljyymzda.supabase.co')
  .replace(/^https?:\/\//, '').replace(/\/+$/, '');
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

// Builds a Supabase password-recovery link with the service role and mails it via Resend.
// Supabase's built-in mailer is rate limited (a few messages per hour) and silently
// drops requests once exhausted, so password resets go through our own sender.
function supabaseAdmin(path, method, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = https.request({
      hostname: SUPABASE_HOST, path, method,
      headers: {
        'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}`,
        'Content-Type': 'application/json',
        ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {})
      }
    }, (res) => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => {
        try { resolve(data ? JSON.parse(data) : {}); } catch (_) { resolve({ raw: data }); }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function resetEmailHtml(link, email) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f7f4;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
  <table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8e2">
    <tr><td style="background:#14532d;padding:22px 26px;color:#ffffff">
      <div style="font-size:19px;font-weight:700">SokoShamba</div>
      <div style="font-size:11px;letter-spacing:.14em;color:#bbf7d0;text-transform:uppercase">By VirrTech</div>
    </td></tr>
    <tr><td style="padding:26px">
      <h1 style="margin:0 0 10px;font-size:19px;color:#14532d">Reset your password</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6">
        We received a request to reset the password for <strong>${email}</strong>.
        Tap the button below to choose a new password. The link expires in one hour.
      </p>
      <p style="margin:0 0 22px">
        <a href="${link}" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;
           padding:13px 22px;border-radius:10px;font-weight:700;font-size:14px">Choose a new password</a>
      </p>
      <p style="margin:0 0 8px;font-size:12.5px;color:#475569">If the button does not work, paste this link into your browser:</p>
      <p style="margin:0 0 20px;font-size:12px;word-break:break-all;color:#0f766e">${link}</p>
      <p style="margin:0;font-size:12.5px;color:#64748b">
        If you did not request this, you can ignore this email — your password stays unchanged.
        Need help? Email virrtech@gmail.com or call +254 740 793 959.
      </p>
    </td></tr>
    <tr><td style="padding:16px 26px;background:#f8faf8;border-top:1px solid #eef2ee;font-size:11.5px;color:#64748b">
      SokoShamba by VirrTech · Kenya · sokoshamba.co.ke
    </td></tr>
  </table></body></html>`;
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

    // Public password reset: no session exists yet, so authorise by rate limit only.
    if (type === 'password_reset') {
      const target = String(to || '').trim().toLowerCase();
      if (!target || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(target)) {
        return res.status(400).json({ ok: false, error: 'A valid email address is required.' });
      }
      const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
      if (!checkRateLimit('reset:' + target, 3) || !checkRateLimit('reset-ip:' + ip, 6)) {
        return res.status(429).json({ ok: false, error: 'Too many reset requests. Try again in a few minutes.' });
      }
      if (!SERVICE_KEY || !RESEND_KEY) {
        return res.status(500).json({ ok: false, error: 'Email service not configured.' });
      }

      const site = req.headers.origin && /sokoshamba\.co\.ke$/.test(req.headers.origin)
        ? req.headers.origin
        : 'https://sokoshamba.co.ke';

      const gen = await supabaseAdmin('/auth/v1/admin/generate_link', 'POST', {
        type: 'recovery',
        email: target,
        redirect_to: `${site}/pages/reset-password.html`
      });

      // Prefer a token_hash link on our own domain: Supabase's action_link bounces
      // through /auth/v1/verify and lands on the site root without the session.
      const hashed = gen?.hashed_token;
      const link = hashed
        ? `${site}/pages/reset-password.html?token_hash=${encodeURIComponent(hashed)}&type=recovery`
        : (gen?.action_link || gen?.properties?.action_link);

      // Never reveal whether the address exists.
      if (!link) {
        console.warn('[password_reset] no link generated for', target, gen?.msg || gen?.error_description || '');
        return res.status(200).json({ ok: true, sent: false });
      }

      const mailed = await sendViaResend(
        target,
        'Reset your SokoShamba password',
        resetEmailHtml(link, target)
      );
      return res.status(200).json({ ok: true, sent: true, provider: 'resend', result: mailed });
    }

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
