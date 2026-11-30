/**
 * geo.js — county-level Geolocation & GPS tracking helpers
 * SokoShamba by VirrTech
 *
 * Used by:
 *  - checkout (distance estimation without asking the buyer for km)
 *  - rider dashboard (live GPS pings to Supabase)
 *  - buyer order tracking (map + ETA)
 */

/* Approximate county / market-town centroids (lat, lng).
   Town-level entries take priority over the county fallback. */
export const TOWN_COORDS = {
  eldoret: [-0.5143, 35.2698], kitale: [1.0157, 35.0062], mwea: [-0.6833, 37.3667],
  olkalou: [-0.2667, 36.3667], ndaragwa: [-0.1833, 36.4167], kiambu: [-1.1714, 36.8356],
  thika: [-1.0333, 37.0693], limuru: [-1.1133, 36.6425], machakos: [-1.5177, 37.2634],
  kangundo: [-1.3167, 37.3667], athiriver: [-1.4565, 36.9784], nakuru: [-0.3031, 36.0800],
  naivasha: [-0.7167, 36.4359], nanyuki: [0.0167, 37.0731], meru: [0.0463, 37.6559],
  wote: [-1.7809, 37.6281], kilifi: [-3.6305, 39.8499], busia: [0.4608, 34.1115],
  bungoma: [0.5635, 34.5606], kisii: [-0.6773, 34.7796], kapsabet: [0.2029, 35.1050],
  narok: [-1.0878, 35.8711], nyeri: [-0.4169, 36.9515], muranga: [-0.7210, 37.1526],
  isinya: [-1.6833, 36.8500], ngong: [-1.3667, 36.6500], embu: [-0.5390, 37.4574],
  kajiado: [-1.8522, 36.7768], nairobi: [-1.2921, 36.8219], mombasa: [-4.0435, 39.6682],
  kericho: [-0.3689, 35.2863], bomet: [-0.7894, 35.3416], kisumu: [-0.0917, 34.7680]
};

export const COUNTY_COORDS = {
  'uasin gishu': [-0.5143, 35.2698], 'trans nzoia': [1.0157, 35.0062], kirinyaga: [-0.4989, 37.2808],
  nyandarua: [-0.3833, 36.3667], kiambu: [-1.1714, 36.8356], machakos: [-1.5177, 37.2634],
  nakuru: [-0.3031, 36.0800], laikipia: [0.0500, 37.0000], meru: [0.0463, 37.6559],
  makueni: [-1.7809, 37.6281], kilifi: [-3.6305, 39.8499], busia: [0.4608, 34.1115],
  bungoma: [0.5635, 34.5606], kisii: [-0.6773, 34.7796], nandi: [0.2029, 35.1050],
  narok: [-1.0878, 35.8711], nyeri: [-0.4169, 36.9515], muranga: [-0.7210, 37.1526],
  kajiado: [-1.8522, 36.7768], embu: [-0.5390, 37.4574], nairobi: [-1.2921, 36.8219],
  mombasa: [-4.0435, 39.6682], kericho: [-0.3689, 35.2863], bomet: [-0.7894, 35.3416],
  kisumu: [-0.0917, 34.7680]
};

const norm = (v) => String(v || '').trim().toLowerCase().replace(/\s+/g, '');

const NOISE = /\b(farm|depot|depots|town|centre|center|market|stage|road|rd|junction|estate|gate|street|st)\b/g;

/** Split "Eldoret, Uasin Gishu Farm Depot" into candidate place names. */
function candidates(place) {
  return String(place || '')
    .split(/[,/|·]/)
    .map(p => p.replace(NOISE, ' ').trim())
    .filter(Boolean);
}

/**
 * Resolve coordinates for a place string, a county, or a messy
 * "Town, County Farm Depot" style label.
 */
export function coordsFor(place, county) {
  // 1. Exact town match
  const direct = TOWN_COORDS[norm(place)];
  if (direct) return { lat: direct[0], lng: direct[1], label: place };

  // 2. Try each comma-separated segment as a town, then as a county
  for (const cand of candidates(place)) {
    const t = TOWN_COORDS[norm(cand)];
    if (t) return { lat: t[0], lng: t[1], label: cand };
    const c = COUNTY_COORDS[norm(cand)];
    if (c) return { lat: c[0], lng: c[1], label: cand };
  }

  // 3. Explicit county
  const cc = COUNTY_COORDS[norm(county)];
  if (cc) return { lat: cc[0], lng: cc[1], label: county };

  return null;
}

/** Haversine distance in km. */
export function haversineKm(a, b) {
  if (!a || !b) return 0;
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const la1 = a.lat * Math.PI / 180;
  const la2 = b.lat * Math.PI / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

/**
 * Road distance between two places. Road distance in Kenya runs ~1.25x
 * straight-line; we keep a floor so short routes still price sensibly.
 */
export function roadDistanceKm(from, to) {
  const direct = haversineKm(from, to);
  if (!direct) return 0;
  return Math.max(5, Math.round(direct * 1.25));
}

/** Distance between origin/destination place names (county-aware). */
export function estimateRouteKm(originPlace, originCounty, destPlace, destCounty) {
  const a = coordsFor(originPlace, originCounty);
  const b = coordsFor(destPlace, destCounty);
  if (!a || !b) return null;
  return { km: roadDistanceKm(a, b), from: a, to: b };
}

/** Progress of a moving point along a straight origin→destination line (0-100). */
export function progressAlongRoute(origin, dest, current) {
  if (!origin || !dest || !current) return 0;
  const total = haversineKm(origin, dest);
  if (!total) return 0;
  const remaining = haversineKm(current, dest);
  return Math.max(0, Math.min(100, Math.round((1 - remaining / total) * 100)));
}

/** One-off browser geolocation read. */
export function getCurrentPosition({ timeout = 12000, highAccuracy = true } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported on this device.'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        speedKmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : null,
        heading: pos.coords.heading
      }),
      (err) => reject(new Error(err.message || 'Location permission denied.')),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge: 5000 }
    );
  });
}

/** Continuous GPS watch. Returns a stop() function. */
export function watchPosition(onFix, onError) {
  if (!navigator.geolocation) { onError?.(new Error('Geolocation is not supported on this device.')); return () => {}; }
  const id = navigator.geolocation.watchPosition(
    (pos) => onFix({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      speedKmh: pos.coords.speed ? Math.round(pos.coords.speed * 3.6 * 10) / 10 : null,
      heading: pos.coords.heading
    }),
    (err) => onError?.(new Error(err.message || 'Location unavailable.')),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 4000 }
  );
  return () => navigator.geolocation.clearWatch(id);
}

/** Simple ETA estimate given remaining km and average speed. */
export function estimateEta(remainingKm, avgSpeedKmh = 35) {
  const minutes = Math.max(1, Math.round((remainingKm / Math.max(5, avgSpeedKmh)) * 60));
  return minutes;
}

export function formatEta(minutes) {
  if (minutes == null) return '—';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
