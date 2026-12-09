import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { PushNotifications } from '@capacitor/push-notifications';
import { saveUserFcmToken } from './firestoreService';

export interface NativeLocationPoint {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp: number;
}

export interface PickedDocumentMedia {
  file: File;
  blob: Blob;
  base64?: string;
  mimeType: string;
}

export interface LocationWatchHandle {
  stop: () => Promise<void>;
}

export interface PushInitResult {
  supported: boolean;
  cleanup: () => Promise<void>;
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

function base64ToBlob(base64Data: string, mimeType: string): Blob {
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Array<number>(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i += 1) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

/**
 * Platform-independent single GPS fix.
 * Uses @capacitor/geolocation on Android/iOS with high accuracy and falls back to navigator.geolocation on Web.
 */
export async function getCurrentLocation(options?: {
  timeout?: number;
}): Promise<NativeLocationPoint> {
  const timeout = options?.timeout ?? 8000;

  if (Capacitor.isNativePlatform()) {
    const permStatus = await Geolocation.checkPermissions();
    if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        throw new Error('Konum izni verilmedi. Lütfen cihaz ayarlarından konum erişimini açın.');
      }
    }

    const pos = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout,
    });

    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      timestamp: pos.timestamp,
    };
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Tarayıcınız GPS konum servisini desteklemiyor.');
  }

  return new Promise<NativeLocationPoint>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
      },
      (err) => {
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Konum izni reddedildi. Tarayıcı izinlerinden konumu açabilirsiniz.'
              : 'GPS konumu alınamadı.'
          )
        );
      },
      { enableHighAccuracy: true, timeout }
    );
  });
}

/**
 * Platform-independent continuous GPS watcher for active courier tracking.
 * Uses @capacitor/geolocation on Android/iOS and navigator.geolocation on Web.
 */
export async function watchLocation(
  onPosition: (point: NativeLocationPoint) => void,
  onError?: (error: Error) => void
): Promise<LocationWatchHandle> {
  if (Capacitor.isNativePlatform()) {
    const permStatus = await Geolocation.checkPermissions();
    if (permStatus.location !== 'granted' && permStatus.coarseLocation !== 'granted') {
      const requested = await Geolocation.requestPermissions();
      if (requested.location !== 'granted' && requested.coarseLocation !== 'granted') {
        const err = new Error('Canlı takip için konum izni verilmedi.');
        onError?.(err);
        return { stop: async () => {} };
      }
    }

    const watchId = await Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 10000 },
      (position, err) => {
        if (err) {
          onError?.(new Error(err.message || 'Konum izlenirken bir hata oluştu.'));
          return;
        }
        if (position) {
          onPosition({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
          });
        }
      }
    );

    return {
      stop: async () => {
        await Geolocation.clearWatch({ id: watchId });
      },
    };
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return { stop: async () => {} };
  }

  const webWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      onPosition({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        timestamp: pos.timestamp,
      });
    },
    (err) => {
      onError?.(new Error(err.message || 'Tarayıcı konum takibi kesildi.'));
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
  );

  return {
    stop: async () => {
      navigator.geolocation.clearWatch(webWatchId);
    },
  };
}

/**
 * Platform-independent photo / KYC document picker.
 * On Android/iOS opens native Camera or Photo Gallery via @capacitor/camera and returns Blob + Base64 + File.
 * On Web opens a standard file input picker (<input type="file">).
 */
export async function takeOrPickPhoto(options?: {
  accept?: string;
}): Promise<PickedDocumentMedia | null> {
  if (Capacitor.isNativePlatform()) {
    try {
      const photo = await Camera.getPhoto({
        quality: 82,
        allowEditing: false,
        resultType: CameraResultType.Base64,
        source: CameraSource.Prompt,
        promptLabelHeader: 'Belge Yükle',
        promptLabelPhoto: 'Galeriden Seç',
        promptLabelPicture: 'Fotoğraf Çek',
        promptLabelCancel: 'İptal',
      });

      if (!photo.base64String) {
        return null;
      }

      const ext = (photo.format || 'jpeg').toLowerCase();
      const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      const blob = base64ToBlob(photo.base64String, mimeType);
      const file = new File([blob], `kyc_${Date.now()}.${ext}`, { type: mimeType });

      return {
        file,
        blob,
        base64: photo.base64String,
        mimeType,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('user cancelled')) {
        return null;
      }
      throw err;
    }
  }

  // Web fallback via standard hidden <input type="file">
  return new Promise<PickedDocumentMedia | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = options?.accept ?? 'image/*,application/pdf';

    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      resolve({
        file,
        blob: file,
        mimeType: file.type || 'application/octet-stream',
      });
    };

    input.oncancel = () => {
      resolve(null);
    };

    input.click();
  });
}

/**
 * Initializes native Push Notifications (FCM / APNs via Capacitor) and persists the
 * device token into Firestore at `users/{uid}.fcmToken`.
 */
export async function initPushNotifications(
  uid: string,
  options?: {
    onNotificationReceived?: (payload: {
      title?: string;
      body?: string;
      data?: Record<string, unknown>;
    }) => void;
  }
): Promise<PushInitResult> {
  if (!Capacitor.isNativePlatform() || !uid) {
    return {
      supported: false,
      cleanup: async () => {},
    };
  }

  const listeners: PluginListenerHandle[] = [];

  let permStatus = await PushNotifications.checkPermissions();
  if (permStatus.receive === 'prompt') {
    permStatus = await PushNotifications.requestPermissions();
  }

  if (permStatus.receive !== 'granted') {
    return {
      supported: true,
      cleanup: async () => {},
    };
  }

  const regListener = await PushNotifications.addListener('registration', (token) => {
    if (token?.value) {
      void saveUserFcmToken(uid, token.value).catch((err) => {
        console.error('FCM token Firestore kayıt hatası:', err);
      });
    }
  });
  listeners.push(regListener);

  const errListener = await PushNotifications.addListener('registrationError', (err) => {
    console.error('Push bildirim kayıt hatası:', err);
  });
  listeners.push(errListener);

  const recvListener = await PushNotifications.addListener(
    'pushNotificationReceived',
    (notification) => {
      options?.onNotificationReceived?.({
        title: notification.title,
        body: notification.body,
        data: notification.data as Record<string, unknown> | undefined,
      });
    }
  );
  listeners.push(recvListener);

  await PushNotifications.register();

  return {
    supported: true,
    cleanup: async () => {
      for (const listener of listeners) {
        await listener.remove();
      }
    },
  };
}
