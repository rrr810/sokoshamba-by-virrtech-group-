/**
 * map.js — Detailed Street-Level Kenya Delivery GPS Route & Mapping
 * Uses OpenStreetMap Nominatim Geocoding + Leaflet for exact town/village coordinates.
 */

export const KENYA_COORDS = {
  'nairobi': [-1.286389, 36.817223],
  'westlands': [-1.2683, 36.8042],
  'embakasi': [-1.3197, 36.9142],
  'kapseret': [0.4406, 35.2367],
  'kimurgor': [0.4682, 35.2155],
  'moiben': [0.8167, 35.3833],
  'eldoret': [0.514277, 35.26978],
  'kapsoya': [0.5211, 35.3012],
  'pioneer': [0.5056, 35.2789],
  'huruma': [0.5342, 35.2514],
  'langas': [0.4789, 35.2891],
  'turbo': [0.6333, 35.0500],
  'kapsabet': [0.2042, 35.1056],
  'nakuru': [-0.303099, 36.080025],
  'naivasha': [-0.7172, 36.4310],
  'njoro': [-0.3396, 35.9416],
  'ruaka': [-1.2056, 36.7778],
  'kiambu': [-1.1714, 36.8356],
  'thika': [-1.0333, 37.0694],
  'machakos': [-1.5177, 37.2634],
  'mombasa': [-4.0435, 39.6682],
  'kisumu': [-0.0917, 34.768],
  'kitale': [1.0157, 35.0062],
  'trans nzoia': [1.0157, 35.0062],
  'kakamega': [0.2827, 34.7519],
  'bungoma': [0.5696, 34.5584],
  'kericho': [-0.3689, 35.2863],
  'bomet': [-0.7813, 35.3416],
  'meru': [0.0463, 37.6559],
  'nyeri': [-0.4197, 36.9501],
  'uasin gishu': [0.514277, 35.26978]
};

const geocodeCache = new Map();

/**
 * Real-time street/village geocoding using OpenStreetMap Nominatim
 */
