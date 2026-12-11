import { Language } from './i18n';
import { TARIFFS } from './pricing';
import { ULAX_CONTACT, ULAX_DOMAIN } from './siteConfig';

export const ULAX_OG_IMAGE_URL = `${ULAX_DOMAIN}/og-image.jpg`;
export const ULAX_LOGO_URL = `${ULAX_DOMAIN}/og-image.jpg`;

export interface SeoPageMeta {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  keywords?: string;
}

export interface SeoFaqItem {
  id: string;
  questionTr: string;
  answerTr: string;
  questionEn: string;
  answerEn: string;
}

export interface SeoServiceCategory {
  id: string;
  slug: string;
  titleTr: string;
  titleEn: string;
  shortDescTr: string;
  shortDescEn: string;
  detailTr: string;
  detailEn: string;
  metaTitleTr: string;
  metaDescTr: string;
  metaTitleEn: string;
  metaDescEn: string;
  vehicleLabelTr: string;
  vehicleLabelEn: string;
  etaTr: string;
  etaEn: string;
  capacityTr: string;
  capacityEn: string;
  image?: string;
  imageAltTr?: string;
  imageAltEn?: string;
}

export interface SeoCityHub {
  id: string;
  slug: string;
  cityTr: string;
  cityEn: string;
  districts: string[];
  etaTr: string;
  etaEn: string;
  summaryTr: string;
  summaryEn: string;
  metaTitleTr: string;
  metaDescTr: string;
  metaTitleEn: string;
  metaDescEn: string;
}

export const SEO_FAQ_ITEMS: SeoFaqItem[] = [
  {
    id: 'moto-kurye-suresi',
    questionTr: 'Moto Kurye Kaç Dakikada Kapıma Gelir?',
    answerTr:
      'ULAX 5 km GeoHash akıllı konum eşleştirmesi sayesinde alım noktanıza en yakın onaylı moto kurye saniyeler içinde atanır. Bursa, İstanbul, Ankara ve İzmir merkez ilçelerinde moto kurye ortalama 12–20 dakika içinde kapınıza ulaşır ve teslimatı harita üzerinden canlı olarak takip edebilirsiniz.',
    questionEn: 'How Many Minutes Does a Moto Courier Take to Arrive?',
    answerEn:
      'With ULAX 5 km GeoHash proximity matching, the nearest verified moto courier is assigned within seconds. Across central districts of Bursa, Istanbul, Ankara, and Izmir, a moto courier typically arrives within 12–20 minutes with live GPS map tracking.',
  },
  {
    id: 'panelvan-kurye-kapasitesi',
    questionTr: 'Panelvan Kurye ile Hangi Boyutta Koli Gönderebilirim?',
    answerTr:
      'Kapalı kasa panelvan kurye hizmetimiz ile 750 kg ağırlığa kadar büyük koliler, 1 euro palet ticari sevkiyatlar, tekstil çuvalları, fuar ekipmanları ve e-ticaret toplu paketlerini güvenli ve hava koşullarından korunaklı biçimde şehir içi ekspres gönderebilirsiniz.',
    questionEn: 'What Box Sizes Can I Send with a Panel Van Courier?',
    answerEn:
      'Our closed-body panel van courier carries up to 750 kg, including large commercial cartons, standard Euro pallets, textile sacks, exhibition equipment, and bulk e-commerce shipments safely protected from weather.',
  },
  {
    id: 'acil-kurye-ucretleri',
    questionTr: 'Acil Kurye Ücretleri Nasıl Hesaplanır?',
    answerTr:
      'Ücretler Google Maps gerçek sürüş mesafesi ve seçilen araç tipine göre sipariş öncesinde şeffaf olarak hesaplanır: Zarf/Evrak moto kurye 85 TL taban + 16 TL/km (min. 110 TL), Küçük Koli 115 TL taban + 19 TL/km (min. 145 TL), Kapalı Panelvan Kurye ise 360 TL taban + 38 TL/km (min. 450 TL) tarifesiyle çalışır. Dilerseniz Kuryelerden Teklif Al (İhale) seçeneğiyle en yakın 3 kuryeden rekabetçi fiyat teklifi toplayabilirsiniz.',
    questionEn: 'How Are Express Courier Fares Calculated?',
    answerEn:
      'Fares are calculated transparently upfront from real Google Maps driving distance and vehicle type: Envelope Moto starts at 85 TRY base + 16 TRY/km (min. 110 TRY), Small Box at 115 TRY + 19 TRY/km (min. 145 TRY), and Panel Van at 360 TRY + 38 TRY/km (min. 450 TRY). You can also open a live auction to compare bids from the 3 nearest verified couriers.',
  },
  {
    id: 'teslimat-guvenligi-pin',
    questionTr: 'Gönderi Teslimat Güvenliği (PIN/QR) Nasıl Sağlanır?',
    answerTr:
      'ULAX havuzundaki tüm kuryeler ehliyet, araç ruhsatı, adli sicil kaydı ve P1/K1 yetki belgesi kontrolünden geçerek onaylanır. Her gönderi için sistem tarafından tek kullanımlık 4 haneli Teslimat Onay PIN kodu üretilir; kurye bu kodu alıcıdan doğrulamadan teslimatı tamamlayamaz. Gönderi boyunca canlı GPS konumu ve paylaşılabilir takip bağlantısı aktif kalır.',
    questionEn: 'How Is Delivery Security (PIN/QR) Guaranteed?',
    answerEn:
      'Every courier passes KYC verification covering driver license, vehicle registration, criminal record, and P1/K1 commercial permits. Each shipment generates a unique 4-digit Delivery Confirmation PIN that the courier must verify with the recipient before closing the job, backed by live GPS tracking.',
  },
];

