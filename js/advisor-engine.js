/**
 * advisor-engine.js — SokoShamba Crop-Specific Agronomic Recommendation Engine
 * SokoShamba by VirrTech
 * --------------------------------------------------------------------------
 * Rule-based agronomic intelligence for Kenyan agriculture across 47 counties.
 * Features:
 * 1. Comprehensive crop-specific agronomic profiles (soil, climate, nutrients, pests, diseases, harvesting).
 * 2. Distinct itemized cost breakdown (Labor, Fertilizer, Seeds, Planting Materials, Land Preparation,
 *    Land Leasing @ configurable KES 15,000/acre/yr, Chemicals, Spraying, Transport, Other).
 * 3. Dynamic week-by-week farm calendar generated from planting date without hardcoded dates.
 */

export const DEFAULT_LAND_LEASING_PER_ACRE = 15000; // Configurable KES 15,000 / acre / year

/* ============================================================ AGRO ZONES */
export const COUNTY_ZONES = {
  'Uasin Gishu':      { altitude: 'high',   rain: 'reliable', zone: 'North Rift Highlands' },
  'Trans Nzoia':      { altitude: 'high',   rain: 'reliable', zone: 'North Rift Highlands' },
  'Nandi':            { altitude: 'high',   rain: 'reliable', zone: 'North Rift Highlands' },
  'Elgeyo-Marakwet':  { altitude: 'high',   rain: 'reliable', zone: 'North Rift Highlands' },
  'Kericho':          { altitude: 'high',   rain: 'reliable', zone: 'Tea Highlands' },
  'Bomet':            { altitude: 'high',   rain: 'reliable', zone: 'Tea Highlands' },
  'Nyandarua':        { altitude: 'high',   rain: 'reliable', zone: 'Central Highlands' },
  'Nyeri':            { altitude: 'high',   rain: 'reliable', zone: 'Central Highlands' },
  'Kiambu':           { altitude: 'high',   rain: 'reliable', zone: 'Central Highlands' },
  'Murang’a':         { altitude: 'medium', rain: 'reliable', zone: 'Central Highlands' },
  'Kirinyaga':        { altitude: 'medium', rain: 'reliable', zone: 'Mt Kenya East' },
  'Meru':             { altitude: 'medium', rain: 'reliable', zone: 'Mt Kenya East' },
  'Embu':             { altitude: 'medium', rain: 'reliable', zone: 'Mt Kenya East' },
  'Tharaka-Nithi':    { altitude: 'medium', rain: 'moderate', zone: 'Mt Kenya East' },
  'Nakuru':           { altitude: 'high',   rain: 'moderate', zone: 'Central Rift' },
  'Laikipia':         { altitude: 'high',   rain: 'moderate', zone: 'Central Rift' },
  'Baringo':          { altitude: 'medium', rain: 'moderate', zone: 'Central Rift' },
  'Narok':            { altitude: 'high',   rain: 'moderate', zone: 'South Rift' },
  'Nyamira':          { altitude: 'high',   rain: 'reliable', zone: 'Kisii Highlands' },
  'Kisii':            { altitude: 'high',   rain: 'reliable', zone: 'Kisii Highlands' },
  'Vihiga':           { altitude: 'medium', rain: 'reliable', zone: 'Western' },
  'Kakamega':         { altitude: 'medium', rain: 'reliable', zone: 'Western' },
  'Bungoma':          { altitude: 'medium', rain: 'reliable', zone: 'Western' },
  'Busia':            { altitude: 'low',    rain: 'moderate', zone: 'Western Lowlands' },
  'Siaya':            { altitude: 'low',    rain: 'moderate', zone: 'Lake Basin' },
  'Kisumu':           { altitude: 'low',    rain: 'moderate', zone: 'Lake Basin' },
  'Homa Bay':         { altitude: 'low',    rain: 'moderate', zone: 'Lake Basin' },
  'Migori':           { altitude: 'medium', rain: 'moderate', zone: 'Lake Basin' },
  'Machakos':         { altitude: 'medium', rain: 'low',      zone: 'Eastern Semi-Arid' },
  'Makueni':          { altitude: 'medium', rain: 'low',      zone: 'Eastern Semi-Arid' },
  'Kitui':            { altitude: 'low',    rain: 'low',      zone: 'Eastern Semi-Arid' },
  'Kajiado':          { altitude: 'medium', rain: 'low',      zone: 'Southern Rangelands' },
  'Taita-Taveta':     { altitude: 'medium', rain: 'low',      zone: 'Coastal Hinterland' },
  'Kilifi':           { altitude: 'low',    rain: 'moderate', zone: 'Coastal' },
  'Kwale':            { altitude: 'low',    rain: 'moderate', zone: 'Coastal' },
  'Mombasa':          { altitude: 'low',    rain: 'moderate', zone: 'Coastal' },
  'Lamu':             { altitude: 'low',    rain: 'moderate', zone: 'Coastal' },
  'Tana River':       { altitude: 'low',    rain: 'low',      zone: 'Coastal Lowland' },
  'Nairobi':          { altitude: 'high',   rain: 'moderate', zone: 'Urban / Peri-urban' },
  'Garissa':          { altitude: 'low',    rain: 'low',      zone: 'ASAL' },
  'Wajir':            { altitude: 'low',    rain: 'low',      zone: 'ASAL' },
  'Mandera':          { altitude: 'low',    rain: 'low',      zone: 'ASAL' },
  'Marsabit':         { altitude: 'medium', rain: 'low',      zone: 'ASAL' },
  'Isiolo':           { altitude: 'low',    rain: 'low',      zone: 'ASAL' },
  'Samburu':          { altitude: 'medium', rain: 'low',      zone: 'ASAL' },
  'Turkana':          { altitude: 'low',    rain: 'low',      zone: 'ASAL' },
  'West Pokot':       { altitude: 'medium', rain: 'moderate', zone: 'ASAL' }
};

