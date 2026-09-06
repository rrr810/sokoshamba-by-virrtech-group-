/**
 * pricing.js — SokoShamba Transparent Agribusiness Financial & Logistics Engine.
 * SokoShamba by VirrTech (https://sokoshamba.co.ke)
 * 
 * Core Formulas:
 * 1. Delivery Fee = Base Vehicle Fee + (Distance × Vehicle Rate) + (Weight × Weight Rate)
 * 2. SokoShamba Platform Service Fee = Fixed KES 70 per order
 * 3. Total Amount Paid by Buyer = Produce Subtotal + Calculated Delivery Fee + KES 70 Service Fee
 * 4. Farmer 95% Net Escrow Payout = Produce Subtotal - 5% Farmer Commission
 * 5. All vehicle rates, base fees, and weight rates are configurable by Admin.
 */

import { read, write, KEYS } from './storage.js';

export const FARMER_COMMISSION_RATE = 0.05; // 5% Platform Commission
export const BUYER_SERVICE_FEE_FLAT = 70;   // Fixed KES 70 per order

/**
 * Default Configurable Delivery Rates per Vehicle Class
 */
export const DEFAULT_DELIVERY_RATES = {
  boda: {
    id: 'boda',
    name: 'Boda-boda (Motorcycle)',
    icon: '🏍️',
    maxPayloadKg: 30,       // Up to 30kg
    baseFee: 80,            // Base Vehicle Fee
    perKmRate: 25,          // KES per km
    perKgRate: 2.0,         // KES per kg
    desc: 'Light parcels, herbs, vegetables (up to 30kg)'
  },
  car: {
    id: 'car',
    name: 'Car / Tuk-tuk / Pickup (1 Ton)',
    icon: '🚚',
    maxPayloadKg: 1000,     // 31kg - 1,000kg (e.g. 96kg order handled by car)
    baseFee: 250,           // Base Vehicle Fee
    perKmRate: 40,          // KES per km
    perKgRate: 1.5,         // KES per kg
    desc: 'Medium cargo 31kg - 1,000kg (~1 to 11 bags of 90kg produce)'
  },
  canter: {
    id: 'canter',
    name: 'Canter / 3-Ton Truck',
    icon: '🚛',
    maxPayloadKg: 3500,     // 1,001kg - 3,500kg
    baseFee: 800,           // Base Vehicle Fee
    perKmRate: 75,          // KES per km
    perKgRate: 1.0,         // KES per kg
    desc: 'Heavy cargo 1,001kg - 3,500kg (~12 to 40 bags of produce)'
  },
  lorry: {
    id: 'lorry',
    name: 'Heavy Lorry / Transit Truck (10+ Tonnes)',
    icon: '🚛',
    maxPayloadKg: 20000,    // > 3,500kg
    baseFee: 1800,          // Base Vehicle Fee
    perKmRate: 120,         // KES per km
    perKgRate: 0.6,         // KES per kg
    desc: 'Bulk commercial transit > 3,500kg (50 to 200+ bags)'
  }
};

/**
 * Retrieves active delivery rates (from storage or defaults)
 */
export function getActiveDeliveryRates() {
  const custom = read(KEYS.settings, {})?.deliveryRates;
  if (custom && custom.boda && custom.car && custom.canter && custom.lorry) {
    return custom;
  }
  return DEFAULT_DELIVERY_RATES;
}

/**
 * Saves customized delivery rates (Admin only)
 */
export function saveActiveDeliveryRates(newRates) {
  const s = read(KEYS.settings, {});
  s.deliveryRates = newRates;
  write(KEYS.settings, s);
  return newRates;
}

/**
 * Calculates Buyer Service Fee: Fixed KES 70 flat per order
 */
export function calculateBuyerServiceFee(subtotal) {
  const amount = Math.max(0, Number(subtotal) || 0);
  if (!amount) return 0;
  return BUYER_SERVICE_FEE_FLAT;
}

/**
 * Calculates Farmer Commission (5% of Product Subtotal)
 */
export function calculateFarmerCommission(subtotal) {
  const amount = Math.max(0, Number(subtotal) || 0);
  return Math.round(amount * FARMER_COMMISSION_RATE);
}

/**
 * Calculates Farmer Net Payout (Product Subtotal - 5% Commission)
 */
export function calculateFarmerPayout(subtotal) {
  const amount = Math.max(0, Number(subtotal) || 0);
  return Math.max(0, amount - calculateFarmerCommission(amount));
}