export const SEO_SERVICE_CATEGORIES: SeoServiceCategory[] = [
  {
    id: 'acil-moto-kurye',
    slug: '/moto-kurye',
    titleTr: 'Acil Moto Kurye',
    titleEn: 'Express Moto Courier',
    shortDescTr:
      'Evrak, sözleşme, anahtar ve 15 kg’a kadar acil paketler için 15–30 dakikada kapıdan kapıya hızlı teslimat.',
    shortDescEn:
      'Door-to-door express delivery for documents, keys, and parcels up to 15 kg in 15–30 minutes.',
    detailTr:
      'Trafiğe takılmadan şehir içi en hızlı gönderim çözümü. En yakın 5 km içindeki onaylı moto kuryeler anında eşleşir, canlı harita ve 4 haneli teslimat PIN koduyla gönderiniz güvenle ulaşır.',
    detailEn:
      'Beat city traffic with verified moto couriers within 5 km. Instant dispatch, live GPS tracking, and 4-digit PIN handoff security.',
    metaTitleTr: 'ULAX | En Yakın Acil Moto Kurye Çağır — 15 Dakikada Kapıda',
    metaDescTr:
      'Acil evrak, zarf ve küçük paketleriniz için saniyeler içinde en yakın moto kurye çağırın. Canlı GPS takip ve şeffaf mesafe tarifesiyle hızlı şehir içi teslimat.',
    metaTitleEn: 'ULAX | Book Nearest Express Moto Courier — Pickup in 15 Mins',
    metaDescEn:
      'Book the nearest verified moto courier for urgent documents and small parcels with live GPS tracking and transparent fares.',
    vehicleLabelTr: 'Moto Kurye (A1/A2)',
    vehicleLabelEn: 'Moto Courier (A1/A2)',
    etaTr: '12–20 dk alım',
    etaEn: '12–20 min pickup',
    capacityTr: '2–15 kg · Zarf & Koli',
    capacityEn: '2–15 kg · Envelopes & Boxes',
    image: '/images/acil-moto-kurye.jpg',
    imageAltTr: 'Şehir içi hızlı paket teslimatı yapan acil moto kurye',
    imageAltEn: 'Urban express moto courier delivering urgent parcels',
  },
  {
    id: 'panelvan-kurye',
    slug: '/panelvan-kurye',
    titleTr: 'Kapalı Kasa Panelvan Kurye',
    titleEn: 'Closed-Body Panel Van Courier',
    shortDescTr:
      'Hacimli koliler, 1 euro palet, tekstil ve ticari sevkiyatlar için K1 belgeli kapalı kasa van kurye.',
    shortDescEn:
      'K1-certified closed-body panel vans for bulky cartons, Euro pallets, and commercial freight up to 750 kg.',
    detailTr:
      'Moto kuryeye sığmayan büyük koliler, mağaza transferleri ve sanayi bölgesi sevkiyatları için yağmur ve darbe korumalı kapalı kasa panelvan araçlar. Sabit tarife veya canlı kurye ihalesiyle hemen araç çağırın.',
    detailEn:
      'Weather-protected commercial panel vans for store transfers, warehouse freight, and bulky cartons. Choose instant fixed pricing or live nearest-3 courier bidding.',
    metaTitleTr: 'ULAX | Kapalı Kasa Panelvan (Van) Kurye Çağır — Palet & Koli',
    metaDescTr:
      'Büyük koli, ticari ürün ve 750 kg’a kadar palet taşımacılığı için en yakın kapalı kasa panelvan kurye çağırın. Canlı takipli şehir içi ekspres van teslimatı.',
    metaTitleEn: 'ULAX | Book Closed-Body Panel Van Courier — Pallets & Cargo',
    metaDescEn:
      'Book a nearby K1-verified panel van courier for bulky cartons and commercial pallets up to 750 kg with live GPS tracking.',
    vehicleLabelTr: 'Panel Van (B + SRC4 + K1)',
    vehicleLabelEn: 'Panel Van (Commercial K1)',
    etaTr: '20–35 dk alım',
    etaEn: '20–35 min pickup',
    capacityTr: '750 kg’a kadar · Palet & Koli',
    capacityEn: 'Up to 750 kg · Pallets & Cargo',
    image: '/images/panelvan-kurye.jpg',
    imageAltTr: 'Koli ve ticari yük taşıyan kapalı kasa panelvan kurye aracı',
    imageAltEn: 'Closed-body panel van courier loaded with e-commerce boxes',
  },
  {
    id: 'gece-kurye',
    slug: '/gece-kurye',
    titleTr: '7/24 Gece & Nöbetçi Kurye',
    titleEn: '24/7 Night Express Courier',
    shortDescTr:
      'Mesai saatleri dışında acil ilaç, yedek parça, pasaport veya unutulan eşyalar için kesintisiz gece kuryesi.',
    shortDescEn:
      'Round-the-clock night courier dispatch for urgent spare parts, travel documents, and after-hours deliveries.',
    detailTr:
      'Akşam ve gece saatlerinde aktif nöbetçi moto ve panelvan kuryelerimizle şehir içi acil ihtiyaçlarınız beklemeden adresten adrese teslim edilir.',
    detailEn:
      'Active after-hours moto and van couriers deliver urgent items door-to-door without waiting until morning.',
    metaTitleTr: 'ULAX | 7/24 Gece Kurye ve Nöbetçi Acil Moto Kurye',
    metaDescTr:
      'Gece saatlerinde acil teslimatlarınız için 7/24 nöbetçi moto kurye ve panelvan kurye çağırın. Anlık konum takibi ve güvenli teslimat PIN doğrulaması.',
    metaTitleEn: 'ULAX | 24/7 Night & After-Hours Express Courier',
    metaDescEn:
      'Book on-duty night moto and panel van couriers 24/7 with live tracking and PIN delivery verification.',
    vehicleLabelTr: 'Nöbetçi Moto & Van',
    vehicleLabelEn: 'On-Duty Moto & Van',
    etaTr: '7/24 aktif nöbetçi ağ',
    etaEn: '24/7 active network',
    capacityTr: '2–750 kg · Acil Gönderi',
    capacityEn: '2–750 kg · Urgent Dispatch',
  },
  {
    id: 'evrak-zarf-kurye',
    slug: '/evrak-zarf-kurye',
    titleTr: 'Evrak & Zarf Kurye',
    titleEn: 'Document & Envelope Courier',
    shortDescTr:
      'Noter evrakı, sözleşme, ihale dosyası ve muhasebe faturaları için 4 haneli PIN korumalı güvenli teslimat.',
    shortDescEn:
      'Notary paperwork, legal contracts, and invoices delivered securely with 4-digit recipient PIN verification.',
    detailTr:
      'Hukuk büroları, gümrük müşavirlikleri ve kurumsal şirketler için zaman kritik evrak gönderimleri. 85 TL taban ücretle şeffaf mesafe fiyatlandırması.',
    detailEn:
      'Time-critical legal and corporate document transport starting at 85 TRY base fare with live digital chain of custody.',
    metaTitleTr: 'ULAX | Acil Evrak ve Zarf Moto Kurye — Güvenli PIN Teslimat',
    metaDescTr:
      'Sözleşme, fatura ve noter evraklarınız için hızlı zarf kurye çağırın. 4 haneli teslimat PIN kodu ve canlı takip ile güvenli kurumsal teslimat.',
    metaTitleEn: 'ULAX | Urgent Document & Envelope Moto Courier',
    metaDescEn:
      'Send contracts, invoices, and notary documents via express moto courier with 4-digit PIN confirmation.',
    vehicleLabelTr: 'Moto Kurye (P1)',
    vehicleLabelEn: 'Moto Courier (P1)',
    etaTr: '12–18 dk alım',
    etaEn: '12–18 min pickup',
    capacityTr: 'En fazla 2 kg · Evrak',
    capacityEn: 'Up to 2 kg · Documents',
  },
  {
    id: 'e-ticaret-koli-dagitimi',
    slug: '/e-ticaret-koli-dagitimi',
    titleTr: 'E-Ticaret Koli Dağıtımı',
    titleEn: 'E-Commerce Same-Day Parcel Delivery',
    shortDescTr:
      'Mağazadan müşteriye aynı gün teslimat ve çoklu koli transferi için hem sabit tarife hem kurye ihale modeli.',
    shortDescEn:
      'Same-day store-to-door e-commerce parcel delivery with fixed tariffs or competitive courier bidding.',
    detailTr:
      'Butikler, elektronik mağazaları ve e-ticaret depoları için aynı saat içinde teslimat. Müşterinize tek tıkla canlı takip bağlantısı paylaşın.',
    detailEn:
      'Same-hour urban fulfillment for retail stores and e-commerce warehouses with shareable live tracking links.',
    metaTitleTr: 'ULAX | Aynı Gün E-Ticaret Koli Dağıtımı — Moto & Van Kurye',
    metaDescTr:
      'E-ticaret siparişleriniz için aynı gün hızlı koli dağıtımı. Moto kurye veya panelvan kurye ile canlı takipli teslimat ve rekabetçi ihale teklifleri.',
    metaTitleEn: 'ULAX | Same-Day E-Commerce Parcel Delivery — Moto & Van',
    metaDescEn:
      'Same-day e-commerce parcel fulfillment via verified moto and panel van couriers with shareable tracking links.',
    vehicleLabelTr: 'Küçük Koli & Panel Van',
    vehicleLabelEn: 'Small Box & Panel Van',
    etaTr: 'Aynı saat ekspres',
    etaEn: 'Same-hour express',
    capacityTr: '15–750 kg · Çoklu Koli',
    capacityEn: '15–750 kg · Multi-Parcel',
  },
];