export function zoneFor(county) {
  return COUNTY_ZONES[county] || { altitude: 'medium', rain: 'moderate', zone: 'Mixed farming' };
}

/* ============================================== CROP-SPECIFIC KNOWLEDGE BASE */
export const CROP_PROFILES = {
  maize: {
    id: 'maize',
    name: 'Maize (Hybrid Grain & Green)',
    emoji: '🌽',
    category: 'cereals',
    difficulty: 2,
    cycleDays: 150,
    minLand: 0.5,
    idealLand: [1, 50],
    altitudes: ['high', 'medium'],
    rain: ['reliable', 'moderate'],
    needsIrrigation: false,
    
    // Separated Distinct Cost Structure (per acre in KES)
    costItems: {
      labor: 10000,
      fertilizer: 16500,
      seeds: 4800,
      plantingMaterials: 1500,
      landPreparation: 6500,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 3500,
      spraying: 2500,
      transport: 4500,
      other: 2500
    },

    yieldPerAcre: 28,
    unit: '90kg bag',
    priceRange: [3800, 5400],

    // Agronomic Specifics
    agronomy: {
      soil: 'Deep, well-drained fertile loams rich in organic matter. Optimal pH 5.8 – 7.0. Avoid waterlogged heavy clays.',
      climate: 'Moderate to warm climate (18°C – 28°C). Requires 600–1000mm rainfall well-distributed across the vegetative and grain-fill stages.',
      regions: 'Uasin Gishu, Trans Nzoia, Nandi, Nakuru, Bungoma, Kakamega, Kericho, Narok.',
      planting: 'Plant at onset of rains. Seed rate: 10kg (approx. 25,000–30,000 seeds/acre). Spacing: 75cm inter-row × 25cm intra-row (1 seed/hill) or 75cm × 50cm (2 seeds/hill). Planting depth: 5cm.',
      fertilizer: 'Basal: 1 bag (50kg) DAP or NPK 23:23:0 per acre at planting (place fertilizer 5cm away from seed). Top Dressing: 1–1.5 bags (50–75kg) CAN or Urea per acre applied when maize is knee-high (4–6 weeks after emergence).',
      organic: 'Apply 2–4 tonnes of well-decomposed farmyard manure during primary ploughing.',
      irrigation: 'Rain-fed staple. Critical moisture stages: tasselling, silking, and early grain-fill.',
      pests: 'Fall Armyworm (Scout early, apply Emamectin Benzoate/Coragen at whorl stage), Stalk Borer, African Armyworm.',
      diseases: 'Maize Lethal Necrosis Disease (MLND - rotate with legumes, control vectors), Northern Corn Leaf Blight, Gray Leaf Spot, Head Smut.',
      weeds: 'Keep field strictly weed-free during first 6 weeks. Use pre-emergence herbicide (e.g. Atrazine) or manual weeding at week 2–3 and week 6.',
      stages: 'Emergence (7–10 days) ➔ Knee-high (30 days) ➔ Tasselling/Silking (70–85 days) ➔ Grain filling (90–120 days) ➔ Physiological Maturity & Drying (140–160 days).',
      harvesting: 'Harvest when stalks turn golden brown and moisture is below 20%. Shell and dry immediately on clean tarpaulins to 13.5% moisture content to prevent aflatoxin. Store in hermetic PICS bags.'
    },
    why: 'Staple grain with guaranteed nationwide liquidity and high household food security value.',
    risks: ['Fall armyworm infestation', 'Rain failure during flowering', 'Post-harvest aflatoxin contamination if dried poorly']
  },

  beans: {
    id: 'beans',
    name: 'Beans (Rosecoco / Mwitemania / GLP 2)',
    emoji: '🫘',
    category: 'cereals',
    difficulty: 1,
    cycleDays: 90,
    minLand: 0.25,
    idealLand: [0.5, 10],
    altitudes: ['high', 'medium'],
    rain: ['reliable', 'moderate'],
    needsIrrigation: false,

    costItems: {
      labor: 8500,
      fertilizer: 8000,
      seeds: 5500,
      plantingMaterials: 1000,
      landPreparation: 5000,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 2800,
      spraying: 1800,
      transport: 2500,
      other: 1500
    },

    yieldPerAcre: 8,
    unit: '90kg bag',
    priceRange: [9000, 13500],

    agronomy: {
      soil: 'Light, well-drained sandy loams to friable clays. Optimal pH 6.0 – 6.8. Sensitive to salinity and waterlogging.',
      climate: 'Warm temperatures (17°C – 24°C). Requires 400–600mm rainfall. Excessive rain at flowering causes blossom drop.',
      regions: 'Central Highlands (Kiambu, Nyeri, Muranga, Embu, Meru), Western Kenya, Rift Valley, Machakos.',
      planting: 'Seed rate: 25–30kg/acre. Spacing: 45cm inter-row × 15cm intra-row. Planting depth: 3–4cm.',
      fertilizer: 'Legume specific: Biological Nitrogen Fixation (BNF). Inoculate seeds with Rhizobia (BIOFIX). Basal: 1 bag (50kg) DAP or NPK 17:17:17 at planting. AVOID high nitrogen top-dressing (CAN/Urea) as excess nitrogen stimulates excessive vegetative foliage while suppressing pod formation.',
      organic: 'Apply 2 tonnes/acre of well-rotted manure during land preparation.',
      irrigation: 'Rain-fed. If irrigating, maintain moist soil during flowering and pod development.',
      pests: 'Bean Fly (causes stem swelling/wilting in young seedlings - dress seed with Cruiser or spray Imidacloprid early), Aphids, Pod Borers, Whiteflies.',
      diseases: 'Angular Leaf Spot, Bean Rust, Anthracnose, Halo Blight (use certified disease-free seeds and preventive copper sprays).',
      weeds: 'Perform 1st shallow weeding 2 weeks after emergence and 2nd weeding before flowering. Avoid weeding when plants are wet to prevent spreading Anthracnose.',
      stages: 'Emergence (5–8 days) ➔ Vegetative (20 days) ➔ Flowering (35–45 days) ➔ Pod Fill (50–70 days) ➔ Maturity & Drying (80–90 days).',
      harvesting: 'Harvest when 90% of pods turn yellow-brown. Hand-pull early in the morning to prevent pod shattering. Thresh on canvas and dry to 12% moisture. Treat with Actellic Super dust before bagging.'
    },
    why: 'Short 90-day cash turnover, fixes atmospheric nitrogen into the soil, and commands premium market prices.',
    risks: ['Bean fly seedling mortality', 'Heavy rain during harvest causing rotting', 'Poor pod set in high heat']
  },

  potato: {
    id: 'potato',
    name: 'Irish Potatoes (Shangi / Unica / Dutch Robjin)',
    emoji: '🥔',
    category: 'vegetables',
    difficulty: 3,
    cycleDays: 100,
    minLand: 0.25,
    idealLand: [0.5, 10],
    altitudes: ['high'],
    rain: ['reliable'],
    needsIrrigation: false,

    costItems: {
      labor: 18000,
      fertilizer: 22000,
      seeds: 34000,
      plantingMaterials: 3000,
      landPreparation: 7000,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 14000,
      spraying: 6000,
      transport: 8000,
      other: 3500
    },

    yieldPerAcre: 95,
    unit: '50kg bag',
    priceRange: [2400, 4200],

    agronomy: {
      soil: 'Deep, loose, fertile, acidic to neutral volcanic soils with high organic matter. Optimal pH 5.0 – 6.2. Loose tilth is essential for tuber expansion.',
      climate: 'Cool highland climates (15°C – 20°C). Altitudes above 1800m. Requires 600–850mm rainfall.',
      regions: 'Nyandarua (Kinangop, Ol Kalou), Meru (Timau), Nakuru (Mau Narok, Molo), Bomet, Elgeyo-Marakwet, Narok.',
      planting: 'Plant pre-sprouted certified seed tubers (size: 35–55mm, 40–60g). Seed rate: 16–20 bags (50kg) per acre (approx. 800–1000kg). Spacing: 75cm between ridges × 30cm between tubers. Depth: 10–15cm in furrows.',
      fertilizer: 'Basal: 2 bags (100kg) NPK 17:17:17 or DAP placed in planting furrow and covered with soil before placing tuber. Top Dressing: 1 bag (50kg) CAN applied during 1st earthing up (when plants are 20cm high).',
      organic: 'Apply 5–8 tonnes well-cured cattle manure/acre.',
      irrigation: 'Rain-fed in highland seasons; requires uniform moisture to prevent hollow-heart and growth cracks.',
      pests: 'Potato Tuber Moth (earthing up prevents moth larvae reaching tubers), Aphids (vectors of leafroll virus), Cutworms.',
      diseases: 'Late Blight (Phytophthora infestans - major disease; apply preventive Mancozeb weekly during cool damp weather, switch to systemic Ridomil upon symptoms), Bacterial Wilt (Ralstonia - strictly use certified seed & rotate with maize/brassicas).',
      weeds: '1st Weeding & Earthing-up at 3 weeks; 2nd Earthing-up at 6 weeks to build high ridges covering tubers from sunlight and greening.',
      stages: 'Sprout emergence (10–14 days) ➔ Vegetative (30 days) ➔ Tuber initiation (40–50 days) ➔ Tuber bulking (60–85 days) ➔ Canopy senescence & Skin setting (90–105 days).',
      harvesting: 'Dehaulm (cut foliage) 10–14 days before harvest to harden the tuber skins. Dig carefully with flat forks to avoid bruising. Cure in dark, well-ventilated sheds for 7–10 days before marketing.'
    },
    why: 'Rapid cash crop with massive urban demand for chips, crisps, and fresh consumption.',
    risks: ['Late blight outbreaks in wet cold spells', 'Bacterial wilt from contaminated uncertified seed', 'Price volatility at peak harvest']
  },

  tomato: {
    id: 'tomato',
    name: 'Tomatoes (Anna F1 / Kilele F1 / Terminator)',
    emoji: '🍅',
    category: 'vegetables',
    difficulty: 4,
    cycleDays: 115,
    minLand: 0.25,
    idealLand: [0.25, 3],
    altitudes: ['high', 'medium', 'low'],
    rain: ['reliable', 'moderate', 'low'],
    needsIrrigation: true,

    costItems: {
      labor: 28000,
      fertilizer: 28000,
      seeds: 9500,
      plantingMaterials: 8000, // Staking poles & twines
      landPreparation: 7500,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 24000,
      spraying: 10000,
      transport: 9000,
      other: 6000
    },

    yieldPerAcre: 240,
    unit: 'crate (64kg)',
    priceRange: [2400, 4800],

    agronomy: {
      soil: 'Rich, deep, well-drained sandy loam high in organic matter. Optimal pH 6.0 – 6.8. Requires adequate available calcium.',
      climate: 'Warm sunny weather (20°C – 28°C). Avoid high humidity which promotes fungal leaf blights.',
      regions: 'Kirinyaga (Mwea), Kajiado (Loitokitok), Machakos, Nakuru, Uasin Gishu, Kilifi, Garissa, Meru.',
      planting: 'Raise in seed trays or nursery bed for 25–30 days. Seed rate: 50–100g/acre. Transplant stocky seedlings at 60cm × 45cm or 75cm × 50cm onto raised beds.',
      fertilizer: 'Basal: 1 bag DAP or NPK 17:17:17 at transplanting + 10g well-rotted manure per hole. Top Dressing: CAN (50kg/acre) at 3 weeks + Calcium Nitrate (prevents Blossom End Rot) during flowering. Foliar: Potassium-rich feeds (e.g. Master Fruit / Multi-K) during fruit expansion.',
      organic: 'Apply 5 tonnes well-rotted compost or farmyard manure.',
      irrigation: 'Drip irrigation recommended (avoid overhead sprinkler to prevent leaf wetness and fungal blights). Irrigate 2–3 times per week.',
      pests: 'Tuta absoluta (Tomato Leafminer - monitor pheromone traps, spray Coragen/Belt), Red Spider Mites, Thrips, Whiteflies, Root-knot Nematodes.',
      diseases: 'Early & Late Blight, Bacterial Wilt (Ralstonia), Fusarium Wilt, Tomato Yellow Leaf Curl Virus (TYLCV), Blossom End Rot (Calcium deficiency).',
      weeds: 'Keep beds clean by mulching with dry grass or polythene mulch. Hand-weed carefully around shallow roots.',
      stages: 'Nursery (25 days) ➔ Vegetative (30 days post-transplant) ➔ Flowering & Staking (45 days) ➔ Fruit development (60–90 days) ➔ Harvesting period (95–130 days).',
      harvesting: 'Harvest at breaker or pink stage for distant markets; red ripe for local processing. Pick weekly for 6–8 weeks. Pack in plastic crates rather than wooden boxes to prevent fruit crushing.'
    },
    why: 'Highest gross profit potential per acre in Kenyan commercial horticulture.',
    risks: ['Tuta absoluta infestation', 'Bacterial wilt in infected soil', 'High spray frequency required', 'Price fluctuations']
  },

  sukuma: {
    id: 'sukuma',
    name: 'Sukuma Wiki & Cabbages (Queen F1 / Gloria F1)',
    emoji: '🥬',
    category: 'vegetables',
    difficulty: 1,
    cycleDays: 65,
    minLand: 0.125,
    idealLand: [0.25, 2],
    altitudes: ['high', 'medium', 'low'],
    rain: ['reliable', 'moderate'],
    needsIrrigation: false,

    costItems: {
      labor: 14000,
      fertilizer: 12000,
      seeds: 3500,
      plantingMaterials: 1000,
      landPreparation: 4500,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 4000,
      spraying: 2500,
      transport: 4000,
      other: 2000
    },

    yieldPerAcre: 13000,
    unit: 'bunch',
    priceRange: [25, 45],

    agronomy: {
      soil: 'Fertile, moisture-retentive loams rich in nitrogen and organic matter. Optimal pH 6.0 – 7.0.',
      climate: 'Cool to moderate temperatures (15°C – 22°C). Tolerates heat if irrigated.',
      regions: 'Nationwide — Kiambu, Nyeri, Nakuru, Uasin Gishu, Nyandarua, Kisii, Machakos, Nairobi peri-urban.',
      planting: 'Raise in nursery bed for 4 weeks. Transplant at 60cm × 45cm (Kales) or 60cm × 60cm (Cabbages). Seed rate: 100–150g/acre.',
      fertilizer: 'Basal: 1 bag DAP (50kg/acre) at transplanting. Top Dressing: CAN (50kg/acre) applied in 2 splits (week 3 and week 6), and after every 2nd major harvest.',
      organic: 'Apply 4–6 tonnes manure/acre.',
      irrigation: 'Water every 3–4 days in dry seasons to keep leaves succulent and sweet (water stress causes bitterness and early bolting).',
      pests: 'Diamondback Moth (DBM - major cabbage pest), Aphids (cabbage aphids), Cutworms, Bagrada bugs.',
      diseases: 'Black Rot (Xanthomonas - seed treatment & rotation essential), Clubroot, Downy Mildew.',
      weeds: 'Weed at week 2 and week 5. Shallow cultivation to avoid root pruning.',
      stages: 'Nursery (28 days) ➔ Transplanting ➔ Leaf canopy expansion (30 days) ➔ Continuous leaf picking (from day 50 to day 180).',
      harvesting: 'Harvest mature lower leaves weekly (3–4 leaves per plant). Tie into uniform 1kg bunches and keep in shade. Cabbages harvested when heads are firm.'
    },
    why: 'Fastest weekly cash flow for beginners with continuous harvest over 4–6 months.',
    risks: ['Aphid infestation', 'Local market glut when everyone harvests simultaneously', 'Drought stress']
  },

  onion: {
    id: 'onion',
    name: 'Bulb Onions (Red Creole / Bombay Red / Red Pinoy)',
    emoji: '🧅',
    category: 'vegetables',
    difficulty: 3,
    cycleDays: 140,
    minLand: 0.25,
    idealLand: [0.5, 5],
    altitudes: ['medium', 'low'],
    rain: ['moderate', 'low'],
    needsIrrigation: true,

    costItems: {
      labor: 24000,
      fertilizer: 22000,
      seeds: 11000,
      plantingMaterials: 2000,
      landPreparation: 6500,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 12000,
      spraying: 5500,
      transport: 6500,
      other: 3500
    },

    yieldPerAcre: 140,
    unit: '50kg bag',
    priceRange: [2800, 5200],

    agronomy: {
      soil: 'Friable, free-draining sandy loam to light silt loam. pH 6.0 – 6.8. Compact heavy clays restrict bulb expansion and cause rotting.',
      climate: 'Warm dry conditions during bulbing and ripening (22°C – 30°C). Requires long sunny days.',
      regions: 'Kajiado (Loitokitok), Machakos, Makueni, Nyeri (Karatina), Kirinyaga, Naivasha, Garissa.',
      planting: 'Raise in nursery for 6–8 weeks. Transplant seedlings when pencil-thick. Spacing: 15cm inter-row × 10cm intra-row on 1m raised beds. Seed rate: 1.5–2kg/acre.',
      fertilizer: 'Basal: 1 bag DAP (50kg) + 1 bag NPK 17:17:17 at transplanting. Top Dressing: CAN (50kg) at 4 weeks + Sulfate of Potash (enhances bulb firmness & pungency) at bulbing stage (week 8–10). Avoid excess nitrogen late in season.',
      organic: 'Apply 3–5 tonnes well-decomposed manure before bed formation.',
      irrigation: 'Drip irrigation preferred. Maintain consistent moisture during vegetative and early bulbing; STOP irrigation 2–3 weeks before harvest for curing.',
      pests: 'Onion Thrips (Thrips tabaci - major pest causing silvery leaf streaks; spray Radiant/Belt), Leafminers.',
      diseases: 'Purple Blotch (Alternaria porri), Downy Mildew, Neck Rot (Botrytis).',
      weeds: 'Onions have narrow upright foliage that cannot compete with weeds. Keep beds 100% weed-free through hand-weeding or selective pre-emergence herbicides.',
      stages: 'Nursery (45 days) ➔ Transplanting & Rooting (20 days) ➔ Vegetative (30 days) ➔ Bulbing (35 days) ➔ Neck softening & Maturation (20 days).',
      harvesting: 'Harvest when 70–80% of tops/necks collapse and dry. Pull bulbs and cure under ventilated shade or field windrows for 14–21 days until outer skins are paper-dry and neck is sealed. Grade and store in net bags for up to 4–6 months.'
    },
    why: 'Long storage capability allows farmers to withhold stock and sell during high-price market windows.',
    risks: ['Thrips damage in dry hot spells', 'Neck rot in wet harvests', 'Poor curing reducing shelf life']
  },

  avocado: {
    id: 'avocado',
    name: 'Hass Avocado (Export Grade Grafted)',
    emoji: '🥑',
    category: 'fruits',
    difficulty: 2,
    cycleDays: 1095, // 3 years to commercial fruiting
    minLand: 0.5,
    idealLand: [1, 20],
    altitudes: ['high', 'medium'],
    rain: ['reliable', 'moderate'],
    needsIrrigation: false,

    costItems: {
      labor: 16000,
      fertilizer: 14000,
      seeds: 30000, // Grafted certified seedlings (160 trees/acre @ KES 180)
      plantingMaterials: 4000,
      landPreparation: 7500,
      landLeasing: DEFAULT_LAND_LEASING_PER_ACRE,
      chemicals: 4500,
      spraying: 3000,
      transport: 5000,
      other: 4000
    },

    yieldPerAcre: 6500,
    unit: 'fruit',
    priceRange: [18, 38],

    agronomy: {
      soil: 'Deep (at least 1.5m deep), well-drained, aerated red volcanic loams or sandy loams. Optimal pH 5.5 – 6.5. Highly susceptible to Phytophthora root rot in waterlogged soils.',
      climate: 'Cool to warm subtropical climate (16°C – 26°C). Altitudes: 1200m – 2100m. Annual rainfall: 1000–1600mm.',
      regions: 'Muranga, Kiambu, Meru, Nyeri, Embu, Kisii, Bomet, Uasin Gishu, Nakuru, Trans Nzoia.',
      planting: 'Dig holes 60cm × 60cm × 60cm. Mix topsoil with 2 buckets well-cured manure + 200g DAP or Rock Phosphate. Spacing: 5m × 5m (160 trees/acre) or 6m × 4m. Plant certified grafted Hass seedlings on healthy indigenous rootstocks.',
      fertilizer: 'Young trees: 200g CAN in 3 splits during rainy seasons. Mature trees: 1kg NPK 17:17:17 + 500g CAN + Boron and Zinc foliar sprays during flowering and fruit set.',
      organic: 'Mulch heavily with dry grass or crop residues around tree base (keep mulch 10cm away from trunk).',
      irrigation: 'Water weekly during dry months (20–40 litres/tree/week) during fruit setting and expansion.',
      pests: 'Fruit Fly (Bactrocera dorsalis - use protein bait traps & ME pheromone lures), False Codling Moth (FCM), Thrips, Scales.',
      diseases: 'Phytophthora Root Rot (ensure zero waterlogging, apply Fosetyl-Al drench), Anthracnose, Cercospora Spot.',
      weeds: 'Keep tree basin clean by hand-slashing and mulching. Intercrop with beans or vegetables during the first 3 years.',
      stages: 'Planting ➔ Vegetative canopy development (Years 1–2) ➔ First flowering (Month 24) ➔ Commercial harvest (Year 3+) ➔ Peak production (Years 6–25+).',
      harvesting: 'Harvest when fruit reaches minimum dry matter content (21–23%) and skin turns from bright green to matte dark green. Clip fruit with 0.5cm stalk intact. Pack in refrigerated export crates.'
    },
    why: 'Multi-decade asset yielding high foreign exchange export returns and strong domestic demand.',
    risks: ['3-year wait to commercial crop', 'Root rot in heavy un-drained soils', 'Strict export phytosanitary grading']
  }
};

