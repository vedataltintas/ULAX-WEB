import { GeoPoint, Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'courier' | 'admin';
export type VehicleType = 'moto' | 'panel_van';
export type PackageType = 'envelope' | 'small_box' | 'pallet';
export type OrderStatus = 'searching' | 'accepted' | 'picked_up' | 'delivered' | 'cancelled';
export type VerificationStatus = 'pending' | 'under_review' | 'approved' | 'rejected';

export type CourierDocumentKey =
  | 'driverLicenseUrl'
  | 'vehicleRegistrationUrl'
  | 'criminalRecordUrl'
  | 'commercialCertificateUrl';

export interface CourierDocuments {
  driverLicenseUrl: string;
  vehicleRegistrationUrl: string;
  criminalRecordUrl: string;
  commercialCertificateUrl: string;
}

export const EMPTY_COURIER_DOCUMENTS: CourierDocuments = {
  driverLicenseUrl: '',
  vehicleRegistrationUrl: '',
  criminalRecordUrl: '',
  commercialCertificateUrl: '',
};

export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export interface GeoLocationData {
  geopoint: GeoPoint;
  geohash: string;
}

export interface PickupLocation {
  address: string;
  geopoint: GeoPoint;
  geohash: string;
}

export interface DropoffLocation {
  address: string;
  geopoint: GeoPoint;
}

export interface UserProfile {
  uid: string;
  role: UserRole;
  fullName: string;
  phone: string;
  email: string;
  walletBalance: number;
  fcmToken?: string | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CourierProfile {
  uid: string;
  fullName: string;
  phone?: string;
  vehicleType: VehicleType;
  plateNumber: string;
  licenseClass: string;
  documentRef: string;
  isOnline: boolean;
  isVerified: boolean;
  verificationStatus?: VerificationStatus;
  rejectionReason?: string;
  adminNotice?: string;
  documents?: CourierDocuments;
  location: GeoLocationData;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export function getEffectiveVerificationStatus(courier: CourierProfile): VerificationStatus {
  if (courier.verificationStatus) return courier.verificationStatus;
  return courier.isVerified ? 'approved' : 'pending';
}

export function getCourierDocuments(courier: CourierProfile): CourierDocuments {
  return {
    driverLicenseUrl: courier.documents?.driverLicenseUrl ?? '',
    vehicleRegistrationUrl: courier.documents?.vehicleRegistrationUrl ?? '',
    criminalRecordUrl: courier.documents?.criminalRecordUrl ?? '',
    commercialCertificateUrl: courier.documents?.commercialCertificateUrl ?? '',
  };
}

export interface OrderRecord {
  orderId: string;
  customerId: string;
  customerName: string;
  courierId: string | null;
  courierName: string | null;
  courierPlate: string | null;
  packageType: PackageType;
  packageNote: string;
  requiredVehicle: VehicleType;
  pickup: PickupLocation;
  dropoff: DropoffLocation;
  courierLocation: GeoLocationData | null;
  distanceKm: number;
  durationMin: number;
  price: number;
  commission: number;
  courierEarning: number;
  status: OrderStatus;
  deliveryPin: string;
  createdAt: Timestamp | null;
  acceptedAt: Timestamp | null;
  pickedUpAt: Timestamp | null;
  deliveredAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface SelectedAddress {
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
}

// Validation limits synchronized verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  fullNameMin: 2,
  fullNameMax: 100,
  phoneMax: 24,
  phonePattern: /^(\+?[0-9\s\-()]{0,24})$/,
  plateMin: 4,
  plateMax: 20,
  platePattern: /^[A-Z0-9\s-]+$/,
  licenseMin: 1,
  licenseMax: 32,
  documentRefMin: 2,
  documentRefMax: 80,
  addressMin: 2,
  addressMax: 240,
  packageNoteMax: 240,
  geohashMax: 16,
  pinPattern: /^[0-9]{4}$/,
} as const;

export function sanitizeFullName(raw: string): string {
  const cleaned = raw.trim().slice(0, SCHEMA_LIMITS.fullNameMax);
  return cleaned.length >= SCHEMA_LIMITS.fullNameMin ? cleaned : 'ULAX Kullanıcısı';
}

export function sanitizePhone(raw: string): string {
  const cleaned = raw.replace(/[^+0-9\s\-()]/g, '').trim().slice(0, SCHEMA_LIMITS.phoneMax);
  return SCHEMA_LIMITS.phonePattern.test(cleaned) ? cleaned : '';
}

export function sanitizePlate(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s-]/g, '')
    .trim()
    .slice(0, SCHEMA_LIMITS.plateMax);
}

export function sanitizeAddress(raw: string): string {
  const cleaned = raw.trim().slice(0, SCHEMA_LIMITS.addressMax);
  return cleaned.length >= SCHEMA_LIMITS.addressMin ? cleaned : 'Seçili Konum';
}

export function sanitizeNote(raw: string): string {
  return raw.trim().slice(0, SCHEMA_LIMITS.packageNoteMax);
}

export const PACKAGE_LABELS: Record<PackageType, { title: string; subtitle: string; vehicle: VehicleType; maxWeight: string }> = {
  envelope: {
    title: 'Zarf / Evrak',
    subtitle: 'Sözleşme, fatura, anahtar veya küçük zarflar',
    vehicle: 'moto',
    maxWeight: 'En fazla 2 kg',
  },
  small_box: {
    title: 'Küçük Koli',
    subtitle: 'E-ticaret paketi, elektronik veya orta boy kutu',
    vehicle: 'moto',
    maxWeight: 'En fazla 15 kg',
  },
  pallet: {
    title: 'Kapalı Van / Palet',
    subtitle: 'Büyük koliler, ticari sevkiyat ve ağır yükler',
    vehicle: 'panel_van',
    maxWeight: 'En fazla 750 kg',
  },
};

export const VEHICLE_LABELS: Record<VehicleType, string> = {
  moto: 'Moto Kurye',
  panel_van: 'Panel Van',
};

export const STATUS_META: Record<OrderStatus, { label: string; colorClass: string; stepIndex: number }> = {
  searching: { label: 'Kurye Aranıyor', colorClass: 'text-amber-700', stepIndex: 0 },
  accepted: { label: 'Kurye Yolda', colorClass: 'text-blue-700', stepIndex: 1 },
  picked_up: { label: 'Paket Teslim Alındı', colorClass: 'text-indigo-700', stepIndex: 2 },
  delivered: { label: 'Teslim Edildi', colorClass: 'text-emerald-700', stepIndex: 3 },
  cancelled: { label: 'İptal Edildi', colorClass: 'text-red-700', stepIndex: -1 },
};

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { label: string; colorClass: string }
> = {
  pending: { label: 'Evrak Bekleniyor', colorClass: 'text-slate-600' },
  under_review: { label: 'İnceleniyor', colorClass: 'text-amber-700' },
  approved: { label: 'Onaylı', colorClass: 'text-emerald-700' },
  rejected: { label: 'Reddedildi', colorClass: 'text-red-700' },
};

export interface RequiredDocSpec {
  key: CourierDocumentKey;
  title: string;
  description: string;
  required: boolean;
  accept: string;
}

export function getRequiredCourierDocs(vehicleType: VehicleType): RequiredDocSpec[] {
  return [
    {
      key: 'driverLicenseUrl',
      title: 'Sürücü Belgesi (Ehliyet)',
      description:
        vehicleType === 'moto'
          ? 'A1 veya A2 sınıfı ehliyetinizin ön/arka net fotoğrafı'
          : 'B sınıfı ehliyet ve SRC4 belgenizin net fotoğrafı',
      required: true,
      accept: 'image/*,application/pdf',
    },
    {
      key: 'vehicleRegistrationUrl',
      title: 'Araç Ruhsatı (Tescil Belgesi)',
      description: 'Plaka ve şasi numarasının okunaklı olduğu araç ruhsatı görseli',
      required: true,
      accept: 'image/*,application/pdf',
    },
    {
      key: 'criminalRecordUrl',
      title: 'Adli Sicil Kaydı (e-Devlet)',
      description: 'Barkodlu güncel e-Devlet Adli Sicil belgesi (PDF veya ekran görüntüsü)',
      required: true,
      accept: 'application/pdf,image/*',
    },
    {
      key: 'commercialCertificateUrl',
      title:
        vehicleType === 'panel_van'
          ? 'K1 Yetki Belgesi / Vergi Levhası'
          : 'P1 Yetki Belgesi / Vergi Levhası',
      description:
        vehicleType === 'panel_van'
          ? 'Ticari panel van taşımacılığı için zorunlu K1 belgesi veya vergi levhası'
          : 'Motokurye P1 yetki belgesi veya şahıs şirketi vergi levhası (isteğe bağlı)',
      required: vehicleType === 'panel_van',
      accept: 'application/pdf,image/*',
    },
  ];
}
