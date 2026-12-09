import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { CourierDocumentKey } from '../types/logistics';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB (enforced by storage.rules)

const STORAGE_FILENAMES: Record<CourierDocumentKey, string> = {
  driverLicenseUrl: 'ehliyet',
  vehicleRegistrationUrl: 'arac_ruhsati',
  criminalRecordUrl: 'adli_sicil',
  commercialCertificateUrl: 'yetki_belgesi',
};

async function compressImageIfPossible(file: File): Promise<{ blob: Blob; contentType: string; ext: string }> {
  if (file.type === 'application/pdf') {
    return { blob: file, contentType: 'application/pdf', ext: 'pdf' };
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Yalnızca görsel (JPG, PNG, WEBP) veya PDF dosyaları yüklenebilir.');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1280;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ blob: file, contentType: file.type, ext: 'jpg' });
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve({ blob: file, contentType: file.type, ext: 'jpg' });
          } else {
            resolve({ blob, contentType: 'image/jpeg', ext: 'jpg' });
          }
        },
        'image/jpeg',
        0.78
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Görsel dosyası okunamadı. Lütfen farklı bir dosya seçin.'));
    };

    img.src = objectUrl;
  });
}

export interface UploadedDocumentResult {
  downloadUrl: string;
  storagePath: string;
  sizeBytes: number;
}

/**
 * Compresses images client-side and uploads courier KYC files to
 * Firebase Storage path `courier_docs/{uid}/{belge_adi}`.
 */
export async function uploadCourierDocumentToStorage(
  uid: string,
  docKey: CourierDocumentKey,
  file: File
): Promise<UploadedDocumentResult> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Dosya boyutu 10 MB sınırını aşamaz.');
  }

  const { blob, contentType, ext } = await compressImageIfPossible(file);
  const baseName = STORAGE_FILENAMES[docKey];
  const storagePath = `courier_docs/${uid}/${baseName}_${Date.now()}.${ext}`;
  const storageRef = ref(storage, storagePath);

  const snapshot = await uploadBytes(storageRef, blob, {
    contentType,
    customMetadata: {
      courierUid: uid,
      documentType: docKey,
    },
  });

  const downloadUrl = await getDownloadURL(snapshot.ref);
  return {
    downloadUrl,
    storagePath,
    sizeBytes: blob.size,
  };
}