export const ENTERPRISES = Object.values(CROP_PROFILES);

/* ========================================================= SCORING & RECOMMENDATION */
export function recommend({ county, landSize, budget, experience, goal, water }) {
  const zone = zoneFor(county);
  const acres = Number(landSize) || 1;
  const money = Number(budget) || 50000;

  const scored = ENTERPRISES.map((e) => {
    let score = 50;
    const reasons = [];
    const warnings = [];

    // Climate & Altitude Fit
    if (e.altitudes.includes(zone.altitude)) {
      score += 20;
      reasons.push(`Optimal for ${county}'s ${zone.altitude} altitude environment`);
    } else {
      score -= 30;
      warnings.push(`${county} is ${zone.altitude} altitude — sub-optimal for this enterprise`);
    }

    // Rainfall Fit
    if (e.rain.includes(zone.rain)) {
      score += 15;
      if (zone.rain === 'low') reasons.push('High drought resilience in low rainfall conditions');
    } else {
      score -= 20;
      warnings.push(`Rainfall in ${county} is ${zone.rain} — this crop requires supplementary moisture`);
    }

    // Water & Irrigation
    if (e.needsIrrigation) {
      if (water === 'yes') { score += 12; reasons.push('Reliable water source unlocks high-value horticultural returns'); }
      else if (water === 'sometimes') { score -= 10; warnings.push('Requires steady water; seasonal supply carries risk'); }
      else { score -= 35; warnings.push('Strictly requires irrigation; not suitable for rain-fed only'); }
    } else if (water === 'no') {
      score += 8;
      reasons.push('Reliable rain-fed enterprise — no irrigation infrastructure needed');
    }

    // Land Size Fit
    if (acres < e.minLand) {
      score -= 40;
      warnings.push(`Requires at least ${e.minLand} acre; your plot is ${acres} acre`);
    } else {
      const [lo, hi] = e.idealLand;
      if (acres >= lo && acres <= hi) { score += 15; reasons.push(`${acres} acre(s) is optimal for commercial management`); }
    }

    // Experience Fit
    const expLevel = { none: 1, some: 2, experienced: 3 }[experience] || 1;
    if (e.difficulty <= expLevel + 1) {
      score += 15;
      if (e.difficulty <= 2) reasons.push('Beginner-friendly with established agronomic support');
    } else {
      score -= 25;
      warnings.push(`Demanding management (difficulty ${e.difficulty}/5) for a first-time farmer`);
    }

    // Budget Calculation
    const costing = buildCosting(e, acres);
    if (money > 0) {
      if (costing.total <= money) {
        score += 20;
        reasons.push(`Fits within your KES ${money.toLocaleString('en-KE')} investment budget`);
      } else if (costing.total <= money * 1.3) {
        score -= 5;
        warnings.push(`Slightly above budget (requires ~KES ${costing.total.toLocaleString('en-KE')})`);
      } else {
        score -= 35;
        warnings.push(`Capital intensive — requires ~KES ${costing.total.toLocaleString('en-KE')}`);
      }
    }

    // Goal Match
    if (goal === 'quick' && e.cycleDays <= 90) { score += 25; reasons.push(`Fast cash turnover — first harvest in ~${e.cycleDays} days`); }
    if (goal === 'profit') {
      const profit = projectProfit(e, acres);
      if (profit.margin > 40) { score += 25; reasons.push(`High gross profit margin (~${Math.round(profit.margin)}%)`); }
    }

    return {
      enterprise: e,
      score,
      reasons,
      warnings,
      costing,
      profit: projectProfit(e, acres),
      agronomy: e.agronomy
    };
  });

  return scored
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((r, i) => ({ ...r, rank: i + 1, confidence: Math.min(98, Math.max(50, Math.round(r.score))) }));
}

