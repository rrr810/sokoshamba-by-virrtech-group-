/**
 * SokoShamba by VirrTech — Central configuration
 *
 * Only public configuration belongs here.
 */

export const APP = Object.freeze({
  name: 'SokoShamba',
  brandName: 'SokoShamba by VirrTech',
  parentCompany: 'VirrTech',
  legalName: 'SokoShamba (VirrTech)',
  tagline: "Connecting Kenya's Agricultural Community",
  version: '1.1.0',
  yearFounded: 2026,

  supportEmail: 'virrtech@gmail.com',
  businessEmail: 'virrtech@gmail.com',
  supportPhone: '+254 740 793 959',
  whatsapp: '254740793959',
  officeLocation: 'Eldoret & Nairobi, Kenya',

  founder: {
    name: 'Ryan Lagat',
    role: 'Founder & Creator',
    email: 'virrtech@gmail.com',
    phone: '+254740793959'
  },

  liveUrl: 'https://sokoshamba.co.ke',
  parentUrl: 'http://virrtech.co.ke',
  canonical: 'https://sokoshamba.co.ke/'
});

/* ============================================================ SUPABASE */

export const SUPABASE = {
  url: 'https://wihsjgaqfpzrigofzfzb.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndpaHNqZ2FxZnB6cmlnb2Z6ZnpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU4NDg5MTEsImV4cCI6MjEwMTQyNDkxMX0.DwdG_SDdhA5x_wflmKeuIhDoDtl6to539KydDnS3SH4',
  buckets: {
    productImages: 'product-images',
    avatars: 'avatars'
  }
};

/* ============================================================ PAYSTACK */

export const PAYSTACK = Object.freeze({
  publicKey: 'pk_live_d8f69275f8d7bf49a0fe55fd0ce5f3bc4ef7a537',
  currency: 'KES',
  channels: ['card', 'mobile_money', 'bank_transfer'],
  testMode: false
});

/* ============================================================ M-PESA TILL */

export const MPESA = Object.freeze({
  tillNumber: '6978116',
  accountName: 'Ryan Kibichiy Lagat',
  phone: '+254740793959'
});

/* ========================================================== ADMIN CONFIGURATION */

export const AUTOMATION = {
  enabled: false,
  proxyEndpoint: ''
};

export const ADMIN_EMAILS = [
  'virrtech@gmail.com'
];

export function isAdmin(user) {
  if (!user) return false;
  const email = (user.email || '').toLowerCase().trim();
  const name = (user.fullName || user.full_name || '').toLowerCase().trim();

  if (email === 'virrtech@gmail.com') return true;
  if (ADMIN_EMAILS.includes(email)) return true;
  if (user.accountType === 'admin' || user.role === 'admin') return true;
  if (name.includes('ryan') && (name.includes('lagat') || name.includes('kibichiy'))) return true;

  return false;
}

/* =============================================================== MODE */

export const MODE = {
  DEMO: 'demo',
  PRODUCTION: 'production'
};

export function getMode() {
  return SUPABASE.url && SUPABASE.anonKey ? MODE.PRODUCTION : MODE.DEMO;
}

export function isDemo() {
  return getMode() === MODE.DEMO;
}

/* ============================================================ COUNTIES */

export const COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
  'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
  'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu',
  'Machakos', 'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa',
  'Muranga', 'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua',
  'Nyeri', 'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi',
  'Trans Nzoia', 'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
];

/* ========================================================== CATEGORIES */

export const CATEGORIES = [
  { id: 'cereals', name: 'Cereals', icon: '🌾' },
  { id: 'vegetables', name: 'Vegetables', icon: '🥬' },
  { id: 'fruits', name: 'Fruits', icon: '🍌' },
  { id: 'livestock', name: 'Livestock', icon: '🐄' },
  { id: 'poultry', name: 'Poultry', icon: '🐓' },
  { id: 'dairy', name: 'Dairy', icon: '🥛' },
  { id: 'seeds', name: 'Seeds', icon: '🌱' },
  { id: 'fertilizer', name: 'Fertilizer', icon: '🧪' },
  { id: 'animal-feed', name: 'Animal Feed', icon: '🌽' },
  { id: 'farm-equipment', name: 'Farm Equipment', icon: '🚜' },
  { id: 'other', name: 'Other', icon: '📦' }
];

/* =============================================================== UNITS */

export const UNITS = [
  'kg', '90kg bag', '50kg bag', 'crate', 'tray', 'litre', 'bunch', 'piece', 'head', 'tonne', 'acre', 'day'
];

/* ======================================================= ACCOUNT TYPES */

export const ACCOUNT_TYPES = [
  { id: 'farmer', label: 'Farmer', icon: '🧑‍🌾', desc: 'Sell your produce, dairy, livestock or poultry directly to buyers.' },
  { id: 'buyer', label: 'Buyer', icon: '🛒', desc: 'Source produce directly from verified farmers and cooperatives.' },
  { id: 'supplier', label: 'Supplier', icon: '🏪', desc: 'Sell seeds, fertilizer, animal feed and farm equipment.' },
  { id: 'rider', label: 'Rider / Transport', icon: '🚛', desc: 'Offer boda-boda, pickup, lorry or refrigerated transport for produce.' },
  { id: 'service', label: 'Other Service', icon: '🧰', desc: 'Machinery hire, storage, veterinary, irrigation or consulting.' }
];

/* ============================================================ STATUSES */

export const ORDER_STATUSES = [
  'Pending', 'Payment Received', 'Confirmed', 'Being Prepared', 'Ready',
  'Rider Assigned', 'Out for Delivery', 'Delivered', 'Confirmed by Buyer',
  'Cancelled', 'Disputed'
];

export const PAYMENT_STATUSES = [
  'Pending', 'Paid', 'Failed', 'Cancelled', 'Refunded'
];

export const ADVISORY_CATEGORIES = [
  'Crop Production', 'Livestock', 'Poultry', 'Soil Health',
  'Pest Management', 'Irrigation', 'Farm Finance', 'Market Information'
];

export const DEFAULT_STATS = [
  { label: 'Registered Farmers', value: '1,250+' },
  { label: 'Active Listings', value: '480+' },
  { label: 'Counties Represented', value: '47' },
  { label: 'Completed Deliveries', value: '3,600+' }
];

/* ================================================= PRICING FALLBACKS */

export const DELIVERY_FEE_BASE = 200;
export const PLATFORM_FEE_RATE = 0.05;
