import React, { useEffect, useRef } from 'react';
import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { computeDistanceKm } from '../lib/pricing';
import { LatLngLiteral } from '../types/logistics';

export const FALLBACK_ROAD_FACTOR = 1.3;

export interface RouteComputedResult {
  distanceKm: number;
  durationMin: number;
  isFallback?: boolean;
}

interface RoutePolylineLayerProps {
  origin: LatLngLiteral | null;
  destination: LatLngLiteral | null;
  strokeColor?: string;
  onRouteComputed?: (result: RouteComputedResult) => void;
  onRouteError?: (message: string | null) => void;
  onRouteLoading?: (loading: boolean) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function keyOf(pt: LatLngLiteral | null): string {
  if (!pt) return '';
  return `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`;
}

function buildFallbackRouteMetrics(
  origin: LatLngLiteral,
  destination: LatLngLiteral
): RouteComputedResult {
  const straightKm = computeDistanceKm(origin.lat, origin.lng, destination.lat, destination.lng);
  const distanceKm = Math.max(0.8, Number((straightKm * FALLBACK_ROAD_FACTOR).toFixed(2)));
  const durationMin = Math.max(5, Math.round(distanceKm * 2.8));
  return { distanceKm, durationMin, isFallback: true };
}

/**
 * Renders driving route polylines using the modern Google Maps Routes library
 * (`Route.computeRoutes` + `createPolylines()`).
 * Automatically falls back to haversine x 1.3 road factor without surfacing UI errors
 * if Google Routes API is unavailable or times out.
 */
export const RoutePolylineLayer: React.FC<RoutePolylineLayerProps> = ({
  origin,
  destination,
  strokeColor = '#1D4ED8',
  onRouteComputed,
  onRouteError,
  onRouteLoading,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onRouteComputedRef = useRef(onRouteComputed);
  const onRouteErrorRef = useRef(onRouteError);
  const onRouteLoadingRef = useRef(onRouteLoading);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onRouteComputedRef.current = onRouteComputed;
    onRouteErrorRef.current = onRouteError;
    onRouteLoadingRef.current = onRouteLoading;
  });

  const originKey = keyOf(origin);
  const destinationKey = keyOf(destination);

  useEffect(() => {
    if (!originKey || !destinationKey || !originRef.current || !destinationRef.current) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteErrorRef.current?.(null);
      onRouteLoadingRef.current?.(false);
      return;
    }

    const applyFallbackRoute = (reason: string, err?: unknown) => {
      if (err !== undefined) {
        console.error(`[ULAX Google Routes API] ${reason}:`, err);
      } else {
        console.error(`[ULAX Google Routes API] ${reason}`);
      }
      const orig = originRef.current;
      const dest = destinationRef.current;
      if (!orig || !dest) return;

      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];

      if (map && typeof google !== 'undefined' && google.maps?.Polyline) {
        const fallbackLine = new google.maps.Polyline({
          path: [orig, dest],
          geodesic: true,
          strokeColor,
          strokeOpacity: 0.75,
          strokeWeight: 4,
        });
        fallbackLine.setMap(map);
        polylinesRef.current = [fallbackLine];

        if (google.maps.LatLngBounds) {
          const bounds = new google.maps.LatLngBounds();
          bounds.extend(orig);
          bounds.extend(dest);
          map.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 });
        }
      }

      onRouteErrorRef.current?.(null);
      onRouteLoadingRef.current?.(false);
      onRouteComputedRef.current?.(buildFallbackRouteMetrics(orig, dest));
    };

    if (!routesLib || !map) {
      // Immediately supply haversine x 1.3 fallback if Google Routes library isn't available yet
      const orig = originRef.current;
      const dest = destinationRef.current;
      onRouteErrorRef.current?.(null);
      onRouteLoadingRef.current?.(false);
      onRouteComputedRef.current?.(buildFallbackRouteMetrics(orig, dest));
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:DRIVING:${strokeColor}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onRouteLoadingRef.current?.(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode: 'DRIVING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteErrorRef.current?.(null);
    onRouteLoadingRef.current?.(true);

    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(
        () => reject(new Error('Google Routes API zaman aşımına uğradı.')),
        4500
      );
    });

    Promise.race([activePromise, timeoutPromise])
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current?.(false);

        if (!routes || routes.length === 0) {
          applyFallbackRoute('Rota sonucu boş döndü, kuş uçuşu x 1.3 yedeği kullanılıyor.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor,
            strokeOpacity: 0.9,
            strokeWeight: 5,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, { top: 48, right: 48, bottom: 48, left: 48 });
        }

        const distanceKm = Math.max(0.5, (primaryRoute.distanceMeters ?? 1000) / 1000);
        const durationMin = Math.max(1, (primaryRoute.durationMillis ?? 300000) / 60000);
        onRouteComputedRef.current?.({ distanceKm, durationMin, isFallback: false });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        applyFallbackRoute('Route.computeRoutes başarısız oldu, kuş uçuşu x 1.3 yedeği kullanılıyor', err);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, strokeColor]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
};