export const SEO_CITY_HUBS: SeoCityHub[] = [
  {
    id: 'bursa',
    slug: '/bursa-moto-kurye',
    cityTr: 'Bursa Kurye',
    cityEn: 'Bursa Courier',
    districts: ['Osmangazi', 'Nilüfer', 'Yıldırım', 'FSM Bulvarı', 'Ataevler', 'Özlüce', 'NOSAB'],
    etaTr: 'Ort. 14 dk',
    etaEn: 'Avg. 14 min',
    summaryTr:
      'Osmangazi, Nilüfer, Yıldırım ve sanayi bölgelerinde anlık moto kurye ve kapalı kasa panelvan kurye ağı.',
    summaryEn:
      'Instant moto and closed-body panel van network across Osmangazi, Nilüfer, Yıldırım, and industrial zones.',
    metaTitleTr: 'Bursa Moto Kurye ve Panelvan Kurye Çağır — Nilüfer & Osmangazi | ULAX',
    metaDescTr:
      'Bursa Nilüfer, Osmangazi ve Yıldırım genelinde 15 dakikada acil moto kurye veya kapalı kasa panelvan kurye çağırın. Canlı takip ve şeffaf tarife.',
    metaTitleEn: 'Bursa Moto & Panel Van Courier — Nilüfer & Osmangazi | ULAX',
    metaDescEn:
      'Book an express moto or panel van courier across Bursa Nilüfer, Osmangazi, and Yıldırım in 15 minutes.',
  },
  {
    id: 'istanbul',
    slug: '/istanbul-moto-kurye',
    cityTr: 'İstanbul Kurye',
    cityEn: 'Istanbul Courier',
    districts: ['Kadıköy', 'Beşiktaş', 'Şişli', 'Levent', 'Ümraniye', 'Bakırköy', 'İkitelli'],
    etaTr: 'Ort. 15 dk',
    etaEn: 'Avg. 15 min',
    summaryTr:
      'Avrupa ve Anadolu Yakası ana iş merkezleri arasında köprü ve trafik engeline takılmayan hızlı moto & van kurye.',
    summaryEn:
      'Fast cross-district moto and panel van couriers connecting European and Anatolian business hubs.',
    metaTitleTr: 'İstanbul Acil Moto Kurye ve Panelvan Kurye Çağır | ULAX',
    metaDescTr:
      'İstanbul Kadıköy, Beşiktaş, Şişli, Ümraniye ve Bakırköy ilçelerinde saniyeler içinde en yakın moto kurye veya panelvan kurye çağırın.',
    metaTitleEn: 'Istanbul Express Moto & Panel Van Courier | ULAX',
    metaDescEn:
      'Book the nearest moto or panel van courier in Kadıköy, Beşiktaş, Şişli, Ümraniye, and Bakırköy.',
  },
  {
    id: 'ankara',
    slug: '/ankara-moto-kurye',
    cityTr: 'Ankara Kurye',
    cityEn: 'Ankara Courier',
    districts: ['Çankaya', 'Kızılay', 'Yenimahalle', 'Ostim', 'Söğütözü', 'Etimesgut'],
    etaTr: 'Ort. 16 dk',
    etaEn: 'Avg. 16 min',
    summaryTr:
      'Çankaya resmi evrak teslimatları ve Ostim ticari yedek parça sevkiyatları için onaylı ekspres kuryeler.',
    summaryEn:
      'Verified express couriers for Çankaya official documents and Ostim commercial spare-part shipments.',
    metaTitleTr: 'Ankara Moto Kurye ve Panelvan Kurye Çağır — Çankaya & Ostim | ULAX',
    metaDescTr:
      'Ankara Çankaya, Yenimahalle ve Ostim bölgelerinde acil evrak ve koli için en yakın moto kurye veya panelvan kurye çağırın.',
    metaTitleEn: 'Ankara Express Moto & Panel Van Courier — Çankaya & Ostim | ULAX',
    metaDescEn:
      'Fast document and cargo courier dispatch across Ankara Çankaya, Yenimahalle, and Ostim.',
  },
  {
    id: 'izmir',
    slug: '/izmir-moto-kurye',
    cityTr: 'İzmir Kurye',
    cityEn: 'Izmir Courier',
    districts: ['Konak', 'Alsancak', 'Bornova', 'Karşıyaka', 'Bayraklı', 'Gaziemir'],
    etaTr: 'Ort. 15 dk',
    etaEn: 'Avg. 15 min',
    summaryTr:
      'Konak, Bayraklı iş kuleleri, Bornova ve Karşıyaka arasında aynı saat içinde güvenli paket ve palet taşımacılığı.',
    summaryEn:
      'Same-hour parcel and pallet courier coverage connecting Konak, Bayraklı, Bornova, and Karşıyaka.',
    metaTitleTr: 'İzmir Acil Moto Kurye ve Panelvan Kurye Çağır — Konak & Bornova | ULAX',
    metaDescTr:
      'İzmir Konak, Bornova, Bayraklı ve Karşıyaka ilçelerinde hızlı moto kurye ve kapalı kasa panelvan kurye çağırın. Canlı takip ve PIN güvenliği.',
    metaTitleEn: 'Izmir Express Moto & Panel Van Courier — Konak & Bornova | ULAX',
    metaDescEn:
      'Express moto and panel van courier delivery across Izmir Konak, Bornova, Bayraklı, and Karşıyaka.',
  },
];

