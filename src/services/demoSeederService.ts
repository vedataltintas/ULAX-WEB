import {
  doc,
  GeoPoint,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calculateDeliveryPrice,
  computeDistanceMeters,
  computeGeohash,
} from '../lib/pricing';
import { VehicleType } from '../types/logistics';

export type DemoPersonaId = 'demo_customer_1' | 'demo_courier_moto_1' | 'demo_courier_van_1';

export interface DemoPersonaConfig {
  id: DemoPersonaId;
  label: string;
  shortLabel: string;
  subtitle: string;
  role: 'customer' | 'courier';
  defaultView: 'tracking' | 'courier';
  vehicleType?: VehicleType;
}

export const DEMO_PERSONAS: Record<DemoPersonaId, DemoPersonaConfig> = {
  demo_customer_1: {
    id: 'demo_customer_1',
    label: 'Müşteri Olarak Gir (Demo Müşteri)',
    shortLabel: 'Demo Müşteri',
    subtitle: 'Selin Karaca · Bireysel Gönderici (Bursa)',
    role: 'customer',
    defaultView: 'tracking',
  },
  demo_courier_moto_1: {
    id: 'demo_courier_moto_1',
    label: 'Motokurye Olarak Gir (Demo Moto)',
    shortLabel: 'Demo Moto',
    subtitle: 'Emre Demir · 16 ULA 101 (Osmangazi)',
    role: 'courier',
    defaultView: 'courier',
    vehicleType: 'moto',
  },
  demo_courier_van_1: {
    id: 'demo_courier_van_1',
    label: 'Kapalı Van Kurye Olarak Gir (Demo Van)',
    shortLabel: 'Demo Van',
    subtitle: 'Kaan Arslan · 16 VAN 303 (Nilüfer)',
    role: 'courier',
    defaultView: 'courier',
    vehicleType: 'panel_van',
  },
};

export const BURSA_CENTER = { lat: 40.1955, lng: 29.0405 };

const DEMO_USERS = [
  {
    uid: 'demo_customer_1',
    role: 'customer' as const,
    fullName: 'Selin Karaca',
    phone: '+90 532 410 16 01',
    email: 'selin.karaca@ulax.com.tr',
    walletBalance: 450,
  },
  {
    uid: 'demo_customer_2',
    role: 'customer' as const,
    fullName: 'Anadolu Tekstil A.S.',
    phone: '+90 224 441 16 02',
    email: 'lojistik@anadolutekstil.ulax.com.tr',
    walletBalance: 3250,
  },
];

const DEMO_COURIERS = [
  {
    uid: 'demo_courier_moto_1',
    fullName: 'Emre Demir',
    phone: '+90 532 510 16 11',
    vehicleType: 'moto' as const,
    plateNumber: '16 ULA 101',
    licenseClass: 'A2',
    documentRef: 'P1-2026-160101',
    lat: 40.1885,
    lng: 29.061,
    isOnline: true,
    isVerified: true,
    verificationStatus: 'approved' as const,
    rejectionReason: '',
    adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
  },
  {
    uid: 'demo_courier_moto_2',
    fullName: 'Mert Aydin',
    phone: '+90 533 520 16 22',
    vehicleType: 'moto' as const,
    plateNumber: '16 ULA 202',
    licenseClass: 'A2',
    documentRef: 'P1-2026-160202',
    lat: 40.1952,
    lng: 29.0548,
    isOnline: true,
    isVerified: true,
    verificationStatus: 'approved' as const,
    rejectionReason: '',
    adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
  },
  {
    uid: 'demo_courier_van_1',
    fullName: 'Kaan Arslan',
    phone: '+90 535 530 16 33',
    vehicleType: 'panel_van' as const,
    plateNumber: '16 VAN 303',
    licenseClass: 'B + SRC4',
    documentRef: 'K1-2026-160303',
    lat: 40.218,
    lng: 28.9835,
    isOnline: true,
    isVerified: true,
    verificationStatus: 'approved' as const,
    rejectionReason: '',
    adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
  },
  {
    uid: 'demo_courier_van_2',
    fullName: 'Serkan Kaya',
    phone: '+90 536 540 16 44',
    vehicleType: 'panel_van' as const,
    plateNumber: '16 VAN 404',
    licenseClass: 'B + SRC4',
    documentRef: 'K1-2026-160404',
    lat: 40.2125,
    lng: 28.969,
    isOnline: true,
    isVerified: true,
    verificationStatus: 'approved' as const,
    rejectionReason: '',
    adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
  },
  {
    uid: 'demo_courier_review_1',
    fullName: 'Burak Yildiz',
    phone: '+90 538 550 16 55',
    vehicleType: 'moto' as const,
    plateNumber: '16 ULA 505',
    licenseClass: 'A2',
    documentRef: 'P1-2026-160505',
    lat: 40.204,
    lng: 29.028,
    isOnline: false,
    isVerified: false,
    verificationStatus: 'under_review' as const,
    rejectionReason: '',
    adminNotice: '',
  },
];

