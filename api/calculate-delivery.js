/**
 * calculate-delivery.js — Vercel Serverless Function
 * SokoShamba by VirrTech
 */
const RATES = {
  boda: { id: 'boda', name: 'Boda-boda (Motorcycle)', maxPayloadKg: 30, baseFee: 80, perKmRate: 25, perKgRate: 2.0 },
  car: { id: 'car', name: 'Car / Tuk-tuk / Pickup (1 Ton)', maxPayloadKg: 1000, baseFee: 250, perKmRate: 40, perKgRate: 1.5 },
  canter: { id: 'canter', name: 'Canter / 3-Ton Truck', maxPayloadKg: 3500, baseFee: 800, perKmRate: 75, perKgRate: 1.0 },
  lorry: { id: 'lorry', name: 'Heavy Lorry / Transit Truck', maxPayloadKg: 20000, baseFee: 1800, perKmRate: 120, perKgRate: 0.6 }
};

function getVehicle(w) {
  if (w <= 30) return RATES.boda;
  if (w <= 1000) return RATES.car;
  if (w <= 3500) return RATES.canter;
  return RATES.lorry;
}

export default function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { distanceKm, weightKg, vehicle } = req.body;
    const dist = Math.max(1, Math.min(2000, Number(distanceKm) || 15));
    const weight = Math.max(1, Math.min(50000, Number(weightKg) || 10));
    const v = (vehicle && RATES[vehicle]) ? RATES[vehicle] : getVehicle(weight);
    const totalFee = Math.max(100, Math.round(v.baseFee + (dist * v.perKmRate) + (weight * v.perKgRate)));

    return res.status(200).json({
      ok: true, vehicle: v.name, vehicleId: v.id, baseFee: v.baseFee,
      distanceKm: dist, perKmRate: v.perKmRate, distanceCost: dist * v.perKmRate,
      weightKg: weight, perKgRate: v.perKgRate, weightCost: weight * v.perKgRate,
      deliveryFee: totalFee, platformServiceFee: 70,
      formula: `KES ${v.baseFee} (Base) + (${dist} km × KES ${v.perKmRate}) + (${weight} kg × KES ${v.perKgRate}) = KES ${totalFee}`
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
