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
  CourierPresence,
  CourierProfile,
  EMPTY_COURIER_DOCUMENTS,
  getCourierDocuments,
  getRequiredCourierDocs,
  maskCourierName,
  OrderBid,
  OrderRecord,
  PackageType,
  PricingMode,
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
  phoneNumber?: string;
  role?: 'customer' | 'courier';
}): Promise<void> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const normalizedEmail = params.email.trim().slice(0, 160);
      const initialRole: UserRole = isBootstrappedAdmin(normalizedEmail)
        ? 'admin'
        : params.role === 'courier'
          ? 'courier'
          : 'customer';
      const cleanedName = sanitizeFullName(
        params.displayName || normalizedEmail.split('@')[0] || 'ULAX User'
      );
      const cleanedPhone = sanitizePhone(params.phoneNumber ?? '');
      await setDoc(ref, {
        uid: params.uid,
        role: initialRole,
        fullName: cleanedName,
        displayName: cleanedName,
        phone: cleanedPhone,
        phoneNumber: cleanedPhone,
        email: normalizedEmail || `${params.uid}@phone.ulax.com.tr`,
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
    const cleanedName = sanitizeFullName(updates.fullName);
    const cleanedPhone = sanitizePhone(updates.phone);
    const payload: Record<string, unknown> = {
      fullName: cleanedName,
      displayName: cleanedName,
      phone: cleanedPhone,
      phoneNumber: cleanedPhone,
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

  // Sync zero-PII operational proximity record for nearest-3 auction eligibility
  if (params.courier.isVerified) {
    try {
      await setDoc(
        doc(db, 'courierLocations', params.courier.uid),
        {
          uid: params.courier.uid,
          vehicleType: params.courier.vehicleType,
          isOnline: params.isOnline,
          isVerified: true,
          rating: params.courier.rating ?? 4.9,
          location: nextLocation,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Non-fatal if courierLocations rules are not yet deployed
    }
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

export async function syncCourierPresence(courier: CourierProfile): Promise<void> {
  if (!courier.isVerified) return;
  try {
    await setDoc(
      doc(db, 'courierLocations', courier.uid),
      {
        uid: courier.uid,
        vehicleType: courier.vehicleType,
        isOnline: courier.isOnline,
        isVerified: true,
        rating: courier.rating ?? 4.9,
        location: courier.location,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Non-fatal sync
  }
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
  pricingMode?: PricingMode;
  maxBudget?: number | null;
  biddingNote?: string;
}): Promise<string> {
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;
  const path = `orders/${orderId}`;
  const pricing = calculateDeliveryPrice(params.packageType, params.distanceKm);
  const deliveryPin = generateDeliveryPin();
  const mode: PricingMode = params.pricingMode === 'bidding' ? 'bidding' : 'fixed';

  const parsedBudget =
    mode === 'bidding' && typeof params.maxBudget === 'number' && Number.isFinite(params.maxBudget)
      ? Math.max(10, Math.min(100000, Number(params.maxBudget.toFixed(2))))
      : null;

  const basePayload: Record<string, unknown> = {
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
    pricingMode: mode,
    suggestedPrice: pricing.totalPrice,
    status: mode === 'bidding' ? 'bidding' : 'searching',
    deliveryPin,
    createdAt: serverTimestamp(),
    acceptedAt: null,
    pickedUpAt: null,
    deliveredAt: null,
    updatedAt: serverTimestamp(),
  };

  if (mode === 'bidding') {
    basePayload.maxBudget = parsedBudget;
    basePayload.biddingNote = sanitizeNote(params.biddingNote ?? '');
    basePayload.finalPrice = null;
    basePayload.bidderIds = [];
    basePayload.bidAmounts = {};
    basePayload.bidUpdatedAtMs = {};
    basePayload.bidCount = 0;
    basePayload.lowestBidAmount = null;
  }

  try {
    await setDoc(orderRef, basePayload);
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
    const courierRef = doc(db, 'couriers', courierId);
    const snap = await getDoc(courierRef);
    await updateDoc(courierRef, {
      isVerified: true,
      verificationStatus: 'approved',
      rejectionReason: '',
      adminNotice: 'Hesabınız onaylandı, iş almaya başlayabilirsiniz!',
      updatedAt: serverTimestamp(),
    });
    if (snap.exists()) {
      const c = snap.data() as CourierProfile;
      try {
        await setDoc(
          doc(db, 'courierLocations', courierId),
          {
            uid: courierId,
            vehicleType: c.vehicleType,
            isOnline: c.isOnline,
            isVerified: true,
            rating: c.rating ?? 4.9,
            location: c.location,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch {
        // Non-fatal
      }
    }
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

// ============================================================================
// REAL-TIME COURIER BIDDING / AUCTION MODULE
// ============================================================================

export interface CourierBidRankInfo {
  rank: number | null;
  myAmount: number | null;
  lowestAmount: number | null;
  totalBidders: number;
}

/**
 * Pure helper computing a courier's live rank (1 = lowest/best bid, 2, 3)
 * using zero-PII `bidAmounts` + `bidUpdatedAtMs` stored on `orders/{orderId}`.
 */
export function computeBidRank(order: OrderRecord, courierUid: string): CourierBidRankInfo {
  const amounts = order.bidAmounts ?? {};
  const timestamps = order.bidUpdatedAtMs ?? {};
  const entries = Object.entries(amounts)
    .filter(([, value]) => typeof value === 'number' && Number.isFinite(value) && value > 0)
    .map(([uid, amount]) => ({
      uid,
      amount,
      updatedAtMs: typeof timestamps[uid] === 'number' ? timestamps[uid] : 0,
    }));

  entries.sort((a, b) => {
    if (a.amount !== b.amount) return a.amount - b.amount;
    return a.updatedAtMs - b.updatedAtMs;
  });

  const idx = entries.findIndex((e) => e.uid === courierUid);
  return {
    rank: idx >= 0 ? idx + 1 : null,
    myAmount: idx >= 0 ? entries[idx].amount : null,
    lowestAmount: entries.length > 0 ? entries[0].amount : order.lowestBidAmount ?? null,
    totalBidders: entries.length,
  };
}

export interface CourierAuctionEligibility {
  distanceMeters: number;
  distanceKm: number;
  etaMinutes: number;
  nearestRank: number;
  isWithinNearest3: boolean;
  isParticipant: boolean;
  quotaFull: boolean;
  canBid: boolean;
  reason: 'eligible' | 'offline' | 'not_nearest_3' | 'quota_full';
}

/**
 * Evaluates the Nearest-3 Active/Verified Courier rule and the 3-bidder quota.
 * Always merges the viewing courier's live coordinates so proximity is exact even
 * before `courierLocations` sync finishes.
 */
export function evaluateCourierAuctionEligibility(
  order: OrderRecord,
  courier: CourierProfile,
  onlinePresences: CourierPresence[]
): CourierAuctionEligibility {
  const pLat = order.pickup.geopoint.latitude;
  const pLng = order.pickup.geopoint.longitude;

  const byUid = new Map<string, { uid: string; lat: number; lng: number }>();
  for (const p of onlinePresences) {
    if (p.isVerified && p.isOnline && p.vehicleType === order.requiredVehicle) {
      byUid.set(p.uid, {
        uid: p.uid,
        lat: p.location.geopoint.latitude,
        lng: p.location.geopoint.longitude,
      });
    }
  }

  // Always include the current courier's latest GPS coordinates
  const myLat = courier.location.geopoint.latitude;
  const myLng = courier.location.geopoint.longitude;
  byUid.set(courier.uid, { uid: courier.uid, lat: myLat, lng: myLng });

  const ranked = Array.from(byUid.values())
    .map((c) => ({
      uid: c.uid,
      distanceMeters: computeDistanceMeters(c.lat, c.lng, pLat, pLng),
    }))
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  const myIndex = ranked.findIndex((r) => r.uid === courier.uid);
  const nearestRank = myIndex >= 0 ? myIndex + 1 : 99;
  const distanceMeters = myIndex >= 0 ? ranked[myIndex].distanceMeters : computeDistanceMeters(myLat, myLng, pLat, pLng);
  const distanceKm = Number((distanceMeters / 1000).toFixed(2));
  const avgSpeedKmh = courier.vehicleType === 'moto' ? 28 : 22;
  const etaMinutes = Math.max(2, Math.min(180, Math.round((distanceKm / avgSpeedKmh) * 60 + 2)));

  const bidderIds = order.bidderIds ?? [];
  const isParticipant = bidderIds.includes(courier.uid);
  const quotaFull = bidderIds.length >= 3 && !isParticipant;
  const isWithinNearest3 = nearestRank <= 3;

  if (!courier.isOnline && !isParticipant) {
    return {
      distanceMeters,
      distanceKm,
      etaMinutes,
      nearestRank,
      isWithinNearest3,
      isParticipant,
      quotaFull,
      canBid: false,
      reason: 'offline',
    };
  }

  if (quotaFull) {
    return {
      distanceMeters,
      distanceKm,
      etaMinutes,
      nearestRank,
      isWithinNearest3,
      isParticipant,
      quotaFull,
      canBid: false,
      reason: 'quota_full',
    };
  }

  if (!isWithinNearest3 && !isParticipant) {
    return {
      distanceMeters,
      distanceKm,
      etaMinutes,
      nearestRank,
      isWithinNearest3,
      isParticipant,
      quotaFull,
      canBid: false,
      reason: 'not_nearest_3',
    };
  }

  return {
    distanceMeters,
    distanceKm,
    etaMinutes,
    nearestRank,
    isWithinNearest3,
    isParticipant,
    quotaFull,
    canBid: true,
    reason: 'eligible',
  };
}

export function subscribeOnlineCourierPresences(
  vehicleType: VehicleType,
  onData: (presences: CourierPresence[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'courierLocations'),
    where('isVerified', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as CourierPresence)
        .filter((p) => p.isOnline && p.vehicleType === vehicleType);
      onData(list);
    },
    () => {
      // Gracefully fall back to empty list if rules for courierLocations are pending deploy
      onData([]);
    }
  );
}

export function subscribeOpenBiddingOrders(
  vehicleType: VehicleType,
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('status', '==', 'bidding'),
    where('courierId', '==', null),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as OrderRecord)
        .filter((o) => o.requiredVehicle === vehicleType);
      list.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    }
  );
}

export function subscribeCourierParticipatedAuctions(
  courierId: string,
  onData: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'orders'),
    where('bidderIds', 'array-contains', courierId),
    limit(30)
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

export function subscribeOrderBids(
  orderId: string,
  onData: (bids: OrderBid[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders', orderId, 'bids'), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as OrderBid);
      list.sort((a, b) => {
        if (a.amount !== b.amount) return a.amount - b.amount;
        return (a.updatedAt?.toMillis() ?? 0) - (b.updatedAt?.toMillis() ?? 0);
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `orders/${orderId}/bids`);
    }
  );
}

/**
 * Atomically submits a new courier bid or updates an existing participating courier's bid.
 * Writes both `orders/{orderId}/bids/{courier.uid}` and the zero-PII ranking summary on `orders/{orderId}`.
 */
export async function submitOrUpdateCourierBid(params: {
  orderId: string;
  courier: CourierProfile;
  amount: number;
}): Promise<{ rank: number; lowestBidAmount: number }> {
  const cleanAmount = Number(params.amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount < 10 || cleanAmount > 100000) {
    throw new Error('Lütfen 10 TL ile 100.000 TL arasında geçerli bir teklif tutarı girin.');
  }
  const roundedAmount = Number(cleanAmount.toFixed(2));
  const orderRef = doc(db, 'orders', params.orderId);
  const bidRef = doc(db, 'orders', params.orderId, 'bids', params.courier.uid);
  const path = `orders/${params.orderId}/bids/${params.courier.uid}`;

  try {
    return await runTransaction(db, async (transaction) => {
      // All reads MUST execute before any writes
      const orderSnap = await transaction.get(orderRef);
      const existingBidSnap = await transaction.get(bidRef);

      if (!orderSnap.exists()) {
        throw new Error('İhale kaydı bulunamadı.');
      }

      const order = orderSnap.data() as OrderRecord;
      if (order.status !== 'bidding' || order.courierId !== null) {
        throw new Error('Bu ihale kapanmış veya başka bir kuryeye atanmıştır.');
      }
      if (order.requiredVehicle !== params.courier.vehicleType) {
        throw new Error('Bu ihale araç tipinizle uyumlu değil.');
      }

      const currentBidderIds = Array.isArray(order.bidderIds) ? [...order.bidderIds] : [];
      const isExistingParticipant = currentBidderIds.includes(params.courier.uid);

      if (!isExistingParticipant && currentBidderIds.length >= 3) {
        throw new Error('Bu ihale 3 kurye teklif kotasına ulaşmıştır.');
      }

      const nextBidderIds = isExistingParticipant
        ? currentBidderIds
        : [...currentBidderIds, params.courier.uid];

      const nextBidAmounts: Record<string, number> = {
        ...(order.bidAmounts ?? {}),
        [params.courier.uid]: roundedAmount,
      };
      const nowMs = Date.now();
      const nextBidUpdatedAtMs: Record<string, number> = {
        ...(order.bidUpdatedAtMs ?? {}),
        [params.courier.uid]: nowMs,
      };

      const allAmounts = Object.values(nextBidAmounts).filter(
        (v) => typeof v === 'number' && Number.isFinite(v) && v > 0
      );
      const lowestBidAmount = allAmounts.length > 0 ? Math.min(...allAmounts) : roundedAmount;

      const distMeters = computeDistanceMeters(
        params.courier.location.geopoint.latitude,
        params.courier.location.geopoint.longitude,
        order.pickup.geopoint.latitude,
        order.pickup.geopoint.longitude
      );
      const distanceToPickupKm = Number((distMeters / 1000).toFixed(2));
      const avgSpeedKmh = params.courier.vehicleType === 'moto' ? 28 : 22;
      const etaMinutes = Math.max(2, Math.min(180, Math.round((distanceToPickupKm / avgSpeedKmh) * 60 + 2)));

      if (!existingBidSnap.exists()) {
        transaction.set(bidRef, {
          bidId: params.courier.uid,
          orderId: params.orderId,
          courierId: params.courier.uid,
          courierMaskedName: maskCourierName(params.courier.fullName),
          courierFullName: sanitizeFullName(params.courier.fullName),
          courierPlate: sanitizePlate(params.courier.plateNumber),
          courierRating: params.courier.rating ?? 4.9,
          vehicleType: params.courier.vehicleType,
          distanceToPickupKm,
          etaMinutes,
          amount: roundedAmount,
          courierLocation: params.courier.location,
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        transaction.update(bidRef, {
          amount: roundedAmount,
          distanceToPickupKm,
          etaMinutes,
          courierLocation: params.courier.location,
          updatedAt: serverTimestamp(),
        });
      }

      transaction.update(orderRef, {
        bidderIds: nextBidderIds,
        bidAmounts: nextBidAmounts,
        bidUpdatedAtMs: nextBidUpdatedAtMs,
        bidCount: nextBidderIds.length,
        lowestBidAmount,
        updatedAt: serverTimestamp(),
      });

      const computed = computeBidRank(
        { ...order, bidAmounts: nextBidAmounts, bidUpdatedAtMs: nextBidUpdatedAtMs },
        params.courier.uid
      );
      return {
        rank: computed.rank ?? 1,
        lowestBidAmount,
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('kapanmış') ||
        error.message.includes('kotasına') ||
        error.message.includes('araç tipinizle') ||
        error.message.includes('bulunamadı') ||
        error.message.includes('10 TL'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Customer approves a winning courier bid inside a single Firestore `runTransaction`.
 * Atomically transitions order `bidding -> accepted`, locks `courierId` + `finalPrice` + 18%/82% split,
 * marks the winning bid `accepted`, and marks rival bids `rejected`.
 */
export async function acceptCourierBidWithTransaction(
  orderId: string,
  winningCourierId: string
): Promise<{ finalPrice: number; courierName: string }> {
  const orderRef = doc(db, 'orders', orderId);
  const path = `orders/${orderId}`;

  try {
    return await runTransaction(db, async (transaction) => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('İhale kaydı bulunamadı.');
      }

      const order = orderSnap.data() as OrderRecord;
      if (order.status !== 'bidding' || order.courierId !== null) {
        throw new Error('Bu ihale zaten sonuçlandırılmış veya iptal edilmiştir.');
      }

      const participantIds = Array.from(
        new Set([...(order.bidderIds ?? []), winningCourierId])
      );

      // Read all bid docs before any writes
      const bidSnaps = await Promise.all(
        participantIds.map((uid) => transaction.get(doc(db, 'orders', orderId, 'bids', uid)))
      );

      const winningIndex = participantIds.indexOf(winningCourierId);
      const winningSnap = bidSnaps[winningIndex];
      if (!winningSnap || !winningSnap.exists()) {
        throw new Error('Seçilen kurye teklifi bulunamadı.');
      }

      const winningBid = winningSnap.data() as OrderBid;
      const finalPrice = Number(winningBid.amount.toFixed(2));
      const commission = Number((finalPrice * 0.18).toFixed(2));
      const courierEarning = Number((finalPrice - commission).toFixed(2));

      transaction.update(orderRef, {
        courierId: winningBid.courierId,
        courierName: winningBid.courierFullName,
        courierPlate: winningBid.courierPlate,
        courierLocation: winningBid.courierLocation,
        finalPrice,
        price: finalPrice,
        commission,
        courierEarning,
        status: 'accepted',
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      bidSnaps.forEach((snap, idx) => {
        if (!snap.exists()) return;
        const uid = participantIds[idx];
        transaction.update(doc(db, 'orders', orderId, 'bids', uid), {
          status: uid === winningCourierId ? 'accepted' : 'rejected',
          updatedAt: serverTimestamp(),
        });
      });

      return { finalPrice, courierName: winningBid.courierFullName };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('sonuçlandırılmış') || error.message.includes('bulunamadı'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