export function getHomeSeoMeta(lang: Language): SeoPageMeta {
  if (lang === 'en') {
    return {
      title: 'ULAX | Book Nearest Moto Courier, Express & Panel Van Courier',
      description:
        'Book the nearest verified moto courier or closed-body panel van courier in seconds for envelopes, boxes, and urgent parcels. Fast, live-tracked urban express delivery.',
      canonicalPath: '/',
      robots: 'index, follow',
      ogType: 'website',
      ogImage: ULAX_OG_IMAGE_URL,
      keywords:
        'moto courier, express courier, panel van courier, urgent parcel delivery, live tracking courier, Turkey courier network',
    };
  }
  return {
    title: 'ULAX | En Yakın Moto Kurye, Acil Kurye ve Panelvan Kurye Çağır',
    description:
      'Zarf, koli ve acil paketleriniz için saniyeler içinde en yakın moto kurye veya kapalı kasa panelvan kurye çağırın. Hızlı, güvenilir ve canlı takipli şehir içi ekspres teslimat.',
    canonicalPath: '/',
    robots: 'index, follow',
    ogType: 'website',
    ogImage: ULAX_OG_IMAGE_URL,
    keywords:
      'moto kurye, acil kurye, panelvan kurye, van kurye, en yakın moto kurye, şehir içi ekspres teslimat, gece kurye, bursa moto kurye, istanbul moto kurye',
  };
}

