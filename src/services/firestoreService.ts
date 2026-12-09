import {
  collection,
  doc,
  GeoPoint,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  calculateDeliveryPrice,
  computeDistanceMeters,
  computeGeohash,
  computeGeohashBounds,
  COURIER_SEARCH_RADIUS_METERS,
  generateDeliveryPin,
  MIN_GPS_UPDATE_METERS,
} from '../lib/pricing';
import {
  CourierDocumentKey,
  CourierProfile,
  EMPTY_COURIER_DOCUMENTS,
  getCourierDocuments,
  getRequiredCourierDocs,
  OrderRecord,
  PackageType,
  sanitizeAddress,
  sanitizeFullName,
  sanitizeNote,
  sanitizePhone,
  sanitizePlate,
  SelectedAddress,
  UserProfile,
  UserRole,
  VehicleType,
} from '../types/logistics';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'pedroalenzinho@gmail.com';
export const DEFAULT_ISTANBUL_CENTER = { lat: 41.0082, lng: 28.9784 };

export function isBootstrappedAdmin(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
}

export async function ensureUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const initialRole: UserRole = isBootstrappedAdmin(params.email) ? 'admin' : 'customer';
      await setDoc(ref, {
        uid: params.uid,
        role: initialRole,
        fullName: sanitizeFullName(params.displayName || params.email.split('@')[0] || 'Kullanıcı'),
        phone: '',
        email: params.email.slice(0, 160),
        walletBalance: 0,
        fcmToken: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { fullName: string; phone: string; role?: 'customer' | 'courier' | 'admin' }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      fullName: sanitizeFullName(updates.fullName),
      phone: sanitizePhone(updates.phone),
      updatedAt: serverTimestamp(),
    };
    if (updates.role) {
      payload.role = updates.role;
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserFcmToken(uid: string, fcmToken: string): Promise<void> {
  const cleaned = fcmToken.trim().slice(0, 256);
  if (!cleaned) return;
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fcmToken: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function registerOrUpdateCourierProfile(params: {
  uid: string;
  fullName: string;
  phone?: string;
  vehicleType: VehicleType;
  plateNumber: string;
  licenseClass: string;
  documentRef: string;
  lat: number;
  lng: number;
  isAdminUser: boolean;
}): Promise<void> {
  const path = `couriers/${params.uid}`;
  const ref = doc(db, 'couriers', params.uid);
  const plate = sanitizePlate(params.plateNumber);
  if (plate.length < 4) {
    throw new Error('Lütfen geçerli bir araç plakası girin (ör. 16 ULA 101).');
  }
  const licenseClass = params.licenseClass.trim().slice(0, 32) || 'A2';
  const documentRef = params.documentRef.trim().slice(0, 80);
  if (documentRef.length < 2) {
    throw new Error('Lütfen ehliyet / P1-K1 belge numarasını girin.');
  }
  const phone = sanitizePhone(params.phone ?? '');
  const location = {
    geopoint: new GeoPoint(params.lat, params.lng),
    geohash: computeGeohash(params.lat, params.lng),
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: params.uid,
        fullName: sanitizeFullName(params.fullName),
        phone,
        vehicleType: params.vehicleType,
        plateNumber: plate,
        licenseClass,
        documentRef,
        isOnline: false,
        isVerified: false,
        verificationStatus: 'pending',
        rejectionReason: '',
        adminNotice: '',
        documents: { ...EMPTY_COURIER_DOCUMENTS },
        location,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        fullName: sanitizeFullName(params.fullName),
        phone,
        vehicleType: params.vehicleType,
        plateNumber: plate,
        licenseClass,
        documentRef,
        isVerified: false,
        verificationStatus: 'pending',
        rejectionReason: '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCourierDocumentUrl(
  courier: CourierProfile,
  docKey: CourierDocumentKey,
  url: string
): Promise<void> {
  const path = `couriers/${courier.uid}`;
  const currentDocs = getCourierDocuments(courier);
  const nextDocs = {
    ...currentDocs,
    [docKey]: url.trim().slice(0, 1024),
  };

  try {
    await updateDoc(doc(db, 'couriers', courier.uid), {
      documents: nextDocs,
      verificationStatus: 'pending',
      isVerified: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitCourierDocumentsForReview(courier: CourierProfile): Promise<void> {
  const docs = getCourierDocuments(courier);
  const specs = getRequiredCourierDocs(courier.vehicleType);
  const missing = specs.filter((s) => s.required && !docs[s.key]);
  if (missing.length > 0) {
    throw new Error(`Eksik zorunlu belgeler var: ${missing.map((m) => m.title).join(', ')}`);
  }

  const path = `couriers/${courier.uid}`;
  try {
    await updateDoc(doc(db, 'couriers', courier.uid), {
      documents: docs,
      verificationStatus: 'under_review',
      rejectionReason: '',
      isVerified: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCourierOnlineAndLocation(params: {
  courier: CourierProfile;
  isOnline: boolean;
  lat: number;
  lng: number;
  forceLocationWrite?: boolean;
  activeOrderIds?: string[];
}): Promise<{ locationWritten: boolean; movedMeters: number }> {
  const prevLat = params.courier.location.geopoint.latitude;
  const prevLng = params.courier.location.geopoint.longitude;
  const movedMeters = computeDistanceMeters(prevLat, prevLng, params.lat, params.lng);
  const onlineChanged = params.courier.isOnline !== params.isOnline;
  const hasActiveOrder = Boolean(params.activeOrderIds && params.activeOrderIds.length > 0);

  // Cost Optimization Rule (Roadmap 3.3):
  // Update courier location only if online status changed, forced explicitly,
  // or moved >= 50 meters (or has active order with movement).
  const shouldWriteLocation =
    params.forceLocationWrite || movedMeters >= MIN_GPS_UPDATE_METERS || onlineChanged;

  if (!shouldWriteLocation) {
    return { locationWritten: false, movedMeters };
  }

  const nextLocation = {
    geopoint: new GeoPoint(params.lat, params.lng),
    geohash: computeGeohash(params.lat, params.lng),
  };

  const courierPath = `couriers/${params.courier.uid}`;
  try {
    await updateDoc(doc(db, 'couriers', params.courier.uid), {
      isOnline: params.isOnline,
      location: nextLocation,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, courierPath);
  }

  // Sync live location onto active orders so customers can track in real time without reading courier profile
  if (hasActiveOrder && params.activeOrderIds) {
    for (const orderId of params.activeOrderIds) {
      const orderPath = `orders/${orderId}`;
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          courierLocation: nextLocation,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, orderPath);
      }
    }
  }

  return { locationWritten: true, movedMeters };
}

export async function createDeliveryOrder(params: {
  customerId: string;
  customerName: string;
  packageType: PackageType;
  packageNote: string;
  pickup: SelectedAddress;
  dropoff: SelectedAddress;
  distanceKm: number;
  durationMin: number;
}): Promise<string> {
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const path = `orders/${orderId}`;
  const pricing = calculateDeliveryPrice(params.packageType, params.distanceKm);
  const deliveryPin = generateDeliveryPin();

  try {
    await setDoc(orderRef, {
      orderId,
      customerId: params.customerId,
      customerName: sanitizeFullName(params.customerName),
      courierId: null,
      courierName: null,
      courierPlate: null,
      packageType: params.packageType,
      packageNote: sanitizeNote(params.packageNote),
      requiredVehicle: pricing.requiredVehicle,
      pickup: {
        address: sanitizeAddress(params.pickup.address),
        geopoint: new GeoPoint(params.pickup.lat, params.pickup.lng),
        geohash: computeGeohash(params.pickup.lat, params.pickup.lng),
      },
      dropoff: {
        address: sanitizeAddress(params.dropoff.address),
        geopoint: new GeoPoint(params.dropoff.lat, params.dropoff.lng),
      },
      courierLocation: null,
      distanceKm: Math.max(0.5, Math.min(500, Number(params.distanceKm.toFixed(2)))),
      durationMin: Math.max(1, Math.min(1440, Math.round(params.durationMin))),
      price: pricing.totalPrice,
      commission: pricing.commission,
      courierEarning: pricing.courierEarning,
      status: 'searching',
      deliveryPin,
      createdAt: serverTimestamp(),
      acceptedAt: null,
      pickedUpAt: null,
      deliveredAt: null,
      updatedAt: serverTimestamp(),
    });
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Race-condition-safe order acceptance using Firestore runTransaction
 * ("İlk Onaylayan İşi Alır").
 */
export async function acceptOrderWithTransaction(
  orderId: string,
  courier: CourierProfile
): Promise<boolean> {
  const path = `orders/${orderId}`;
  const orderRef = doc(db, 'orders', orderId);

  try {
    return await runTransaction(db, async (transaction) => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Sipariş kaydı bulunamadı.');
      }
      const data = orderSnap.data() as OrderRecord;

      if (data.status === 'searching' && data.courierId === null) {
        if (data.requiredVehicle !== courier.vehicleType) {
          throw new Error('Bu sipariş araç tipinizle uyumlu değil.');
        }
        transaction.update(orderRef, {
          courierId: courier.uid,
          courierName: courier.fullName,
          courierPlate: courier.plateNumber,
          courierLocation: courier.location,
          status: 'accepted',
          acceptedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return true;
      }

      throw new Error('Bu sipariş başka bir kurye tarafından alındı.');
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('başka bir kurye') ||
        error.message.includes('araç tipinizle') ||
        error.message.includes('bulunamadı'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markOrderPickedUp(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'picked_up',
      pickedUpAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markOrderDelivered(
  orderId: string,
  enteredPin: string,
  expectedPin: string
): Promise<void> {
  if (enteredPin.trim() !== expectedPin.trim()) {
    throw new Error('Teslimat PIN kodu hatalı. Lütfen alıcıdaki 4 haneli kodu doğrulayın.');
  }
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'delivered',
      deliveredAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminApproveCourier(courierId: string): Promise<void> {
  const path = `couriers/${courierId}`;
  try {
    await updateDoc(doc(db, 'couriers', courierId), {
      isVerified: true,
      verificationStatus: 'approved',
      rejectionReason: '',
      adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRejectCourier(courierId: string, reason: string): Promise<void> {
  const cleanedReason = reason.trim().slice(0, 300);
  if (cleanedReason.length < 3) {
    throw new Error('Lütfen en az 3 karakterlik bir ret sebebi girin.');
  }
  const path = `couriers/${courierId}`;
  try {
    await updateDoc(doc(db, 'couriers', courierId), {
      isVerified: false,
      isOnline: false,
      verificationStatus: 'rejected',
      rejectionReason: cleanedReason,
      adminNotice: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetCourierVerification(
  courierId: string,
  isVerified: boolean
): Promise<void> {
  if (isVerified) {
    await adminApproveCourier(courierId);
    return;
  }
  const path = `couriers/${courierId}`;
  try {
    await updateDoc(doc(db, 'couriers', courierId), {
      isVerified: false,
      isOnline: false,
      verificationStatus: 'pending',
      adminNotice: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as UserProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCourierProfile(
  uid: string,
  onData: (courier: CourierProfile | null) => void
): Unsubscribe {
  const path = `couriers/${uid}`;
  return onSnapshot(
    doc(db, 'couriers', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as CourierProfile) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeCustomerOrders(
  customerId: string,
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('customerId', '==', customerId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as OrderRecord);
      list.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export function subscribeCourierAssignedOrders(
  courierId: string,
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('courierId', '==', courierId),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as OrderRecord);
      list.sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

/**
 * Listens in real time to `searching` orders within GeoHash radius (default 5 km)
 * matching the verified courier's vehicleType.
 */
export function subscribeNearbySearchingOrders(params: {
  lat: number;
  lng: number;
  vehicleType: VehicleType;
  radiusMeters?: number;
  onData: (orders: Array<OrderRecord & { distanceToPickupMeters: number }>) => void;
}): Unsubscribe {
  const radiusMeters = params.radiusMeters ?? COURIER_SEARCH_RADIUS_METERS;
  const bounds = computeGeohashBounds(params.lat, params.lng, radiusMeters);

  // Query all searching unassigned orders matching rules, then filter with exact GeoHash bounds & Haversine radius.
  // Using single composite-free query avoids missing composite index failures in fresh Firestore Enterprise instances
  // while still applying exact geofire-common geohash bounds + distance check.
  const q = query(
    collection(db, 'orders'),
    where('status', '==', 'searching'),
    where('courierId', '==', null),
    limit(50)
  );

  return onSnapshot(
    q,
    (snap) => {
      const matched: Array<OrderRecord & { distanceToPickupMeters: number }> = [];
      for (const docSnap of snap.docs) {
        const order = docSnap.data() as OrderRecord;
        if (order.requiredVehicle !== params.vehicleType) continue;

        const pLat = order.pickup.geopoint.latitude;
        const pLng = order.pickup.geopoint.longitude;
        const pHash = order.pickup.geohash;

        const inGeoHashBound = bounds.some(([start, end]) => pHash >= start && pHash <= end);
        const distMeters = computeDistanceMeters(params.lat, params.lng, pLat, pLng);

        if (inGeoHashBound && distMeters <= radiusMeters) {
          matched.push({ ...order, distanceToPickupMeters: distMeters });
        }
      }
      matched.sort((a, b) => a.distanceToPickupMeters - b.distanceToPickupMeters);
      params.onData(matched);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export function subscribeAllCouriersAdmin(
  onData: (couriers: CourierProfile[]) => void
): Unsubscribe {
  const q = query(collection(db, 'couriers'), orderBy('updatedAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as CourierProfile));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'couriers');
    }
  );
}

export function subscribeAllOrdersAdmin(
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as OrderRecord));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}
