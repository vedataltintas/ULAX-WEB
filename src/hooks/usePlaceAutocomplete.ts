import { useCallback, useEffect, useRef, useState } from 'react';
import { GOOGLE_MAPS_API_KEY } from '../lib/mapsConfig';
import { SelectedAddress } from '../types/logistics';

const GOOGLE_PLACES_AUTOCOMPLETE_URL =
  'https://places.googleapis.com/v1/places:autocomplete';
const GOOGLE_PLACES_DETAILS_BASE_URL = 'https://places.googleapis.com/v1/places';
const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

export interface UnifiedAddressSuggestion {
  id: string;
  source: 'google' | 'nominatim';
  mainText: string;
  secondaryText: string;
  fullText: string;
  // Populated when source === 'google'
  placeId?: string;
  // Populated directly when source === 'nominatim'
  lat?: number;
  lng?: number;
}

export interface UsePlaceAutocompleteReturn {
  suggestions: UnifiedAddressSuggestion[];
  source: 'google' | 'nominatim' | null;
  isLoading: boolean;
  hasSearched: boolean;
  resetSession: () => void;
}

interface GoogleAutocompleteRestSuggestion {
  placePrediction?: {
    place?: string;
    placeId?: string;
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
}

interface GoogleAutocompleteRestResponse {
  suggestions?: GoogleAutocompleteRestSuggestion[];
}

interface GooglePlaceDetailsRestResponse {
  id?: string;
  formattedAddress?: string;
  displayName?: { text?: string };
  location?: {
    latitude?: number;
    longitude?: number;
  };
}

interface NominatimAddressFields {
  shop?: string;
  amenity?: string;
  mall?: string;
  building?: string;
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  town?: string;
  city_district?: string;
  county?: string;
  city?: string;
  province?: string;
  state?: string;
}

interface NominatimSearchItem {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  address?: NominatimAddressFields;
}

/**
 * Queries Google Places API (New) REST autocomplete endpoint with Turkey filter and dynamic TR/EN language.
 */
async function searchGooglePlacesRest(
  query: string,
  lang: 'tr' | 'en',
  signal?: AbortSignal
): Promise<UnifiedAddressSuggestion[]> {
  if (!GOOGLE_MAPS_API_KEY) {
    throw new Error('GOOGLE_MAPS_API_KEY tanımlı değil.');
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 4500);
  const onExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(GOOGLE_PLACES_AUTOCOMPLETE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      },
      body: JSON.stringify({
        input: query,
        includedRegionCodes: ['tr'],
        languageCode: lang,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(
        `Google Places REST HTTP ${response.status}${errorBody ? `: ${errorBody.slice(0, 300)}` : ''}`
      );
    }

    const data = (await response.json()) as GoogleAutocompleteRestResponse;
    const rawSuggestions = Array.isArray(data.suggestions) ? data.suggestions : [];

    return rawSuggestions
      .map((item): UnifiedAddressSuggestion | null => {
        const pred = item.placePrediction;
        if (!pred) return null;

        const fullText = pred.text?.text?.trim() || '';
        const mainText = pred.structuredFormat?.mainText?.text?.trim() || fullText;
        const secondaryText = pred.structuredFormat?.secondaryText?.text?.trim() || '';
        const placeId =
          pred.placeId?.trim() ||
          (pred.place?.startsWith('places/') ? pred.place.slice('places/'.length) : pred.place);

        if (!mainText || !placeId) return null;

        return {
          id: `g_${placeId}`,
          source: 'google',
          mainText,
          secondaryText,
          fullText: fullText || [mainText, secondaryText].filter(Boolean).join(', '),
          placeId,
        };
      })
      .filter((item): item is UnifiedAddressSuggestion => item !== null);
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Free fallback Turkish address & POI search powered by OpenStreetMap Nominatim.
 * Covers venues, malls (e.g. Podyumpark Bursa), streets, neighborhoods, and districts with coordinates.
 */
export async function searchNominatimTurkey(
  query: string,
  lang: 'tr' | 'en' = 'tr',
  signal?: AbortSignal
): Promise<UnifiedAddressSuggestion[]> {
  const url = `${NOMINATIM_SEARCH_URL}?format=json&addressdetails=1&countrycodes=tr&accept-language=${lang}&limit=6&q=${encodeURIComponent(query)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`Nominatim HTTP ${response.status}`);
  }

  const data = (await response.json()) as NominatimSearchItem[];
  if (!Array.isArray(data)) return [];

  return data
    .map((item): UnifiedAddressSuggestion | null => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const addr = item.address ?? {};
      const venueName =
        item.name?.trim() ||
        addr.shop ||
        addr.mall ||
        addr.amenity ||
        addr.building;

      const primaryParts = [
        venueName,
        addr.road || addr.pedestrian,
        addr.neighbourhood || addr.quarter || addr.suburb,
      ].filter((part, idx, arr): part is string => Boolean(part) && arr.indexOf(part) === idx);

      const district = addr.town || addr.city_district || addr.county;
      const city = addr.province || addr.city || addr.state;
      const countryLabel = lang === 'en' ? 'Turkey' : 'Türkiye';
      const secondaryParts = [
        addr.neighbourhood || addr.quarter || addr.suburb,
        district,
        city,
        countryLabel,
      ].filter(
        (part, idx, arr): part is string =>
          typeof part === 'string' &&
          part.length > 0 &&
          arr.indexOf(part) === idx &&
          !primaryParts.slice(0, 2).includes(part)
      );

      const mainText =
        primaryParts.length > 0
          ? primaryParts.slice(0, 2).join(', ')
          : item.display_name.split(',')[0]?.trim() || item.display_name;

      const secondaryText =
        secondaryParts.length > 0
          ? secondaryParts.join(', ')
          : item.display_name
              .split(',')
              .slice(1, 4)
              .map((s) => s.trim())
              .filter(Boolean)
              .join(', ');

      const fullText = [mainText, secondaryText].filter(Boolean).join(', ');

      return {
        id: `osm_${item.place_id}`,
        source: 'nominatim',
        mainText,
        secondaryText,
        fullText: fullText || item.display_name,
        lat,
        lng,
      };
    })
    .filter((item): item is UnifiedAddressSuggestion => item !== null);
}

/**
 * Resolves exact coordinates & formatted address for a selected suggestion.
 * Uses Google Place Details REST for Google suggestions and falls back to Nominatim seamlessly.
 */
export async function resolveSuggestionToAddress(
  suggestion: UnifiedAddressSuggestion,
  lang: 'tr' | 'en' = 'tr'
): Promise<SelectedAddress | null> {
  if (
    suggestion.source === 'nominatim' &&
    typeof suggestion.lat === 'number' &&
    typeof suggestion.lng === 'number'
  ) {
    return {
      address: suggestion.fullText,
      lat: suggestion.lat,
      lng: suggestion.lng,
      placeId: suggestion.id,
    };
  }

  if (suggestion.source === 'google' && suggestion.placeId && GOOGLE_MAPS_API_KEY) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(
        `${GOOGLE_PLACES_DETAILS_BASE_URL}/${encodeURIComponent(suggestion.placeId)}?languageCode=${lang}`,
        {
          method: 'GET',
          headers: {
            'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
            'X-Goog-FieldMask': 'id,displayName,formattedAddress,location',
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(
          `Google Place Details HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 300)}` : ''}`
        );
      }

      const data = (await response.json()) as GooglePlaceDetailsRestResponse;
      const lat = data.location?.latitude;
      const lng = data.location?.longitude;

      if (typeof lat === 'number' && typeof lng === 'number') {
        const displayName = data.displayName?.text?.trim();
        const formattedAddress = data.formattedAddress?.trim();
        const address =
          displayName &&
          formattedAddress &&
          !formattedAddress.toLowerCase().includes(displayName.toLowerCase())
            ? `${displayName}, ${formattedAddress}`
            : formattedAddress || displayName || suggestion.fullText;

        return {
          address,
          lat,
          lng,
          placeId: data.id || suggestion.placeId,
        };
      }
      throw new Error('Google Place Details location alanı boş döndü.');
    } catch (err) {
      console.error('[ULAX Google Place Details REST Hatası — Nominatim yedeğine geçiliyor]:', err);
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  // Automatic Nominatim coordinate lookup fallback
  const fallbackQueries = [suggestion.fullText, suggestion.mainText].filter(
    (q, idx, arr) => Boolean(q) && arr.indexOf(q) === idx
  );

  for (const fallbackQuery of fallbackQueries) {
    try {
      const matches = await searchNominatimTurkey(fallbackQuery, lang);
      const first = matches[0];
      if (first && typeof first.lat === 'number' && typeof first.lng === 'number') {
        return {
          address: suggestion.fullText || first.fullText,
          lat: first.lat,
          lng: first.lng,
          placeId: suggestion.placeId || first.id,
        };
      }
    } catch (osmErr) {
      console.error('[ULAX Nominatim Koordinat Yedeği Hatası]:', osmErr);
    }
  }

  return null;
}