export function getWorkspaceSeoMeta(
  view:
    | 'new_order'
    | 'auctions'
    | 'tracking'
    | 'courier'
    | 'courier_auctions'
    | 'admin'
    | 'pricing',
  lang: Language
): SeoPageMeta {
  const isEn = lang === 'en';
  switch (view) {
    case 'new_order':
      return {
        title: isEn
          ? 'Book Express Moto & Panel Van Courier | ULAX'
          : 'Yeni Gönderi — En Yakın Moto Kurye ve Panelvan Kurye Çağır | ULAX',
        description: isEn
          ? 'Calculate instant distance fare or open a live courier auction for moto and closed-body panel van deliveries.'
          : 'Alım ve teslimat adresini seçerek saniyeler içinde en yakın moto kurye veya kapalı kasa panelvan kurye çağırın ya da kuryelerden teklif alın.',
        canonicalPath: '/yeni-gonderi',
        robots: 'index, follow',
      };
    case 'pricing':
      return {
        title: isEn
          ? 'Courier Fare Calculator — Moto & Panel Van Tariff | ULAX'
          : 'Kurye Fiyat Hesapla — Moto Kurye ve Panelvan Kurye Tarifesi | ULAX',
        description: isEn
          ? 'Transparent per-kilometer fare calculator for envelope, small box moto courier, and closed-body panel van deliveries.'
          : 'Zarf, küçük koli moto kurye ve kapalı kasa panelvan kurye mesafe bazlı güncel fiyat hesaplama aracı ve şeffaf tarife tablosu.',
        canonicalPath: '/fiyat-hesapla',
        robots: 'index, follow',
      };
    case 'auctions':
      return {
        title: isEn ? 'My Courier Auctions & Live Bids | ULAX' : 'İhalelerim ve Kurye Teklifleri | ULAX',
        description: isEn
          ? 'Compare real-time delivery bids from the 3 nearest verified couriers and award your shipment in one click.'
          : 'Alım noktanıza en yakın 3 onaylı kuryeden gelen fiyat tekliflerini canlı karşılaştırın ve tek tıkla onaylayın.',
        canonicalPath: '/active-order/auctions',
        robots: 'noindex, nofollow',
      };
    case 'tracking':
      return {
        title: isEn ? 'Live Shipment Tracking | ULAX' : 'Canlı Gönderi Takibi | ULAX',
        description: isEn
          ? 'Track your courier in real time on Google Maps with 4-digit delivery PIN confirmation.'
          : 'Aktif kurye gönderinizi harita üzerinde canlı GPS konumu ve 4 haneli teslimat PIN kodu ile takip edin.',
        canonicalPath: '/active-order',
        robots: 'noindex, nofollow',
      };
    case 'courier':
      return {
        title: isEn ? 'Courier Job Pool | ULAX Courier Panel' : 'Kurye Havuzu | ULAX Kurye Paneli',
        description: isEn
          ? 'Verified moto and panel van courier live job pool.'
          : 'Onaylı moto kurye ve panelvan kuryeler için 5 km GeoHash canlı sipariş havuzu.',
        canonicalPath: '/courier-panel',
        robots: 'noindex, nofollow',
      };
    case 'courier_auctions':
      return {
        title: isEn ? 'Live Courier Auctions | ULAX Courier Panel' : 'Canlı İhaleler | ULAX Kurye Paneli',
        description: isEn
          ? 'Real-time competitive bidding board for verified ULAX couriers.'
          : 'Onaylı ULAX kuryeleri için gerçek zamanlı ihale ve teklif verme paneli.',
        canonicalPath: '/courier-panel/auctions',
        robots: 'noindex, nofollow',
      };
    case 'admin':
      return {
        title: isEn ? 'Admin Operations & KYC Approval | ULAX' : 'Admin Onay ve Operasyon Paneli | ULAX',
        description: isEn
          ? 'Internal courier document verification and fleet operations console.'
          : 'ULAX yetkili kurye evrak onay ve canlı filo yönetim paneli.',
        canonicalPath: '/admin',
        robots: 'noindex, nofollow',
      };
  }
}