const DEMO_ORDERS = [
  {
    orderId: 'demo_order_1',
    customerId: 'demo_customer_1',
    customerName: 'Selin Karaca',
    packageType: 'envelope' as const,
    packageNote: 'Acil noter evraki — 3. kat resepsiyona teslim edilebilir.',
    pickupAddress: 'Altiparmak Caddesi No:42, Osmangazi, Bursa',
    pickupLat: 40.1975,
    pickupLng: 29.051,
    dropoffAddress: 'Fatih Sultan Mehmet Bulvari No:18, Nilufer, Bursa',
    dropoffLat: 40.2095,
    dropoffLng: 29.012,
    distanceKm: 4.2,
    durationMin: 12,
    deliveryPin: '4816',
  },
  {
    orderId: 'demo_order_2',
    customerId: 'demo_customer_2',
    customerName: 'Anadolu Tekstil A.S.',
    packageType: 'small_box' as const,
    packageNote: 'Orta boy kumas numune kolisi (6 kg) — dik tasinmalidir.',
    pickupAddress: 'Cekirge Caddesi No:75, Osmangazi, Bursa',
    pickupLat: 40.207,
    pickupLng: 29.0345,
    dropoffAddress: 'Ataturk Caddesi Heykel Is Hani, Osmangazi, Bursa',
    dropoffLat: 40.183,
    dropoffLng: 29.0685,
    distanceKm: 4.6,
    durationMin: 14,
    deliveryPin: '7294',
  },
  {
    orderId: 'demo_order_3',
    customerId: 'demo_customer_2',
    customerName: 'Anadolu Tekstil A.S.',
    packageType: 'pallet' as const,
    packageNote: '1 adet euro palet hazir giyim kolisi — depo rampasindan yukleme.',
    pickupAddress: 'Ataevler Sanayi Bolgesi 2. Cadde, Nilufer, Bursa',
    pickupLat: 40.2285,
    pickupLng: 28.9635,
    dropoffAddress: 'Ozluce Bulvari Ticaret Merkezi B Blok, Nilufer, Bursa',
    dropoffLat: 40.205,
    dropoffLng: 28.932,
    distanceKm: 5.1,
    durationMin: 15,
    deliveryPin: '6150',
  },
];

export interface SeedResult {
  usersCount: number;
  couriersCount: number;
  ordersCount: number;
}

/**
 * Resets and seeds the Bursa Osmangazi & Nilüfer demo scenario atomically
 * using Firestore writeBatch (2 customers, 4 verified online couriers, 3 searching orders).
 */
