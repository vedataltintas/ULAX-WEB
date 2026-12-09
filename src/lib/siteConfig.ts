export const ULAX_DOMAIN = 'https://ulax.com.tr';

export const ULAX_LINKS = {
  home: ULAX_DOMAIN,
  support: `${ULAX_DOMAIN}/destek`,
  contact: `${ULAX_DOMAIN}/iletisim`,
  terms: `${ULAX_DOMAIN}/kullanim-kosullari`,
  privacy: `${ULAX_DOMAIN}/gizlilik-politikasi`,
  kvkk: `${ULAX_DOMAIN}/kvkk`,
  courierAgreement: `${ULAX_DOMAIN}/kurye-sozlesmesi`,
} as const;

export const ULAX_CONTACT = {
  supportEmail: 'destek@ulax.com.tr',
  infoEmail: 'iletisim@ulax.com.tr',
  supportMailto: 'mailto:destek@ulax.com.tr',
  infoMailto: 'mailto:iletisim@ulax.com.tr',
} as const;

export function buildOrderShareUrl(orderId: string): string {
  return `${ULAX_DOMAIN}/takip/${encodeURIComponent(orderId)}`;
}
