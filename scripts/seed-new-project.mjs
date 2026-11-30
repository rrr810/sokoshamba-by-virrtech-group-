/**
 * seed-new-project.mjs — seeds the SokoShamba Supabase project
 * Usage: node scripts/seed-new-project.mjs
 * Uses SUPABASE_SERVICE_KEY from env or the fallback below.
 */
const URL = 'https://qkadfqhvqbcmljyymzda.supabase.co';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFrYWRmcWh2cWJjbWxqeXltemRhIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5NjA1MDYzNSwiZXhwIjoyMTExNjI2NjM1fQ.dcjCgWIIJ74yWiiWtpqhz9EJJ5ll261ly4pG4Ldp82g';

const H = {
  'apikey': SERVICE_KEY,
  'Authorization': `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json'
};

async function rest(path, method = 'GET', body, prefer) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    method,
    headers: prefer ? { ...H, Prefer: prefer } : H,
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 400)}`);
  return json;
}

const FARMERS = [
  { full_name: 'Rift Valley Grain Cooperative', email: 'riftvalley.grain@example.co.ke', phone: '+254711000101', county: 'Uasin Gishu', location: 'Eldoret' },
  { full_name: 'Mwea Rice Growers', email: 'mwea.rice@example.co.ke', phone: '+254711000102', county: 'Mwea', location: 'Mwea' },
  { full_name: 'Nyandarua Highland Farms', email: 'nyandarua.farms@example.co.ke', phone: '+254711000103', county: 'Nyandarua', location: 'Ol Kalou' },
  { full_name: 'Kiambu Fresh Produce', email: 'kiambu.fresh@example.co.ke', phone: '+254711000104', county: 'Kiambu', location: 'Kiambu' },
  { full_name: 'Machakos Fruit Growers', email: 'machakos.fruit@example.co.ke', phone: '+254711000105', county: 'Machakos', location: 'Machakos' },
  { full_name: 'Nakuru Livestock Centre', email: 'nakuru.livestock@example.co.ke', phone: '+254711000106', county: 'Nakuru', location: 'Nakuru' },
  { full_name: 'Limuru Poultry Farm', email: 'limuru.poultry@example.co.ke', phone: '+254711000107', county: 'Kiambu', location: 'Limuru' },
  { full_name: 'Meru Highlands Produce', email: 'meru.produce@example.co.ke', phone: '+254711000108', county: 'Meru', location: 'Meru' }
];

// category -> farmer index
const CAT_FARMER = {
  cereals: 0, vegetables: 2, fruits: 4, livestock: 5, poultry: 6,
  dairy: 5, 'animal-feed': 0, fertilizer: 3, seeds: 3, 'farm-equipment': 3
};

const IMAGES = {
  cereals: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=800&q=70',
  vegetables: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=70',
  fruits: 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=800&q=70',
  livestock: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=800&q=70',
  poultry: 'https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=800&q=70',
  dairy: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?auto=format&fit=crop&w=800&q=70',
  'animal-feed': 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=70',
  fertilizer: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=800&q=70',
  seeds: 'https://images.unsplash.com/photo-1466692476868-aef1dfb1e735?auto=format&fit=crop&w=800&q=70',
  'farm-equipment': 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=70'
};

// ---------- product catalogue (mirrors js/seed-data.js) ----------
const { SEED_PRODUCTS } = await import('../js/seed-data.js');

