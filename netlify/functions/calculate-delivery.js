/**
 * calculate-delivery.js — Netlify Serverless Function for Secure Delivery Calculation
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 *
 * Formula: Delivery Fee = Base Vehicle Fee + (Distance × Vehicle Rate) + (Weight × Weight Rate)
 * CORS restricted to sokoshamba.co.ke
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://sokoshamba.co.ke',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const DEFAULT_DELIVERY_RATES = {
  boda: { id: 'boda', name: 'Boda-boda (Motorcycle)', maxPayloadKg: 30, baseFee: 80, perKmRate: 25, perKgRate: 2.0 },
  car: { id: 'car', name: 'Car / Tuk-tuk / Pickup (1 Ton)', maxPayloadKg: 1000, baseFee: 250, perKmRate: 40, perKgRate: 1.5 },
  canter: { id: 'canter', name: 'Canter / 3-Ton Truck', maxPayloadKg: 3500, baseFee: 800, perKmRate: 75, perKgRate: 1.0 },
  lorry: { id: 'lorry', name: 'Heavy Lorry / Transit Truck', maxPayloadKg: 20000, baseFee: 1800, perKmRate: 120, perKgRate: 0.6 }
};

function getVehicle(weight) {
  const w = Number(weight) || 1;
  if (w <= 30) return DEFAULT_DELIVERY_RATES.boda;
  if (w <= 1000) return DEFAULT_DELIVERY_RATES.car;
  if (w <= 3500) return DEFAULT_DELIVERY_RATES.canter;
  return DEFAULT_DELIVERY_RATES.lorry;
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: CORS_HEADERS };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS_HEADERS, body: 'Method Not Allowed' };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const distanceKm = Math.max(1, Math.min(2000, Number(body.distanceKm) || 15));
    const weightKg = Math.max(1, Math.min(50000, Number(body.weightKg) || 10));
    const vehicle = body.vehicle || null;

    // Validate vehicle parameter
    const v = (vehicle && DEFAULT_DELIVERY_RATES[vehicle]) ? DEFAULT_DELIVERY_RATES[vehicle] : getVehicle(weightKg);
    const distanceCost = distanceKm * v.perKmRate;
    const weightCost = weightKg * v.perKgRate;
    const totalFee = Math.max(100, Math.round(v.baseFee + distanceCost + weightCost));

    const platformServiceFee = 70; // Fixed KES 70 per order

    return {
      statusCode: 200,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ok: true,
        vehicle: v.name,
        vehicleId: v.id,
        baseFee: v.baseFee,
        distanceKm,
        perKmRate: v.perKmRate,
        distanceCost,
        weightKg,
        perKgRate: v.perKgRate,
        weightCost,
        deliveryFee: totalFee,
        platformServiceFee,
        formula: `KES ${v.baseFee} (Base) + (${distanceKm} km × KES ${v.perKmRate}) + (${weightKg} kg × KES ${v.perKgRate}) = KES ${totalFee}`
      })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