/* ========================================================= COSTING ENGINE */
/**
 * Generates an itemized, non-combined budget with the 10 distinct categories.
 */
export function buildCosting(e, acres = 1) {
  const items = e.costItems || {};
  const leasingCost = Math.round((items.landLeasing || DEFAULT_LAND_LEASING_PER_ACRE) * acres);

  const lines = [
    { key: 'labor',             label: 'Labor (Planting, Weeding, Harvesting)', perAcre: items.labor || 0,             total: Math.round((items.labor || 0) * acres) },
    { key: 'fertilizer',        label: 'Fertilizer (Basal & Top Dressing)',     perAcre: items.fertilizer || 0,        total: Math.round((items.fertilizer || 0) * acres) },
    { key: 'seeds',             label: 'Seeds / Certified Seed Stock',          perAcre: items.seeds || 0,             total: Math.round((items.seeds || 0) * acres) },
    { key: 'plantingMaterials', label: 'Planting Materials & Inoculants',       perAcre: items.plantingMaterials || 0, total: Math.round((items.plantingMaterials || 0) * acres) },
    { key: 'landPreparation',   label: 'Land Preparation (Ploughing & Harrowing)', perAcre: items.landPreparation || 0, total: Math.round((items.landPreparation || 0) * acres) },
    { key: 'landLeasing',       label: 'Land Leasing (Annual Estimate)',        perAcre: items.landLeasing || DEFAULT_LAND_LEASING_PER_ACRE, total: leasingCost },
    { key: 'chemicals',         label: 'Chemicals (Fungicides & Insecticides)', perAcre: items.chemicals || 0,         total: Math.round((items.chemicals || 0) * acres) },
    { key: 'spraying',          label: 'Spraying Operations & Equipment',       perAcre: items.spraying || 0,          total: Math.round((items.spraying || 0) * acres) },
    { key: 'transport',         label: 'Transport & Post-Harvest Handling',     perAcre: items.transport || 0,         total: Math.round((items.transport || 0) * acres) },
    { key: 'other',             label: 'Other Contingencies & Levies',          perAcre: items.other || 0,             total: Math.round((items.other || 0) * acres) }
  ].filter(l => l.total > 0);

  const total = lines.reduce((sum, l) => sum + l.total, 0);
  return {
    lines,
    total,
    perAcre: Math.round(total / acres),
    landLeasingRate: DEFAULT_LAND_LEASING_PER_ACRE
  };
}

