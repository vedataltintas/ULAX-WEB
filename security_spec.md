# Ulax-web (ULAX) Firestore Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants

1. **PII Isolation (`users/{userId}`)**: Phone numbers, email addresses, and wallet balances are strictly private. Only `request.auth.uid == userId` or a verified Admin may read `users/{userId}`. No blanket `list` queries on `users` for non-admins.
2. **No Privilege Escalation**: Regular users can register with `role` in `['customer', 'courier']` and `walletBalance == 0`. They can never set `role: 'admin'`, inflate `walletBalance`, or modify `uid`/`createdAt`.
3. **Courier Verification Gate (`couriers/{courierId}`)**: A courier creates their profile with `isVerified == false` and can only update their own `location`, `isOnline`, `vehicleType`, `plateNumber`, `licenseClass`, `documentRef`, or `fullName`. Only an Admin may toggle `isVerified`.
4. **Unverified Couriers Cannot See Orders**: Any courier with `isVerified == false` (or without a `couriers/{uid}` document) is blocked from reading (`get` or `list`) `searching` orders in `/orders/{orderId}`.
5. **Race-Safe First-to-Accept Transaction (`orders/{orderId}`)**: An order may transition from `searching` (`courierId == null`) to `accepted` (`courierId == request.auth.uid`) ONLY by a verified courier (`isVerified == true`), updating strictly `['courierId', 'courierName', 'courierPlate', 'courierLocation', 'status', 'acceptedAt', 'updatedAt']`. Once `courierId != null`, no second courier can overwrite `courierId`.
6. **Strict Order State Machine & Terminal Locking**:
   - `searching -> accepted` (verified courier)
   - `accepted -> picked_up` (assigned courier)
   - `picked_up -> delivered` (assigned courier)
   - `searching -> cancelled` (order customer)
   - Once `delivered` or `cancelled`, no non-admin updates are permitted.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, `acceptedAt`, `pickedUpAt`, and `deliveredAt` MUST strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Self-Admin Escalation on Create (`users/{uid}`)**: `{ uid: "u1", role: "admin", fullName: "Attacker", phone: "+905551112233", email: "a@b.com", walletBalance: 0, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`
2. **Wallet Inflation Shadow Update (`users/{uid}`)**: `{ walletBalance: 999999, updatedAt: serverTimestamp() }`
3. **Cross-User PII Read (`users/{otherUid}`)**: Authenticated user `u1` performs `getDoc(doc(db, 'users', 'u2'))`
4. **Courier Self-Verification on Create (`couriers/{uid}`)**: `{ uid: "c1", fullName: "Kurye", vehicleType: "moto", plateNumber: "34 ABC 12", licenseClass: "A2", documentRef: "P1-99", isOnline: true, isVerified: true, location: { geopoint: GeoPoint(41,29), geohash: "sxk9" }, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`
5. **Courier Self-Verification on Update (`couriers/{uid}`)**: `{ isVerified: true, updatedAt: serverTimestamp() }`
6. **Cross-Courier Location Spoofing (`couriers/{otherUid}`)**: Courier `c1` updates `couriers/c2` location.
7. **Unverified Courier Listing Searching Orders (`orders`)**: Courier `c1` (`isVerified == false`) queries `orders` where `status == 'searching'`.
8. **Order Hijacking After Acceptance (`orders/{orderId}`)**: Verified courier `c2` attempts to set `courierId: "c2"` when `existing().status == 'accepted'` and `existing().courierId == 'c1'`.
9. **Order State Shortcutting (`orders/{orderId}`)**: Assigned courier `c1` attempts to jump directly from `accepted` to `delivered` (skipping `picked_up`).
10. **Terminal State Mutation (`orders/{orderId}`)**: Assigned courier or customer attempts to update an order after `status == 'delivered'`.
11. **Shadow Field Injection on Order (`orders/{orderId}`)**: Customer creates order with extra ghost field `isFree: true` or forged `customerId: "otherUser"`.
12. **Resource Poisoning / Forged Timestamp (`orders/{orderId}`)**: Customer creates order with 2KB `orderId` or client-forged `createdAt: Timestamp(2020-01-01)`.
