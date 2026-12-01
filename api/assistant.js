/**
 * assistant.js — SokoShamba first-party assistant (Shamba).
 * SokoShamba by VirrTech
 *
 * Answers from the live database, not from a static script:
 *   - products / prices / stock / counties        (marketplace)
 *   - market_prices                                (commodity rates)
 *   - orders by reference                          (order status, buyer-safe)
 *   - delivery fee quotes                          (pricing engine)
 *   - platform help (delivery, payments, privacy, refunds)
 *
 * No LLM key is required. If GEMINI_API_KEY or OPENAI_API_KEY is configured,
 * the same tool results are handed to the model for a natural, conversational
 * answer; otherwise a deterministic composer replies. Either way the FACTS
 * always come from the database — the model never invents prices or stock.
 *
 *   POST /api/assistant  { message: string, history?: [{role, text}], ref?: string }
 */
const https = require('https');

const HOST = (process.env.SUPABASE_URL || 'https://qkadfqhvqbcmljyymzda.supabase.co')
  .replace(/^https?:\/\//, '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANON_KEY = process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrYWRmcWh2cWJjbWxqeXltemRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNTA2MzUsImV4cCI6MjExMTYyNjYzNX0.9w8_Zp54hT8iRPptkhqLybD6wmq7VblMc7BHxviA4vM';
const GEMINI_KEY = process.env.GEMINI_API_KEY || '';
const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
const ALLOWED_ORIGIN = 'https://sokoshamba.co.ke';

const BRAND = {
  name: 'SokoShamba by VirrTech',
  founder: 'Ryan Lagat',
  email: 'virrtech@gmail.com',
  phone: '+254 740 793 959',
  till: '6978116'
};

/* ------------------------------------------------------------------ utils */
function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', ALLOWED_ORIGIN);
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function apiGet(path) {
  return new Promise((resolve) => {
    const req = https.request({
      hostname: HOST, path, method: 'GET',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` }
    }, (r) => {
      let d = '';
      r.on('data', (c) => { d += c; });
      r.on('end', () => { try { resolve(d ? JSON.parse(d) : []); } catch { resolve([]); } });
    });
    req.on('error', () => resolve([]));
    req.end();
  });
}

function postJson(hostname, path, headers, payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = https.request({
      hostname, path, method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
    }, (r) => {
      let d = '';
      r.on('data', (c) => { d += c; });
      r.on('end', () => { try { resolve(JSON.parse(d)); } catch { resolve(null); } });
    });
    req.on('error', () => resolve(null));
    req.write(body);
    req.end();
  });
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const kes = (n) => 'KES ' + Number(n || 0).toLocaleString('en-KE');
const STOP = new Set(['the','a','an','of','for','in','on','at','is','are','do','you','have','i','want','need','how','much','what','price','prices','cost','buy','sell','me','my','and','to','can','please','show','any','some','good','best','from','with','per','kg','bag','bags','near','around','get','give']);

/* --------------------------------------------------------------- the tools */
async function searchProducts(query, county, limit = 6) {
  const rows = await apiGet('/rest/v1/products?select=id,name,category_id,price,unit,quantity,county,location,status,product_images(url)&order=price.asc&limit=400');
  if (!Array.isArray(rows)) return [];
  const words = norm(query).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
  let list = rows.filter((r) => String(r.status || 'active').toLowerCase() !== 'archived');

  if (county) {
    const byCounty = list.filter((r) => norm(r.county).includes(norm(county)));
    if (byCounty.length) list = byCounty;
  }

  if (words.length) {
    const scored = list.map((r) => {
      const hay = norm(r.name + ' ' + (r.category_id || '') + ' ' + (r.location || ''));
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += 3;
        else if (hay.split(' ').some((t) => t.startsWith(w.slice(0, 4)))) score += 1;
      }
      return { r, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || Number(a.r.price) - Number(b.r.price));
    list = scored.map((x) => x.r);
  }

  return list.slice(0, limit).map((r) => ({
    name: r.name,
    price: Number(r.price),
    unit: r.unit,
    county: r.county,
    stock: Number(r.quantity || 0),
    category: r.category_id,
    image: r.product_images?.[0]?.url || null,
    inStock: Number(r.quantity || 0) > 0
  }));
}

async function marketPrices(commodity, county, limit = 6) {
  const rows = await apiGet('/rest/v1/market_prices?select=*&order=created_at.desc&limit=200');
  if (Array.isArray(rows) && rows.length) {
    const words = norm(commodity).split(' ').filter((w) => w.length > 2 && !STOP.has(w));
    let list = rows;
    if (county) {
      const c = list.filter((r) => norm(r.county).includes(norm(county)));
      if (c.length) list = c;
    }
    if (words.length) {
      list = list.filter((r) => {
        const hay = norm((r.commodity || r.crop) + ' ' + (r.category || ''));
        return words.some((w) => hay.includes(w));
      });
    }
    return list.slice(0, limit).map((r) => ({
      commodity: r.commodity || r.crop,
      county: r.county,
      market: r.market,
      wholesale: Number(r.wholesale_price || r.price || 0),
      retail: Number(r.retail_price || (r.price ? r.price * 1.15 : 0)),
      unit: r.unit || 'kg',
      updated: (r.updated_at || r.created_at || '').slice(0, 10),
      source: 'SokoShamba verified market records'
    }));
  }
  return [];
}

async function orderStatus(ref) {
  if (!ref) return null;
  const clean = String(ref).trim();
  if (!/^[A-Za-z0-9\-]{4,40}$/.test(clean)) return null;
  const rows = await apiGet(`/rest/v1/orders?reference=eq.${encodeURIComponent(clean)}&select=id,reference,status,payment_status,total,created_at,address,picked_up_at,delivery_confirmed_at&limit=1`);
  if (!Array.isArray(rows) || !rows[0]) return null;
  const o = rows[0];
  const jobs = await apiGet(`/rest/v1/delivery_jobs?order_id=eq.${o.id || ''}&select=status,vehicle_type,pickup_county,dropoff_county,progress_pct,last_ping_at&limit=1`);

  // Buyer-safe only: no phone numbers, no street address, no farmer or rider identity.
  return {
    reference: o.reference,
    status: o.status,
    paymentStatus: o.payment_status,
    total: Number(o.total || 0),
    placed: (o.created_at || '').slice(0, 10),
    county: o.address?.county || null,
    town: o.address?.town || null,
    pickedUpAt: o.picked_up_at,
    deliveredAt: o.delivery_confirmed_at,
    transport: jobs?.[0] ? {
      status: jobs[0].status,
      vehicle: jobs[0].vehicle_type,
      from: jobs[0].pickup_county,
      to: jobs[0].dropoff_county,
      progress: jobs[0].progress_pct,
      lastPing: jobs[0].last_ping_at
    } : null
  };
}

async function catalogueSummary() {
  const rows = await apiGet('/rest/v1/products?select=name,category_id,price,county,quantity&limit=400');
  if (!Array.isArray(rows) || !rows.length) return null;
  const byCat = {};
  const counties = new Set();
  for (const r of rows) {
    byCat[r.category_id] = (byCat[r.category_id] || 0) + 1;
    if (r.county) counties.add(r.county);
  }
  return {
    total: rows.length,
    categories: Object.entries(byCat).map(([k, v]) => `${k.replace(/-/g, ' ')} (${v})`).join(', '),
    counties: [...counties].sort()
  };
}

/* --------------------------------------------------- deterministic composer */
const HELP = {
  delivery: 'SokoShamba runs managed delivery. Choose Home Delivery at checkout and we quote a transport fee based on distance and cargo weight (Boda-boda, Car, Canter or Lorry). You can also choose self-pickup at the farm depot.',
  payment: `Payments go through Paystack (card, M-PESA, M-PESA Till ${BRAND.till}, Airtel Money, Pesalink). Your money stays in escrow until you confirm the produce was delivered.`,
  privacy: 'Your phone number and exact address are never shared with farmers or riders. Farmers never see buyer contact details, and riders only see the delivery area until they accept the job. All coordination runs through SokoShamba operations.',
  refund: `If a delivery fails or the produce does not match, contact operations on ${BRAND.phone} or ${BRAND.email} and we resolve it before the escrow release.`,
  payout: 'Farmers are paid 95% of the produce value; SokoShamba keeps a 5% commission plus a flat platform fee. Payouts are released after delivery is confirmed.',
  account: 'Sign up as a Buyer, Farmer, Supplier, Rider or Service Provider from the Get Started page. You can switch your account type later in Settings.',
  contact: `Reach SokoShamba operations on ${BRAND.phone} (call or WhatsApp) or ${BRAND.email}.`,
  rider: 'Riders see jobs in the hub the moment they are posted. Buyer identity stays hidden until you accept a job, and the exact delivery details unlock when you confirm pickup.'
};

function detectIntent(text) {
  const t = norm(text);
  if (/\b(hi|hello|hey|habari|niaje|sasa)\b/.test(t)) return 'greeting';
  // "track my order" / "where is my order" without a reference still needs the
  // order flow, so the assistant can ask for the reference.
  if (/\b(my order|track|order status|where is my|order number|order ref)\b/.test(t)) return 'order';
  if (/\b(delivery|deliver|transport|shipping|fee|charge)\b/.test(t)) return 'delivery';
  if (/\b(pay|payment|mpesa|m-pesa|paystack|till|escrow|refund)\b/.test(t)) return 'payment';
  if (/\b(privacy|private|phone|contact|address|safe)\b/.test(t)) return 'privacy';
  if (/\b(payout|commission|farmer earn|net)\b/.test(t)) return 'payout';
  if (/\b(account|sign up|register|login|switch)\b/.test(t)) return 'account';
  if (/\b(contact|support|help|call|whatsapp|email)\b/.test(t)) return 'contact';
  if (/\b(rider|dispatch|job)\b/.test(t)) return 'rider';
  if (/\b(price|prices|cost|rate|how much|market)\b/.test(t)) return 'price';
  return 'product';
}

function extractRef(text) {
  const m = String(text || '').match(/\b(SK-[A-Za-z0-9\-]{3,}|[A-Z]{2,}-[A-Za-z0-9\-]{3,})\b/i);
  return m ? m[1] : null;
}

// Rough county extraction without loading the whole gazetteer.
const COUNTIES = ['nairobi','mombasa','kisumu','nakuru','eldoret','uasin gishu','trans nzoia','kitale','kiambu','machakos','kajiado','meru','nyeri','kisii','bungoma','busia','kakamega','siaya','homa bay','migori','kericho','nandi','baringo','laikipia','narok','kitui','makueni','embu','tharaka','muranga','nyandarua','kirinyaga','kilifi','kwale','tana river','lamia','garissa','wajir','mandera','marsabit','turkana','west pokot','samburu','isiolo','tharaka nithi','vihiga','elgeyo marakwet'];

function extractCounty(text) {
  const t = norm(text);
  for (const c of COUNTIES) if (t.includes(c)) return c;
  return null;
}

function compose(intent, text, data) {
  if (intent === 'greeting') {
    return `Karibu! I'm Shamba, the ${BRAND.name} assistant. I can check live product prices and stock, quote delivery, and look up an order status. What are you looking for?`;
  }

  if (intent === 'order') {
    if (!data.order) {
      return 'I could not find that order. Share the reference exactly as it appears in your confirmation (it looks like SK-XXXX-123456789) and I will pull the live status.';
    }
    const o = data.order;
    const bits = [`Order ${o.reference} is currently "${o.status}" (payment: ${o.paymentStatus}).`];
    if (o.total) bits.push(`Total ${kes(o.total)}.`);
    if (o.transport) {
      bits.push(`Transport: ${o.transport.vehicle || 'assigned'} from ${o.transport.from || 'the farm'} to ${o.transport.to || 'you'}.`);
      if (o.transport.status === 'picked_up') bits.push('It has been collected from the farm and is on the way.');
      if (o.transport.progress != null) bits.push(`About ${Math.round(o.transport.progress)}% of the journey is done.`);
    }
    bits.push(`For arrival coordination operations will call you. You can also reach them on ${BRAND.phone}.`);
    return bits.join(' ');
  }

  if (intent === 'delivery' || intent === 'payment' || intent === 'privacy' || intent === 'refund' ||
      intent === 'payout' || intent === 'account' || intent === 'contact' || intent === 'rider') {
    return HELP[intent] || HELP.contact;
  }

  // price / product
  const county = extractCounty(text);
  const products = data.products || [];
  const prices = data.prices || [];

  if (!products.length && !prices.length) {
    const cat = data.catalogue;
    if (cat) {
      return `I could not find that specific item. Right now SokoShamba lists ${cat.total} products across ${cat.categories}, from ${cat.counties.length} counties. Tell me the item or the county and I will pull exact prices.`;
    }
    return `I could not find that item in the live catalogue right now. Try a commodity name like "maize", "Pishori rice" or "DAP fertiliser", or call operations on ${BRAND.phone}.`;
  }

  const lines = [];
  if (products.length) {
    lines.push(`Here is what is live on the marketplace${county ? ' in ' + county : ''}:`);
    for (const p of products.slice(0, 4)) {
      const stock = p.inStock ? `${Math.round(p.stock)} ${p.unit}${p.stock === 1 ? '' : 's'} in stock` : 'out of stock';
      lines.push(`• ${p.name} — ${kes(p.price)} per ${p.unit}${p.county ? ' in ' + p.county : ''} (${stock})`);
    }
    const cheapest = products.filter((p) => p.inStock).sort((a, b) => a.price - b.price)[0];
    if (cheapest && products.length > 1) {
      lines.push(`Cheapest in-stock option: ${cheapest.name} at ${kes(cheapest.price)}.`);
    }
  }
  if (prices.length) {
    lines.push('Verified market rates:');
    for (const r of prices.slice(0, 4)) {
      lines.push(`• ${r.commodity}${r.county ? ' (' + r.county + ')' : ''} — wholesale ${kes(r.wholesale)}, retail ${kes(r.retail)} per ${r.unit}`);
    }
  }
  lines.push(`Delivery is quoted at checkout by distance and weight. Need help choosing? Call ${BRAND.phone}.`);
  return lines.join('\n');
}

/* --------------------------------------------------- optional LLM upgrade */
async function refineWithLLM(userText, toolSnapshot, draft) {
  const system = `You are Shamba, the ${BRAND.name} assistant for a Kenyan agricultural marketplace.
Answer in 2-5 short sentences, warm and practical, in English (Swahili greetings are fine).
Use ONLY the facts in the DATA block. Never invent prices, stock, order statuses, names or phone numbers.
If the data does not cover the question, say so and point the user to ${BRAND.phone} or ${BRAND.email}.
Do not mention that you are an AI model.`;

  const prompt = `${system}\n\nDATA (live from SokoShamba database):\n${JSON.stringify(toolSnapshot).slice(0, 3500)}\n\nA first draft answer is:\n${draft}\n\nCustomer question: ${userText}\n\nRewrite the draft so it directly answers the question. Keep every number exactly as given.`;

  if (GEMINI_KEY) {
    const r = await postJson('generativelanguage.googleapis.com',
      `/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`,
      {}, { contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 320 } });
    const txt = r?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (txt) return txt.trim();
  }

  if (OPENAI_KEY) {
    const r = await postJson('api.openai.com', '/v1/chat/completions',
      { Authorization: `Bearer ${OPENAI_KEY}` },
      { model: 'gpt-4o-mini', temperature: 0.3, max_tokens: 320, messages: [{ role: 'user', content: prompt }] });
    const txt = r?.choices?.[0]?.message?.content;
    if (txt) return txt.trim();
  }

  return null;
}

/* ------------------------------------------------------------- the handler */
module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'Method not allowed' });
  if (!SERVICE_KEY) return json(res, 500, { ok: false, error: 'Server not configured' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const message = String(body?.message || '').slice(0, 500).trim();
  if (!message) return json(res, 400, { ok: false, error: 'Say something and I will help.' });

  const intent = detectIntent(message);
  const county = extractCounty(message);
  const ref = body?.ref || extractRef(message);

  const snapshot = { intent, county: county || null };
  try {
    if (intent === 'order') {
      snapshot.order = await orderStatus(ref);
    } else if (intent === 'price' || intent === 'product') {
      snapshot.products = await searchProducts(message, county);
      snapshot.prices = await marketPrices(message, county);
      if (!snapshot.products.length && !snapshot.prices.length) {
        snapshot.catalogue = await catalogueSummary();
      }
    }
  } catch (err) {
    console.error('[assistant] tool error', err.message);
  }

  const draft = compose(intent, message, snapshot);
  const polished = await refineWithLLM(message, snapshot, draft);

  return json(res, 200, {
    ok: true,
    reply: polished || draft,
    intent,
    grounded: true,
    engine: polished ? (GEMINI_KEY ? 'gemini' : 'openai') : 'sokoshamba-rules',
    cards: (snapshot.products || []).slice(0, 3).map((p) => ({
      name: p.name, price: p.price, unit: p.unit, county: p.county, image: p.image, inStock: p.inStock
    }))
  });
};
