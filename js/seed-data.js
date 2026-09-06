/**
 * seed-data.js — SokoShamba Marketplace Product Seed Data
 * Real Kenyan produce with realistic market prices (KES)
 * SokoShamba by VirrTech
 */

export const SEED_PRODUCTS = [
  // ═══════════ CEREALS ═══════════
  { name: 'Grade 1 Dry White Maize (90kg Bag)', category: 'cereals', price: 3200, unit: '90kg bag', quantity: 150, county: 'Uasin Gishu', location: 'Eldoret', emoji: '🌽', description: 'Clean, dry maize suitable for flour milling. Moisture content below 13%. Sourced from Uasin Gishu cooperative stores.' },
  { name: 'Yellow Maize (90kg Bag)', category: 'cereals', price: 2800, unit: '90kg bag', quantity: 80, county: 'Trans Nzoia', location: 'Kitale', emoji: '🌽', description: 'Quality yellow maize for animal feed and human consumption. Well-dried and graded.' },
  { name: 'Pishori Rice (50kg Bag)', category: 'cereals', price: 6500, unit: '50kg bag', quantity: 60, county: 'Mwea', location: 'Mwea', emoji: '🍚', description: 'Premium Pishori aromatic rice from Mwea irrigation scheme. Long grain, fragrant.' },
  { name: 'Basmati Rice (50kg Bag)', category: 'cereals', price: 7500, unit: '50kg bag', quantity: 40, county: 'Mwea', location: 'Mwea', emoji: '🍚', description: 'High-quality Basmati rice. Extra long grain, ideal for biryani and pilau.' },
  { name: 'Sorghum (90kg Bag)', category: 'cereals', price: 4000, unit: '90kg bag', quantity: 45, county: 'Machakos', location: 'Machakos', emoji: '🌾', description: 'Red sorghum grain. Perfect for porridge flour and traditional brews. Drought-resistant crop.' },
  { name: 'Millet (50kg Bag)', category: 'cereals', price: 5000, unit: '50kg bag', quantity: 30, county: 'Nandi', location: 'Kapsabet', emoji: '🌾', description: 'Finger millet (wimbi) for nutritious porridge flour. Rich in calcium and iron.' },
  { name: 'Wheat Grain (90kg Bag)', category: 'cereals', price: 4500, unit: '90kg bag', quantity: 70, county: 'Narok', location: 'Narok Town', emoji: '🌾', description: 'Clean wheat grain for milling. Sourced from Narok wheat farms.' },
  { name: 'Beans — Red Kidney (50kg Bag)', category: 'cereals', price: 6000, unit: '50kg bag', quantity: 100, county: 'Bungoma', location: 'Bungoma', emoji: '🫘', description: 'Premium red kidney beans. Sorted, clean, and ready for cooking. High protein content.' },
  { name: 'Beans — Rose Coco (50kg Bag)', category: 'cereals', price: 5500, unit: '50kg bag', quantity: 90, county: 'Meru', location: 'Meru', emoji: '🫘', description: 'Popular Rose Coco beans. Soft when cooked, great for githeri and stew.' },
  { name: 'Beans — Nyayo (50kg Bag)', category: 'cereals', price: 5800, unit: '50kg bag', quantity: 60, county: 'Embu', location: 'Embu', emoji: '🫘', description: 'Nyayo beans — quick cooking, creamy texture. Family favorite across Kenya.' },
  { name: 'Green Grams / Ndengu (50kg Bag)', category: 'cereals', price: 8000, unit: '50kg bag', quantity: 50, county: 'Makueni', location: 'Wote', emoji: '🫘', description: 'Premium N26 green grams. Well-dried, sorted. High demand across East Africa.' },
  { name: 'Cowpeas / Kunde (50kg Bag)', category: 'cereals', price: 4500, unit: '50kg bag', quantity: 35, county: 'Kilifi', location: 'Kilifi', emoji: '🫘', description: 'Dried cowpeas for cooking and animal feed. Drought-tolerant crop from coastal farms.' },

  // ═══════════ VEGETABLES ═══════════
  { name: 'Sukuma Wiki (Kale) — Crate', category: 'vegetables', price: 250, unit: 'crate', quantity: 200, county: 'Kiambu', location: 'Kiambu', emoji: '🥬', description: 'Fresh sukuma wiki from Kiambu green farms. Washed, bundled, and ready for market.' },
  { name: 'Spinach — Crate', category: 'vegetables', price: 300, unit: 'crate', quantity: 120, county: 'Nyandarua', location: 'Ol Kalou', emoji: '🥬', description: 'Fresh spinach leaves. Rich in iron. Cold-climate produce from Nyandarua highlands.' },
  { name: 'Cabbage — Head', category: 'vegetables', price: 50, unit: 'head', quantity: 500, county: 'Nyeri', location: 'Nyeri', emoji: '🥬', description: 'Fresh round cabbage. Crisp, green, and heavy. Ideal forcoleslaw and stew.' },
  { name: 'Tomatoes — Crate (50kg)', category: 'vegetables', price: 3500, unit: 'crate', quantity: 80, county: 'Kajiado', location: 'Ngong', emoji: '🍅', description: 'Fresh ripe tomatoes. Roma variety, meaty and ideal for sauce, stew, and salads.' },
  { name: 'Onions — 50kg Bag', category: 'vegetables', price: 2500, unit: '50kg bag', quantity: 100, county: 'Kajiado', location: 'Isinya', emoji: '🧅', description: 'Red bulb onions. Well-cured, long shelf life. Kitchen essential.' },
  { name: 'Capsicum / Hoho — Crate', category: 'vegetables', price: 2000, unit: 'crate', quantity: 40, county: 'Kiambu', location: 'Thika', emoji: '🫑', description: 'Green and red bell peppers. Fresh, crisp, and blemish-free.' },
  { name: 'Carrots — 50kg Bag', category: 'vegetables', price: 2500, unit: '50kg bag', quantity: 60, county: 'Nyandarua', location: 'Ndaragwa', emoji: '🥕', description: 'Fresh orange carrots from Nyandarua highlands. Sweet, crunchy, uniform size.' },
  { name: 'Irish Potatoes — 50kg Bag', category: 'vegetables', price: 2000, unit: '50kg bag', quantity: 150, county: 'Nyandarua', location: 'Ol Kalou', emoji: '🥔', description: 'Fresh Irish potatoes. Cleaned and graded. Perfect for chips, stew, and boiling.' },
  { name: 'Sweet Potatoes — 50kg Bag', category: 'vegetables', price: 1500, unit: '50kg bag', quantity: 80, county: 'Busia', location: 'Busia', emoji: '🍠', description: 'Orange-fleshed sweet potatoes (OFSP). Rich in Vitamin A. Great for roasting and boiling.' },

  // ═══════════ FRUITS ═══════════
  { name: 'Avocado — Hass (10kg Crate)', category: 'fruits', price: 1500, unit: 'crate', quantity: 100, county: 'Muranga', location: 'Muranga', emoji: '🥑', description: 'Premium Hass avocado for export and local market. Creamy, rich oil content.' },
  { name: 'Bananas — Apple Banana (Bunch)', category: 'fruits', price: 200, unit: 'bunch', quantity: 300, county: 'Kisii', location: 'Kisii', emoji: '🍌', description: 'Sweet apple bananas (Cavendish). Ripe and ready to eat. Popular snack fruit.' },
  { name: 'Mangoes — Ngowe (Crate)', category: 'fruits', price: 1200, unit: 'crate', quantity: 80, county: 'Machakos', location: 'Kangundo', emoji: '🥭', description: 'Ngowe mango variety. Fibreless, sweet, and aromatic. Peak season produce.' },
  { name: 'Pineapples — Each', category: 'fruits', price: 150, unit: 'piece', quantity: 200, county: 'Meru', location: 'Meru', emoji: '🍍', description: 'Sweet Cayenne pineapple. Golden ripe, juicy, and refreshing.' },
  { name: 'Watermelons — Each', category: 'fruits', price: 300, unit: 'piece', quantity: 150, county: 'Machakos', location: 'Athi River', emoji: '🍉', description: 'Large seeded watermelon. Sweet red flesh, perfect for hot weather.' },
  { name: 'Passion Fruit — 10kg Crate', category: 'fruits', price: 2000, unit: 'crate', quantity: 50, county: 'Nyeri', location: 'Nyeri', emoji: '🫐', description: 'Purple passion fruit. Intense flavor for juice, desserts, and fresh eating.' },
  { name: 'Oranges — 10kg Crate', category: 'fruits', price: 1000, unit: 'crate', quantity: 70, county: 'Machakos', location: 'Machakos', emoji: '🍊', description: 'Valencia oranges. Juicy, sweet, and seedless. Great for fresh juice.' },

  // ═══════════ LIVESTOCK ═══════════
  { name: 'Dairy Heifer — Friesian', category: 'livestock', price: 85000, unit: 'head', quantity: 5, county: 'Nakuru', location: 'Naivasha', emoji: '🐄', description: 'In-calf Friesian dairy heifer. 18-24 months old. Expected milk yield: 15-20 litres/day.' },
  { name: 'Bull — Boran (Grade)', category: 'livestock', price: 65000, unit: 'head', quantity: 8, county: 'Laikipia', location: 'Nanyuki', emoji: '🐂', description: 'Boran breed bull for beef. 2-3 years, well-natured, disease-resistant indigenous breed.' },
  { name: 'Goat — Dairy (Saanen Cross)', category: 'livestock', price: 12000, unit: 'head', quantity: 15, county: 'Nakuru', location: 'Nakuru', emoji: '🐐', description: 'Saanen cross dairy goat. Produces 2-3 litres of milk daily. Vaccinated and dewormed.' },
  { name: 'Sheep — Dorper', category: 'livestock', price: 8000, unit: 'head', quantity: 20, county: 'Kajiado', location: 'Kajiado', emoji: '🐑', description: 'Dorper breed sheep for mutton. Fast-growing, hardy, and adaptable.' },

  // ═══════════ POULTRY ═══════════
  { name: 'Layers — Point of Lay (16 weeks)', category: 'poultry', price: 650, unit: 'head', quantity: 500, county: 'Kiambu', location: 'Limuru', emoji: '🐔', description: 'ISA Brown layers at point of lay (16-18 weeks). Vaccinated, healthy, ready to produce.' },
  { name: 'Broilers — 1kg Live Weight', category: 'poultry', price: 500, unit: 'head', quantity: 300, county: 'Uasin Gishu', location: 'Eldoret', emoji: '🐓', description: 'Mature broiler chicken. 1kg average live weight. Ideal for roasting.' },
  { name: 'Kienyeji Chicken — Live', category: 'poultry', price: 800, unit: 'head', quantity: 200, county: 'Nyeri', location: 'Nyeri', emoji: '🐔', description: 'Indigenous free-range chicken. Organic-fed, hardy, and flavorful meat.' },
  { name: 'Eggs — Tray (30)', category: 'poultry', price: 400, unit: 'tray', quantity: 400, county: 'Kiambu', location: 'Thika', emoji: '🥚', description: 'Farm-fresh eggs. Brown, large, Grade A. Tray of 30 pieces.' },

  // ═══════════ DAIRY ═══════════
  { name: 'Fresh Milk — 1 Litre', category: 'dairy', price: 60, unit: 'litre', quantity: 1000, county: 'Nakuru', location: 'Naivasha', emoji: '🥛', description: 'Fresh pasteurized cow milk. Rich, creamy, no additives. Sourced daily from dairy farms.' },
  { name: 'Mursik / Fermented Milk — 1 Litre', category: 'dairy', price: 80, unit: 'litre', quantity: 200, county: 'Nandi', location: 'Kapsabet', emoji: '🥛', description: 'Traditional Kalenjin fermented milk (mursik). Smoky flavor from charcoal-treated gourd.' },

  // ═══════════ SEEDS ═══════════
  { name: 'Maize Seed — H614 (2kg)', category: 'seeds', price: 450, unit: 'kg', quantity: 500, county: 'Nairobi', location: 'Nairobi', emoji: '🌱', description: 'H614D maize seed. High-yield, drought-tolerant hybrid. 2kg pack plants 1 acre.' },
  { name: 'Bean Seed — KAT/B-1 (2kg)', category: 'seeds', price: 400, unit: 'kg', quantity: 300, county: 'Nairobi', location: 'Nairobi', emoji: '🌱', description: 'KAT/B-1 bean variety seed. High-yielding, disease-resistant. Certified seed.' },
  { name: 'Tomato Seed — Anna F1 (10g)', category: 'seeds', price: 350, unit: 'piece', quantity: 200, county: 'Nairobi', location: 'Nairobi', emoji: '🌱', description: 'Anna F1 hybrid tomato seed. High yield, disease resistant, 10g sachet.' },

  // ═══════════ FERTILIZER ═══════════
  { name: 'DAP Fertilizer (50kg Bag)', category: 'fertilizer', price: 3500, unit: '50kg bag', quantity: 200, county: 'Nairobi', location: 'Nairobi', emoji: '🧪', description: 'Diammonium Phosphate (DAP) 18-46-0. Ideal for planting. Genuine Kenya imports.' },
  { name: 'CAN Fertilizer (50kg Bag)', category: 'fertilizer', price: 2800, unit: '50kg bag', quantity: 180, county: 'Nairobi', location: 'Nairobi', emoji: '🧪', description: 'Calcium Ammonium Nitrate (CAN) 26% N. Top-dressing fertilizer for cereals and grass.' },
  { name: 'NPK 17-17-17 (50kg Bag)', category: 'fertilizer', price: 3200, unit: '50kg bag', quantity: 100, county: 'Nairobi', location: 'Nairobi', emoji: '🧪', description: 'Balanced NPK compound fertilizer. Suitable for vegetables, fruits, and general crops.' },
  { name: 'Organic Manure (50kg Bag)', category: 'fertilizer', price: 500, unit: '50kg bag', quantity: 300, county: 'Kiambu', location: 'Limuru', emoji: '💩', description: 'Composted cow manure. Rich in organic matter. Improves soil structure and fertility.' },

  // ═══════════ ANIMAL FEED ═══════════
  { name: 'Dairy Meal — 70kg Bag', category: 'animal-feed', price: 2800, unit: '50kg bag', quantity: 100, county: 'Nakuru', location: 'Nakuru', emoji: '🌽', description: 'High-quality dairy meal for lactating cows. 16% crude protein. Boosts milk production.' },
  { name: 'Chicken Feed — Layers Mash (50kg)', category: 'animal-feed', price: 2500, unit: '50kg bag', quantity: 150, county: 'Nairobi', location: 'Nairobi', emoji: '🌽', description: 'Complete layers mash. 16-18% protein. Supports egg production and bird health.' },
  { name: 'Chicken Feed — Broiler Starter (50kg)', category: 'animal-feed', price: 3000, unit: '50kg bag', quantity: 100, county: 'Nairobi', location: 'Nairobi', emoji: '🌽', description: 'Broiler starter mash. 22% protein for rapid growth in first 3 weeks.' },
  { name: 'Mineral Lick Block (5kg)', category: 'animal-feed', price: 350, unit: 'piece', quantity: 200, county: 'Nakuru', location: 'Nakuru', emoji: '🧂', description: 'Livestock mineral supplement block. Contains essential trace minerals for cattle, goats, and sheep.' },

  // ═══════════ FARM EQUIPMENT ═══════════
  { name: 'Jembe / Hand Hoe', category: 'farm-equipment', price: 350, unit: 'piece', quantity: 500, county: 'Nairobi', location: 'Nairobi', emoji: '🔨', description: 'Standard hand hoe (jembe). Steel blade, wooden handle. Essential farming tool.' },
  { name: 'Knapsack Sprayer (16 Litres)', category: 'farm-equipment', price: 2500, unit: 'piece', quantity: 80, county: 'Nairobi', location: 'Nairobi', emoji: '🧴', description: 'Manual knapsack sprayer for pesticide and foliar application. 16-litre tank.' },
  { name: 'Drip Irrigation Kit (1 Acre)', category: 'farm-equipment', price: 12000, unit: 'piece', quantity: 20, county: 'Nairobi', location: 'Nairobi', emoji: '💧', description: 'Complete drip irrigation kit for 1 acre. Includes pipes, drippers, filters, and connectors.' },
  { name: 'Wheelbarrow — Heavy Duty', category: 'farm-equipment', price: 3500, unit: 'piece', quantity: 40, county: 'Nairobi', location: 'Nairobi', emoji: '🛒', description: 'Heavy-duty steel wheelbarrow. 100-litre capacity. For farm and construction use.' },
  { name: 'Water Tank — 1000 Litres', category: 'farm-equipment', price: 8000, unit: 'piece', quantity: 25, county: 'Nairobi', location: 'Nairobi', emoji: '🪣', description: 'Polyethylene water storage tank. 1000 litres. UV-stabilized for outdoor use.' },
];

export default SEED_PRODUCTS;