export function usePlaceAutocomplete(
  inputString: string,
  enabled = true,
  lang: 'tr' | 'en' = 'tr'
): UsePlaceAutocompleteReturn {
  const lastFetchedKeyRef = useRef<string | null>(null);

  const [suggestions, setSuggestions] = useState<UnifiedAddressSuggestion[]>([]);
  const [source, setSource] = useState<'google' | 'nominatim' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const trimmed = inputString.trim();

  useEffect(() => {
    if (!enabled) return;

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions((prev) => (prev.length > 0 ? [] : prev));
      setSource(null);
      setIsLoading(false);
      setHasSearched(false);
      return;
    }

    const requestKey = `${trimmed}::${lang}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;
    const abortController = new AbortController();

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;
      setIsLoading(true);
      setHasSearched(false);

      const executeSearch = async () => {
        // 1. Primary: Google Places API (New) REST POST
        try {
          const googleResults = await searchGooglePlacesRest(
            trimmed,
            lang,
            abortController.signal
          );
          if (cancelled) return;

          if (googleResults.length > 0) {
            completed = true;
            setSuggestions(googleResults);
            setSource('google');
            setIsLoading(false);
            setHasSearched(true);
            return;
          }
          console.error(
            '[ULAX Google Places REST] Boş sonuç döndü, OpenStreetMap Nominatim Türkiye yedeğine geçiliyor.'
          );
        } catch (googleErr) {
          if (cancelled || abortController.signal.aborted) return;
          console.error(
            '[ULAX Google Places REST Hatası — OpenStreetMap Nominatim Türkiye yedeğine geçiliyor]:',
            googleErr
          );
        }

        // 2. Fallback: Free OpenStreetMap Nominatim Turkey API (never shows red error UI)
        try {
          const osmResults = await searchNominatimTurkey(
            trimmed,
            lang,
            abortController.signal
          );
          if (cancelled) return;
          completed = true;
          setSuggestions(osmResults);
          setSource(osmResults.length > 0 ? 'nominatim' : null);
          setIsLoading(false);
          setHasSearched(true);
        } catch (osmErr) {
          if (cancelled || abortController.signal.aborted) return;
          console.error('[ULAX Nominatim Yedek Adres Servisi Hatası]:', osmErr);
          completed = true;
          setSuggestions([]);
          setSource(null);
          setIsLoading(false);
          setHasSearched(true);
        }
      };

      void executeSearch();
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      abortController.abort();
      if (!completed) {
        if (lastFetchedKeyRef.current === requestKey) {
          lastFetchedKeyRef.current = null;
        }
        setIsLoading(false);
      }
    };
  }, [enabled, trimmed, lang]);

  const resetSession = useCallback(() => {
    lastFetchedKeyRef.current = null;
    setSource(null);
    setSuggestions([]);
    setIsLoading(false);
    setHasSearched(false);
  }, []);

  return { suggestions, source, isLoading, hasSearched, resetSession };
}
