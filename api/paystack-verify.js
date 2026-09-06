/**
 * paystack-verify.js — Vercel Serverless Function
 * SokoShamba by VirrTech
 */
const https = require('https');

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpaHNqZ2FxZnB6cmlnb2Z6ZnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4NDg5MTEsImV4cCI6MjEwMTQyNDkxMX0.DwdG_SDdhA5x_wflmKeuIhDoDtl6to539KydDnS3SH4';

async function verifyUser(accessToken) {
  if (!accessToken) return null;
  return new Promise((resolve) => {
    const req = https.request({
      hostname: 'wihsjgaqfpzrigofzfzb.supabase.co', path: '/auth/v1/user', method: 'GET',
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
      hostname: 'api.paystack.co', path: `/transaction/verify/${encodeURIComponent(reference)}`, method: 'GET',
      headers: { 'Authorization': `Bearer ${PAYSTACK_SECRET}`, 'Content-Type': 'application/json' }
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.end();
  });
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { reference, accessToken } = req.method === 'GET' ? req.query : req.body;

  const user = await verifyUser(accessToken);
  if (!user) return res.status(401).json({ ok: false, error: 'Authentication required.' });

  if (!reference) return res.status(400).json({ ok: false, message: 'Reference required.' });
  if (!PAYSTACK_SECRET) return res.status(500).json({ ok: false, error: 'Not configured.' });

  try {
    const result = await verifyTransaction(reference);
    return res.status(200).json({
      ok: result.status === true && result.data?.status === 'success',
      status: result.data?.status,
      amount: result.data?.amount ? result.data.amount / 100 : 0,
      currency: result.data?.currency,
      reference: result.data?.reference,
      gateway_response: result.data?.gateway_response,
      customer: result.data?.customer,
      paid_at: result.data?.paid_at,
      data: result.data
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
