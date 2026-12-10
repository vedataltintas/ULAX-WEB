import { distanceBetween, geohashForLocation, geohashQueryBounds } from 'geofire-common';
import { PackageType, VehicleType } from '../types/logistics';

export const COMMISSION_RATE = 0.18; // %18 platform komisyonu, %82 kurye hak edişi
export const COURIER_SEARCH_RADIUS_METERS = 5000; // 5 km GeoHash yarıçapı
export const MIN_GPS_UPDATE_METERS = 50; // Maliyet optimizasyonu: minimum 50m yer değiştirme

export interface TariffConfig {
  baseFee: number;
  perKmFee: number;
  minTotal: number;
  requiredVehicle: VehicleType;
}

export const TARIFFS: Record<PackageType, TariffConfig> = {
  envelope: {
    baseFee: 65,
    perKmFee: 14,
    minTotal: 85,
    requiredVehicle: 'moto',
  },
  small_box: {
    baseFee: 95,
    perKmFee: 18,
    minTotal: 120,
    requiredVehicle: 'moto',
  },
  pallet: {
    baseFee: 290,
    perKmFee: 34,
    minTotal: 380,
    requiredVehicle: 'panel_van',
  },
};

export interface PricingBreakdown {
  baseFee: number;
  distanceFee: number;
  totalPrice: number;
  commission: number;
  courierEarning: number;
  requiredVehicle: VehicleType;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function calculateDeliveryPrice(
  packageType: PackageType,
  distanceKm: number
): PricingBreakdown {
  const tariff = TARIFFS[packageType];
  const safeKm = Math.max(0.5, Number.isFinite(distanceKm) ? distanceKm : 1);
  const rawDistanceFee = safeKm * tariff.perKmFee;
  const rawTotal = Math.max(tariff.minTotal, tariff.baseFee + rawDistanceFee);
  const totalPrice = round2(rawTotal);
  const commission = round2(totalPrice * COMMISSION_RATE);
  const courierEarning = round2(totalPrice - commission);

  return {
    baseFee: tariff.baseFee,
    distanceFee: round2(rawDistanceFee),
    totalPrice,
    commission,
    courierEarning,
    requiredVehicle: tariff.requiredVehicle,
  };
}

export function generateDeliveryPin(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return String(num);
}

export function computeGeohash(lat: number, lng: number): string {
  return geohashForLocation([lat, lng]);
}

export function computeGeohashBounds(lat: number, lng: number, radiusMeters = COURIER_SEARCH_RADIUS_METERS): [string, string][] {
  return geohashQueryBounds([lat, lng], radiusMeters);
}

export function computeDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const km = distanceBetween([lat1, lng1], [lat2, lng2]);
  return Math.round(km * 1000);
}

export function computeDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return round2(distanceBetween([lat1, lng1], [lat2, lng2]));
}

export function formatTRY(amount: number, lang: 'tr' | 'en' = 'tr'): string {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatKm(km: number, lang: 'tr' | 'en' = 'tr'): string {
  const num = lang === 'en' ? km.toFixed(1) : km.toFixed(1).replace('.', ',');
  return `${num} km`;
}

export function formatDurationMin(minutes: number, lang: 'tr' | 'en' = 'tr'): string {
  const rounded = Math.max(1, Math.round(minutes));
  if (lang === 'en') {
    if (rounded < 60) return `${rounded} min`;
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    return m > 0 ? `${h} hr ${m} min` : `${h} hr`;
  }
  if (rounded < 60) return `${rounded} dk`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h} sa ${m} dk` : `${h} sa`;
}