export function buildOrganizationAndWebsiteSchema(lang: Language): Record<string, unknown> {
  const isEn = lang === 'en';
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${ULAX_DOMAIN}/#organization`,
        name: 'ULAX',
        alternateName: 'ULAX Ekspres Kurye Ağı',
        url: ULAX_DOMAIN,
        logo: {
          '@type': 'ImageObject',
          url: ULAX_LOGO_URL,
          width: 1200,
          height: 675,
        },
        image: ULAX_OG_IMAGE_URL,
        email: ULAX_CONTACT.infoEmail,
        description: isEn
          ? 'Real-time urban express moto courier and closed-body panel van delivery network across Turkey.'
          : 'Türkiye genelinde şehir içi acil moto kurye, kapalı kasa panelvan kurye ve canlı takipli ekspres teslimat ağı.',
        areaServed: {
          '@type': 'Country',
          name: 'Turkey',
        },
        contactPoint: [
          {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: ULAX_CONTACT.supportEmail,
            availableLanguage: ['Turkish', 'English'],
            areaServed: 'TR',
          },
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${ULAX_DOMAIN}/#website`,
        name: 'ULAX',
        url: ULAX_DOMAIN,
        inLanguage: isEn ? 'en-US' : 'tr-TR',
        publisher: {
          '@id': `${ULAX_DOMAIN}/#organization`,
        },
        potentialAction: [
          {
            '@type': 'OrderAction',
            name: isEn ? 'Book Express Courier' : 'Hızlı Moto veya Panelvan Kurye Çağır',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${ULAX_DOMAIN}/yeni-gonderi`,
              actionPlatform: [
                'http://schema.org/DesktopWebPlatform',
                'http://schema.org/MobileWebPlatform',
              ],
            },
            result: {
              '@type': 'ParcelDelivery',
              name: isEn ? 'Urban Express Courier Shipment' : 'Şehir İçi Ekspres Kurye Gönderisi',
            },
          },
          {
            '@type': 'SearchAction',
            target: `${ULAX_DOMAIN}/?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        ],
      },
    ],
  };
}