export function projectProfit(e, acres = 1) {
  const costing = buildCosting(e, acres);
  const cost = costing.total;
  const [lowP, highP] = e.priceRange;
  const midP = (lowP + highP) / 2;
  const totalYield = Math.round(e.yieldPerAcre * acres);

  const revLow = Math.round(totalYield * lowP);
  const revMid = Math.round(totalYield * midP);
  const revHigh = Math.round(totalYield * highP);

  const profitLow = revLow - cost;
  const profitMid = revMid - cost;
  const profitHigh = revHigh - cost;

  return {
    cost,
    totalYield,
    unit: e.unit,
    revLow, revMid, revHigh,
    profitLow, profitMid, profitHigh,
    margin: revMid > 0 ? (profitMid / revMid) * 100 : 0,
    breakEvenPrice: totalYield > 0 ? Math.round(cost / totalYield) : 0,
    roi: cost > 0 ? (profitMid / cost) * 100 : 0
  };
}

/* ======================================================== DYNAMIC CALENDAR */
/**
 * Generates a realistic, dynamic week-by-week calendar starting from a given date.
 * Avoids 1-week gaps between buying inputs and planting day (2–3 days gap).
 */
export function buildCalendar(e, startDate = new Date()) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const steps = [];
  const start = new Date(startDate);

  const add = (dayOffset, title, detail, stage = 'Field Activity') => {
    const d = new Date(start);
    d.setDate(d.getDate() + dayOffset);
    steps.push({
      date: d,
      dateString: `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`,
      dayOffset,
      stage,
      title,
      detail
    });
  };

  const c = e.cycleDays;

  // Realistic Pre-Planting Timeline
  add(-14, 'Land Preparation', 'Deep ploughing, harrowing to fine tilth, and taking soil samples for pH analysis.', 'Pre-Planting');
  add(-3,  'Buy Certified Inputs', 'Purchase certified seeds, basal fertilizer, inoculants and fungicides 2–3 days before planting day.', 'Procurement');
  add(0,   'Planting Day', `Plant at recommended spacing and depth with basal fertilizer (5cm away from seed).`, 'Planting');

  // Crop-Specific Milestones
  if (e.id === 'beans') {
    add(7,   'Germination & Seedling Emergence', 'Check seedling stand. Scout for bean fly symptoms (stem swelling/yellowing).', 'Early Vegetative');
    add(18,  'First Weeding & Shallow Hoeing', 'Weed while soil is dry (avoid weeding wet plants to prevent Anthracnose).', 'Weeding');
    add(35,  'Flowering Stage', 'Monitor for flower thrips and pod borers. AVOID high nitrogen fertilizer to promote heavy pod set.', 'Flowering');
    add(55,  'Pod Filling', 'Pod expansion stage. Maintain soil moisture.', 'Podding');
    add(75,  'Pre-Harvest Buyer Linkage', 'Line up buyers and prepare clean raised drying tarpaulins.', 'Market Linkage');
    add(c,   'Harvesting', `Harvest when 90% of pods turn yellow-brown. Hand-pull in morning hours. Target: ~${e.yieldPerAcre} bags/acre.`, 'Harvest');
    add(c + 7, 'Threshing, Drying & PICS Bagging', 'Thresh on canvas, dry to 12% moisture, and store in hermetic bags.', 'Post-Harvest');
  } else if (e.id === 'potato') {
    add(10,  'Sprout Emergence', 'Check sprout emergence across furrows.', 'Emergence');
    add(21,  '1st Weeding & High Ridge Earthing-Up', 'Build soil ridges around plants to promote stolon development and prevent greening.', 'Earthing Up');
    add(40,  'Tuber Initiation & Late Blight Prevention', 'Apply preventive fungicide (Mancozeb). Scout for late blight on leaves.', 'Crop Protection');
    add(60,  '2nd Earthing-Up & CAN Top-Dressing', 'Build high ridges and apply CAN. Maintain uniform soil moisture.', 'Tuber Bulking');
    add(85,  'Dehaulming (Cutting Foliage)', 'Cut foliage 10–14 days before digging to harden tuber skins and stop disease transmission.', 'Skin Setting');
    add(c,   'Tuber Digging & Harvesting', `Dig carefully with flat forks to prevent skin damage. Expected yield: ~${e.yieldPerAcre} bags/acre.`, 'Harvest');
    add(c + 7, 'Shade Curing & Storage', 'Cure in dark ventilated room for 7–10 days before market dispatch.', 'Post-Harvest');
  } else if (e.id === 'tomato') {
    add(21,  'Staking & Pruning', 'Install sturdy staking poles and prune lower suckers to improve airflow.', 'Canopy Management');
    add(35,  'Flowering & Calcium-Nitrate Feed', 'Apply Calcium-Nitrate to prevent Blossom End Rot. Install Tuta absoluta pheromone traps.', 'Nutrient Management');
    add(60,  'Fruit Bulking & Potassium Boost', 'Apply Potassium-rich foliar feed to enhance fruit size, color and shelf life.', 'Fruit Expansion');
    add(85,  'First Harvest Picking', 'Harvest at breaker/pink stage for transport. Expected total: ~240 crates/acre over 8 weeks.', 'Harvest');
  } else {
    // Standard Cereals / Vegetables
    add(Math.round(c * 0.1), 'Germination Check & Gap Filling', 'Inspect field stand and gap-fill missing hills within first 10 days.', 'Vegetative');
    add(Math.round(c * 0.2), 'First Weeding', 'Keep field weed-free during the critical yield-determination window.', 'Weeding');
    add(Math.round(c * 0.3), 'Top Dressing & Pest Scouting', 'Apply CAN/Urea top-dressing. Scout for armyworm and leaf pests.', 'Nutrient Management');
    add(Math.round(c * 0.5), 'Second Weeding & Foliar Feed', 'Clean weeding and disease protection.', 'Crop Maintenance');
    add(Math.round(c * 0.75), 'Pre-Harvest Market Linkage', 'Confirm buyer and market logistics with SokoShamba.', 'Market Linkage');
    add(c,   'Harvest Day', `Target yield: ~${e.yieldPerAcre} ${e.unit} per acre.`, 'Harvest');
    add(c + 10, 'Drying, Grading & Market Dispatch', 'Proper drying and grading to maximize price per unit.', 'Post-Harvest');
  }

  return steps;
}