const MARKET_PRICES = [
  ['Dry Maize', 'Eldoret', 'Uasin Gishu', 42, 'kg'], ['Dry Maize', 'Kitale', 'Trans Nzoia', 40, 'kg'],
  ['Dry Maize', 'Nairobi (Wakulima)', 'Nairobi', 55, 'kg'], ['Dry Maize', 'Embu Town', 'Embu', 50, 'kg'],
  ['Red Kidney Beans', 'Nakuru', 'Nakuru', 120, 'kg'], ['Red Kidney Beans', 'Nairobi (Wakulima)', 'Nairobi', 145, 'kg'],
  ['Rose Coco Beans', 'Meru', 'Meru', 110, 'kg'], ['Green Grams (Ndengu)', 'Wote', 'Makueni', 160, 'kg'],
  ['Pishori Rice', 'Mwea', 'Kirinyaga', 130, 'kg'], ['Irish Potatoes', 'Ol Kalou', 'Nyandarua', 45, 'kg'],
  ['Irish Potatoes', 'Nairobi (Wakulima)', 'Nairobi', 62, 'kg'], ['Tomatoes', 'Ngong', 'Kajiado', 90, 'kg'],
  ['Tomatoes', 'Nairobi (Wakulima)', 'Nairobi', 120, 'kg'], ['Sukuma Wiki', 'Kiambu', 'Kiambu', 35, 'kg'],
  ['Cabbage', 'Nyeri', 'Nyeri', 30, 'kg'], ['Red Onions', 'Isinya', 'Kajiado', 85, 'kg'],
  ['Carrots', 'Ndaragwa', 'Nyandarua', 55, 'kg'], ['Avocado (Hass)', 'Muranga', 'Muranga', 95, 'kg'],
  ['Bananas (Apple)', 'Kisii', 'Kisii', 60, 'kg'], ['Mangoes (Ngowe)', 'Kangundo', 'Machakos', 80, 'kg'],
  ['Passion Fruit', 'Nyeri', 'Nyeri', 140, 'kg'], ['Pineapples', 'Meru', 'Meru', 50, 'piece'],
  ['Sorghum', 'Machakos', 'Machakos', 55, 'kg'], ['Finger Millet', 'Kapsabet', 'Nandi', 110, 'kg'],
  ['Wheat Grain', 'Narok', 'Narok', 52, 'kg'], ['Eggs (Tray)', 'Limuru', 'Kiambu', 420, 'tray'],
  ['Broiler Chicken', 'Eldoret', 'Uasin Gishu', 480, 'head'], ['Milk (Litre)', 'Nakuru', 'Nakuru', 55, 'litre'],
  ['Dairy Meal', 'Nakuru', 'Nakuru', 65, 'kg'], ['DAP Fertilizer', 'Nairobi', 'Nairobi', 6300, '50kg bag'],
  ['Urea Fertilizer', 'Nairobi', 'Nairobi', 5800, '50kg bag'], ['Certified Maize Seed', 'Kitale', 'Trans Nzoia', 750, 'kg']
];