export async function geocodeLocation(query, countyHint = 'Kenya') {
  if (!query) return [-1.286389, 36.817223];
  const clean = query.trim().toLowerCase();
  
  if (geocodeCache.has(clean)) return geocodeCache.get(clean);

  // 1. Check local dictionary
  for (const [key, coords] of Object.entries(KENYA_COORDS)) {
    if (clean.includes(key)) {
      geocodeCache.set(clean, coords);
      return coords;
    }
  }

  // 2. Query OpenStreetMap Nominatim for exact real-world Kenya GPS coordinates
  try {
    const searchUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query + ' ' + countyHint + ' Kenya')}&format=json&limit=1`;
    const res = await fetch(searchUrl, { headers: { 'User-Agent': 'SokoShamba-AgriApp/1.0' } });
    const data = await res.json();
    if (data && data.length > 0) {
      const coords = [parseFloat(data[0].lat), parseFloat(data[0].lon)];
      geocodeCache.set(clean, coords);
      return coords;
    }
  } catch (_) {}

  return [0.514277, 35.26978];
}

export function getCoordinates(name, fallback = [-1.286389, 36.817223]) {
  if (!name) return fallback;
  const clean = String(name).trim().toLowerCase();
  for (const [key, coords] of Object.entries(KENYA_COORDS)) {
    if (clean.includes(key) || key.includes(clean)) {
      return coords;
    }
  }
  return fallback;
}

export function calculateDistanceKm(c1, c2) {
  const [lat1, lon1] = c1;
  const [lat2, lon2] = c2;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(3, Math.round(R * c));
}

let leafletPromise = null;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => resolve(window.L);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return leafletPromise;
}

/**
 * Render Glovo/Uber-Style Interactive Live Route Map
 */
export async function renderRouteMap(container, {
  pickupLocation = 'Kapseret Farm Depot',
  pickupCounty = 'Uasin Gishu',
  dropoffLocation = 'Kimurgor Primary',
  dropoffCounty = 'Uasin Gishu',
  status = 'Out for Delivery',
  riderName = 'Kevin Kipchirchir',
  riderPhone = '+254740793959'
} = {}) {
  if (!container) return;

  const pCoords = await geocodeLocation(pickupLocation, pickupCounty);
  const dCoords = await geocodeLocation(dropoffLocation, dropoffCounty);
  const distance = calculateDistanceKm(pCoords, dCoords);
  const estMins = Math.max(10, Math.round(distance * 1.6));

  container.style.position = 'relative';
  container.style.height = '340px';
  container.style.borderRadius = 'var(--radius-lg, 12px)';
  container.style.overflow = 'hidden';
  container.style.border = '1px solid var(--border, #cbd5e1)';

  const mapDivId = 'map-' + Math.random().toString(36).substr(2, 9);
  const isOutForDelivery = ['Out for Delivery', 'picked_up', 'In Transit'].includes(status);
  const isDelivered = ['Delivered', 'Confirmed by Buyer'].includes(status);

  container.innerHTML = `
    <div id="${mapDivId}" style="width:100%;height:100%;min-height:340px;background:#f8fafc"></div>
    
    <!-- Top Live Ticker -->
    <div style="position:absolute;top:12px;left:12px;right:12px;z-index:1000;display:flex;justify-content:space-between;align-items:center;background:rgba(255,255,255,0.96);backdrop-filter:blur(6px);padding:10px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,0.12);border:1px solid #cbd5e1">
      <div style="display:flex;align-items:center;gap:8px">
        <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#10b981;box-shadow:0 0 0 4px rgba(16,185,129,0.3);animation:pulseDot 1.5s infinite"></span>
        <strong style="font-size:13px;color:#0f172a">${isDelivered ? '🎯 Arrived & Delivered' : isOutForDelivery ? '🛵 Rider is on the way!' : '🧑‍🌾 Rider assigned'}</strong>
      </div>
      <span class="badge ${isDelivered ? 'badge--green' : 'badge--info'}" style="font-size:11px;font-weight:700">
        ${isDelivered ? 'Delivered' : `ETA: ~${estMins} mins (${distance} km)`}
      </span>
    </div>

    <!-- Bottom Rider Contact Bar -->
    <div style="position:absolute;bottom:12px;left:12px;right:12px;z-index:1000;background:rgba(255,255,255,0.96);backdrop-filter:blur(6px);padding:10px 14px;border-radius:10px;box-shadow:0 4px 14px rgba(0,0,0,0.12);display:flex;justify-content:space-between;align-items:center;border:1px solid #cbd5e1">
      <div>
        <div style="font-size:11px;color:#64748b">Assigned Delivery Rider</div>
        <strong style="font-size:14px;color:#0f172a">🛵 ${escapeHtml(riderName)}</strong>
      </div>
      <div style="display:flex;gap:6px">
        <a href="tel:${escapeHtml(riderPhone)}" class="btn btn--outline btn--sm" style="padding:6px 12px;font-size:12px">📞 Call</a>
        <a href="https://wa.me/${String(riderPhone).replace(/[^\d]/g, '')}?text=Hi%20${encodeURIComponent(riderName)}!%20Checking%20on%20my%20SokoShamba%20delivery." target="_blank" rel="noopener" class="btn btn--primary btn--sm" style="padding:6px 12px;font-size:12px;background:#25D366;border-color:#25D366">💬 WhatsApp</a>
      </div>
    </div>
  `;

  const L = await loadLeaflet();
  if (L && document.getElementById(mapDivId)) {
    try {
      const map = L.map(mapDivId, { zoomControl: true, attributionControl: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

      const farmIcon = L.divIcon({
        html: `<div style="background:#0f5132;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 4px 10px rgba(0,0,0,0.3);border:3px solid #fff">🧑‍🌾</div>`,
        iconSize: [34, 34], iconAnchor: [17, 17]
      });

      const buyerIcon = L.divIcon({
        html: `<div style="background:#2563eb;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 4px 10px rgba(0,0,0,0.3);border:3px solid #fff">🏠</div>`,
        iconSize: [34, 34], iconAnchor: [16, 16]
      });

      const riderIcon = L.divIcon({
        html: `<div style="background:#10b981;color:#fff;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 0 0 6px rgba(16,185,129,0.35);border:3px solid #fff;">🛵</div>`,
        iconSize: [38, 38], iconAnchor: [19, 19]
      });

      L.marker(pCoords, { icon: farmIcon }).addTo(map).bindPopup(`<strong>Pickup:</strong> ${pickupLocation}`);
      L.marker(dCoords, { icon: buyerIcon }).addTo(map).bindPopup(`<strong>Delivery to:</strong> ${dropoffLocation}`);

      const progress = isDelivered ? 1 : isOutForDelivery ? 0.65 : 0.2;
      const rLat = pCoords[0] + (dCoords[0] - pCoords[0]) * progress;
      const rLon = pCoords[1] + (dCoords[1] - pCoords[1]) * progress;
      const riderMarker = L.marker([rLat, rLon], { icon: riderIcon }).addTo(map).bindPopup(`<strong>Rider:</strong> ${riderName}`);

      const polyline = L.polyline([pCoords, dCoords], { color: '#0f5132', weight: 5, opacity: 0.85, dashArray: '8, 8' }).addTo(map);
      map.fitBounds(polyline.getBounds(), { padding: [60, 60] });

      if (isOutForDelivery) {
        let step = 0;
        setInterval(() => {
          step = (step + 1) % 100;
          const prog = 0.5 + Math.sin(step * 0.1) * 0.18;
          riderMarker.setLatLng([pCoords[0] + (dCoords[0] - pCoords[0]) * prog, pCoords[1] + (dCoords[1] - pCoords[1]) * prog]);
        }, 700);
      }

      return map;
    } catch (_) {}
  }
}

function escapeHtml(str = '') {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