/**
 * Determines appropriate vehicle method based on total cargo weight
 */
export function getRecommendedVehicle(weightKg, customRates = null) {
  const rates = customRates || getActiveDeliveryRates();
  const w = Math.max(1, Number(weightKg) || 1);

  if (w <= Number(rates.boda.maxPayloadKg || 30)) return rates.boda;
  if (w <= Number(rates.car.maxPayloadKg || 1000)) return rates.car;
  if (w <= Number(rates.canter.maxPayloadKg || 3500)) return rates.canter;
  return rates.lorry;
}

/**
 * Calculates accurate total cargo weight from items
 */
export function estimateCargoWeight(items) {
  const weights = {
    'kg': 1, '90kg bag': 90, '50kg bag': 50, 'crate': 25, 'tray': 2,
    'litre': 1, 'bunch': 3, 'piece': 5, 'head': 300, 'tonne': 1000, 'acre': 5, 'day': 5
  };
  return (items || []).reduce((sum, i) => sum + (weights[i.unit] || 5) * (Number(i.qty) || 1), 0);
}

/**
 * CORE DELIVERY FORMULA:
 * Delivery Fee = Base Vehicle Fee + (Distance × Vehicle Rate) + (Weight × Weight Rate)
 */
export function calculateDelivery({
  distanceKm = 15,
  weightKg = 10,
  vehicle = null,
  customRates = null
} = {}) {
  const rates = customRates || getActiveDeliveryRates();
  const dist = Math.max(1, Number(distanceKm) || 15);
  const weight = Math.max(1, Number(weightKg) || 10);

  // Match vehicle by weight if not manually forced
  let selectedMethod = getRecommendedVehicle(weight, rates);
  if (vehicle && rates[vehicle]) {
    selectedMethod = rates[vehicle];
  }

  const baseFee = Number(selectedMethod.baseFee || 100);
  const perKm = Number(selectedMethod.perKmRate || 30);
  const perKg = Number(selectedMethod.perKgRate || 1.5);

  const distanceCost = dist * perKm;
  const weightCost = weight * perKg;

  // Formula: Base + (Distance * Vehicle Rate) + (Weight * Weight Rate)
  const totalCalculated = baseFee + distanceCost + weightCost;
  const totalFee = Math.max(100, Math.round(totalCalculated));

  // Rider Fair Commission (5% for <= 500, 8% for > 500)
  const platformCut = totalFee <= 500 ? Math.round(totalFee * 0.05) : Math.round(totalFee * 0.08);
  const riderEarns = totalFee - platformCut;

  return {
    methodId: selectedMethod.id,
    methodName: selectedMethod.name,
    icon: selectedMethod.icon,
    maxPayloadKg: selectedMethod.maxPayloadKg,
    baseFee,
    perKmRate: perKm,
    perKgRate: perKg,
    distanceKm: dist,
    weightKg: weight,
    distanceCost: Math.round(distanceCost),
    weightCost: Math.round(weightCost),
    totalFee,
    riderEarns,
    platformCut,
    vehicleRequired: selectedMethod.id,
    formula: `KES ${baseFee} (Base) + (${dist} km × KES ${perKm}) + (${weight} kg × KES ${perKg}) = ${formatKES(totalFee)}`
  };
}

/**
 * Calculates complete order financials:
 * Total = Product Subtotal + Delivery Fee + Fixed KES 70 Service Fee
 */
export function calculateOrderFinancials({ subtotal = 0, delivery = 0 } = {}) {
  const prodSubtotal = Math.max(0, Number(subtotal) || 0);
  const deliveryFee = typeof delivery === 'object'
    ? Number(delivery.totalFee || 0)
    : Math.max(0, Number(delivery) || 0);

  const buyerServiceFee = calculateBuyerServiceFee(prodSubtotal); // Fixed KES 70
  const total = prodSubtotal + buyerServiceFee + deliveryFee;

  const commission = calculateFarmerCommission(prodSubtotal);
  const farmerNetPayout = calculateFarmerPayout(prodSubtotal);

  return {
    subtotal: prodSubtotal,
    buyerServiceFee,
    deliveryFee,
    total,
    farmerCommissionRate: FARMER_COMMISSION_RATE,
    farmerCommission: commission,
    farmerNetPayout,
    sokoShambaRevenue: buyerServiceFee + commission
  };
}

export function formatKES(value) {
  return `KES ${Number(value || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 0
  })}`;
}

export const VEHICLE_CLASSES = Object.values(DEFAULT_DELIVERY_RATES);