async function adminCreateUser(f) {
  const res = await fetch(`${URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: H,
    body: JSON.stringify({
      email: f.email,
      password: 'SokoPartner' + Math.random().toString(36).slice(2, 10) + '!',
      email_confirm: true,
      user_metadata: {
        full_name: f.full_name, phone: f.phone,
        account_type: 'farmer', county: f.county, location: f.location
      }
    })
  });
  const txt = await res.text();
  let json; try { json = JSON.parse(txt); } catch { json = null; }
  if (res.ok) return json.id;
  if (/already been registered|already registered|email_exists/i.test(txt)) {
    const found = await rest(`profiles?email=eq.${encodeURIComponent(f.email)}&select=id`, 'GET');
    if (found.length) return found[0].id;
  }
  throw new Error(`create user ${f.email} -> ${res.status} ${txt.slice(0, 300)}`);
}

async function main() {
  // 1. farmers — real auth users so profile FK + RLS behave like production
  const farmerIds = {};
  for (const f of FARMERS) {
    const existing = await rest(`profiles?email=eq.${encodeURIComponent(f.email)}&select=id`, 'GET');
    const id = existing.length ? existing[0].id : await adminCreateUser(f);
    await rest(`profiles?id=eq.${id}`, 'PATCH', {
      full_name: f.full_name, account_type: 'farmer', county: f.county,
      location: f.location, phone: f.phone, verified: true,
      bio: `${f.full_name} — verified SokoShamba producing partner.`
    }, 'return=minimal');
    farmerIds[f.email] = id;
  }
  console.log('profiles ready:', Object.keys(farmerIds).length);

  // 2. products
  const rows = SEED_PRODUCTS.map(p => {
    const cat = p.category || 'cereals';
    const email = FARMERS[CAT_FARMER[cat] ?? 0].email;
    return {
      seller_id: farmerIds[email], category_id: cat, name: p.name,
      description: p.description, price: p.price, unit: p.unit,
      quantity: p.quantity, min_order: 1, county: p.county,
      location: p.location, status: 'published', emoji: ''
    };
  });
  const existingProducts = await rest('products?select=id,name&limit=1', 'GET');
  let inserted = [];
  if (!existingProducts.length) {
    inserted = await rest('products', 'POST', rows, 'return=representation');
    console.log('products inserted:', inserted.length);
    const imgs = inserted.map((prod, i) => ({ product_id: prod.id, url: IMAGES[prod.category_id] || IMAGES.cereals, position: 0 }));
    await rest('product_images', 'POST', imgs, 'return=minimal');
    console.log('product images inserted:', imgs.length);
  } else {
    console.log('products already present, skipping');
  }

  // 3. market prices
  const today = new Date().toISOString().slice(0, 10);
  const mpRows = MARKET_PRICES.map(([crop, market, county, price, unit]) => ({
    crop, market, county, price, unit, trend: 0,
    source: 'SokoShamba market reference', recorded_on: today
  }));
  await rest('market_prices', 'POST', mpRows, 'return=minimal');
  console.log('market prices inserted:', mpRows.length);

  // 4. services
  const svc = [
    { provider: 'Rift Valley Grain Cooperative', category: 'transport', name: 'Farm Produce Transport — Eldoret to Nairobi', price: 18000, unit: 'trip', county: 'Uasin Gishu', location: 'Eldoret' },
    { provider: 'Nakuru Livestock Centre', category: 'veterinary', name: 'Livestock Veterinary Visit', price: 2500, unit: 'visit', county: 'Nakuru', location: 'Nakuru' },
    { provider: 'Kiambu Fresh Produce', category: 'trainings', name: 'Greenhouse Farming Training (1 day)', price: 1500, unit: 'person', county: 'Kiambu', location: 'Kiambu' },
    { provider: 'Machakos Fruit Growers', category: 'spraying', name: 'Orchard Spraying & Pest Control Service', price: 3500, unit: 'acre', county: 'Machakos', location: 'Machakos' }
  ];
  const svcRows = svc.map(s => ({
    provider_id: farmerIds[FARMERS.find(f => f.full_name === s.provider).email],
    category: s.category, name: s.name, price: s.price, unit: s.unit,
    county: s.county, location: s.location, emoji: '', description: s.name
  }));
  const existingServices = await rest('services?select=id&limit=1', 'GET');
  if (!existingServices.length) {
    await rest('services', 'POST', svcRows, 'return=minimal');
    console.log('services inserted:', svcRows.length);
  }

  // 5. advisory articles
  const articles = [
    { id: 'maize-planting-guide', category: 'crop guides', title: 'Maize Planting Guide for Kenyan Farmers', read_minutes: 6, excerpt: 'Spacing, seed rate, fertilizer timing and top-dressing for a strong maize season.', body: 'Prepare land early, use certified seed, plant at 75cm x 25cm, apply DAP at planting and top-dress with CAN at knee height.' },
    { id: 'avocado-export-basics', category: 'horticulture', title: 'Avocado Export Basics: What Buyers Look For', read_minutes: 5, excerpt: 'Grade standards, harvest maturity and handling that keep Hass avocado prices high.', body: 'Harvest at 24% dry matter, sort by size, avoid bruising, and deliver crates to the depot within 24 hours of harvest.' },
    { id: 'dairy-profit-margins', category: 'livestock', title: 'Running a Profitable Small Dairy Unit', read_minutes: 7, excerpt: 'Feed rations, breeding calendar and milk pricing for 2-10 cow units.', body: 'A well-fed crossbreed cow yields 15-20 litres daily. Track feed cost against milk price every week.' }
  ].map(a => ({ ...a, author: 'SokoShamba Desk', is_published: true }));
  const existingArticles = await rest('advisory_articles?select=id&limit=1', 'GET');
  if (!existingArticles.length) {
    await rest('advisory_articles', 'POST', articles, 'return=minimal');
    console.log('articles inserted:', articles.length);
  }

  console.log('DONE');
}

main().catch(e => { console.error('SEED FAILED:', e.message); process.exit(1); });