/* ===================================================== ACTION PLAN */
export function buildActionPlan(rec, ctx) {
  const e = rec.enterprise;
  const plan = [];

  plan.push({
    icon: '💰',
    title: 'Sort your money first',
    body: `You need about KES ${rec.costing.total.toLocaleString('en-KE')} for ${ctx.landSize || 1} acre(s). ` +
      (ctx.budget && ctx.budget < rec.costing.total
        ? `You said you have KES ${Number(ctx.budget).toLocaleString('en-KE')} — consider starting with a smaller area (${Math.max(e.minLand, (Number(ctx.budget) / rec.costing.perAcre)).toFixed(2)} acres) rather than borrowing.`
        : `Keep 15% aside as a buffer for surprises like an extra spray or a labour shortage.`)
  });

  plan.push({
    icon: '🧪',
    title: 'Test your soil',
    body: 'A soil test costs KES 1,500-3,500 and tells you exactly what fertilizer you need. Most Kenyan soils are acidic (below pH 5.5) which locks up applied fertilizer.'
  });

  plan.push({
    icon: '🛒',
    title: 'Buy certified inputs 2-3 days early',
    body: `Purchase certified seed and planting fertilizer 2-3 days before planting day to avoid last-minute price spikes or stockouts.`
  });

  plan.push({
    icon: '🤝',
    title: 'Confirm your buyer & logistics',
    body: 'Line up your buyers and transport arrangements in advance before peak harvest season.'
  });

  return plan;
}