export function buildCourierServiceSchema(lang: Language): Record<string, unknown> {
  const isEn = lang === 'en';
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${ULAX_DOMAIN}/#courier-service`,
    serviceType: isEn
      ? 'CourierService — Express Moto Courier & Panel Van Delivery'
      : 'CourierService — Acil Moto Kurye ve Kapalı Kasa Panelvan Kurye Hizmeti',
    name: isEn
      ? 'ULAX Urban Express Moto & Panel Van Courier Network'
      : 'ULAX Şehir İçi Moto Kurye, Acil Kurye ve Panelvan Kurye',
    provider: {
      '@id': `${ULAX_DOMAIN}/#organization`,
    },
    areaServed: [
      { '@type': 'Country', name: 'Türkiye' },
      { '@type': 'City', name: 'Bursa' },
      { '@type': 'City', name: 'İstanbul' },
      { '@type': 'City', name: 'Ankara' },
      { '@type': 'City', name: 'İzmir' },
    ],
    availableChannel: {
      '@type': 'ServiceChannel',
      serviceUrl: ULAX_DOMAIN,
      availableLanguage: ['Turkish', 'English'],
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: isEn ? 'ULAX Express Delivery Services' : 'ULAX Kurye ve Ekspres Teslimat Hizmetleri',
      itemListElement: [
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: isEn ? 'Document & Envelope Moto Courier' : 'Evrak & Zarf Moto Kurye',
            description: isEn
              ? 'Fast city moto courier for contracts, invoices, keys, and envelopes up to 2 kg.'
              : 'Sözleşme, fatura, anahtar ve 2 kg’a kadar acil evrak/zarf gönderileri için hızlı moto kurye.',
          },
          priceSpecification: {
            '@type': 'DeliveryChargeSpecification',
            appliesToDeliveryMethod: 'http://purl.org/goodrelations/v1#DeliveryModeDirectDownload',
            price: TARIFFS.envelope.minTotal,
            priceCurrency: 'TRY',
            eligibleRegion: { '@type': 'Country', name: 'TR' },
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: isEn ? 'Express / VIP Small Box Moto Courier' : 'Ekspres / VIP Küçük Koli Moto Kurye',
            description: isEn
              ? 'Urgent e-commerce boxes and parcels up to 15 kg with live GPS tracking and 4-digit PIN.'
              : '15 kg’a kadar e-ticaret paketleri ve küçük koliler için canlı takipli acil/VIP moto kurye.',
          },
          priceSpecification: {
            '@type': 'DeliveryChargeSpecification',
            price: TARIFFS.small_box.minTotal,
            priceCurrency: 'TRY',
            eligibleRegion: { '@type': 'Country', name: 'TR' },
          },
        },
        {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: isEn
              ? 'Closed-Body Panel Van Courier (Bulky Boxes & Pallets)'
              : 'Kapalı Kasa Panelvan Kurye (Hacimli Koli & Ticari Yük)',
            description: isEn
              ? 'Commercial closed-body panel van courier for bulky cartons and pallets up to 750 kg.'
              : '750 kg’a kadar hacimli koliler, 1 euro palet ve ticari ürün taşımacılığı için K1 belgeli kapalı kasa panelvan kurye.',
          },
          priceSpecification: {
            '@type': 'DeliveryChargeSpecification',
            price: TARIFFS.pallet.minTotal,
            priceCurrency: 'TRY',
            eligibleRegion: { '@type': 'Country', name: 'TR' },
          },
        },
      ],
    },
  };
}

export function buildFaqSchema(lang: Language): Record<string, unknown> {
  const isEn = lang === 'en';
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: SEO_FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: isEn ? item.questionEn : item.questionTr,
      acceptedAnswer: {
        '@type': 'Answer',
        text: isEn ? item.answerEn : item.answerTr,
      },
    })),
  };
}