export async function seedOrResetDemoScenario(): Promise<SeedResult> {
  // Step 1: Remove any prior demo docs so fresh serverTimestamp() createdAt passes strict rules
  try {
    const cleanupBatch = writeBatch(db);
    for (const u of DEMO_USERS) {
      cleanupBatch.delete(doc(db, 'users', u.uid));
    }
    for (const c of DEMO_COURIERS) {
      cleanupBatch.delete(doc(db, 'couriers', c.uid));
    }
    for (const o of DEMO_ORDERS) {
      cleanupBatch.delete(doc(db, 'orders', o.orderId));
    }
    await cleanupBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'demo_seed_cleanup');
  }

  // Step 2: Write all 9 demo documents atomically with GeoPoint + GeoHash
  try {
    const seedBatch = writeBatch(db);

    for (const u of DEMO_USERS) {
      seedBatch.set(doc(db, 'users', u.uid), {
        uid: u.uid,
        role: u.role,
        fullName: u.fullName,
        phone: u.phone,
        email: u.email,
        walletBalance: u.walletBalance,
        fcmToken: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const c of DEMO_COURIERS) {
      seedBatch.set(doc(db, 'couriers', c.uid), {
        uid: c.uid,
        fullName: c.fullName,
        phone: c.phone,
        vehicleType: c.vehicleType,
        plateNumber: c.plateNumber,
        licenseClass: c.licenseClass,
        documentRef: c.documentRef,
        isOnline: c.isOnline,
        isVerified: c.isVerified,
        verificationStatus: c.verificationStatus,
        rejectionReason: c.rejectionReason,
        adminNotice: c.adminNotice,
        documents: {
          driverLicenseUrl: `demo://driver-license/${c.uid}`,
          vehicleRegistrationUrl: `demo://vehicle-registration/${c.uid}`,
          criminalRecordUrl: `demo://criminal-record/${c.uid}`,
          commercialCertificateUrl: `demo://commercial-cert/${c.uid}`,
        },
        location: {
          geopoint: new GeoPoint(c.lat, c.lng),
          geohash: computeGeohash(c.lat, c.lng),
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const o of DEMO_ORDERS) {
      const pricing = calculateDeliveryPrice(o.packageType, o.distanceKm);
      seedBatch.set(doc(db, 'orders', o.orderId), {
        orderId: o.orderId,
        customerId: o.customerId,
        customerName: o.customerName,
        courierId: null,
        courierName: null,
        courierPlate: null,
        packageType: o.packageType,
        packageNote: o.packageNote,
        requiredVehicle: pricing.requiredVehicle,
        pickup: {
          address: o.pickupAddress,
          geopoint: new GeoPoint(o.pickupLat, o.pickupLng),
          geohash: computeGeohash(o.pickupLat, o.pickupLng),
        },
        dropoff: {
          address: o.dropoffAddress,
          geopoint: new GeoPoint(o.dropoffLat, o.dropoffLng),
        },
        courierLocation: null,
        distanceKm: o.distanceKm,
        durationMin: o.durationMin,
        price: pricing.totalPrice,
        commission: pricing.commission,
        courierEarning: pricing.courierEarning,
        status: 'searching',
        deliveryPin: o.deliveryPin,
        createdAt: serverTimestamp(),
        acceptedAt: null,
        pickedUpAt: null,
        deliveredAt: null,
        updatedAt: serverTimestamp(),
      });
    }

    await seedBatch.commit();

    return {
      usersCount: DEMO_USERS.length,
      couriersCount: DEMO_COURIERS.length,
      ordersCount: DEMO_ORDERS.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demo_seed_batch');
  }
}

/**
 * Advances a GPS coordinate by `stepMeters` (default 200m) toward a target coordinate.
 */
export function advanceCoordinateTowardTarget(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  stepMeters = 200
): { lat: number; lng: number; movedMeters: number; remainingMeters: number } {
  const totalMeters = computeDistanceMeters(fromLat, fromLng, toLat, toLng);
  if (totalMeters <= stepMeters || totalMeters === 0) {
    return {
      lat: toLat,
      lng: toLng,
      movedMeters: totalMeters,
      remainingMeters: 0,
    };
  }
  const ratio = stepMeters / totalMeters;
  const nextLat = fromLat + (toLat - fromLat) * ratio;
  const nextLng = fromLng + (toLng - fromLng) * ratio;
  const remainingMeters = computeDistanceMeters(nextLat, nextLng, toLat, toLng);
  return {
    lat: nextLat,
    lng: nextLng,
    movedMeters: stepMeters,
    remainingMeters,
  };
}

/**
 * Simulates a rival demo courier grabbing a searching order in Firestore
 * so the user can test our runTransaction conflict protection.
 */
export async function simulateRivalCourierClaim(
  orderId: string,
  requiredVehicle: VehicleType
): Promise<{ rivalName: string; rivalPlate: string }> {
  const rival =
    requiredVehicle === 'panel_van'
      ? DEMO_COURIERS.find((c) => c.uid === 'demo_courier_van_2')!
      : DEMO_COURIERS.find((c) => c.uid === 'demo_courier_moto_2')!;

  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      courierId: rival.uid,
      courierName: rival.fullName,
      courierPlate: rival.plateNumber,
      courierLocation: {
        geopoint: new GeoPoint(rival.lat, rival.lng),
        geohash: computeGeohash(rival.lat, rival.lng),
      },
      status: 'accepted',
      acceptedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { rivalName: rival.fullName, rivalPlate: rival.plateNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
