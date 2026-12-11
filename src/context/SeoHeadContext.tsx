import React, { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import { Language } from '../lib/i18n';
import { ULAX_OG_IMAGE_URL } from '../lib/seoConfig';
import { ULAX_DOMAIN } from '../lib/siteConfig';

export interface SeoHeadPayload {
  title: string;
  description: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  keywords?: string;
  lang?: Language;
  jsonLd?: Array<{ id: string; data: Record<string, unknown> }>;
}

interface SeoHeadContextValue {
  applySeoHead: (payload: SeoHeadPayload) => void;
}

const SeoHeadContext = createContext<SeoHeadContextValue>({
  applySeoHead: () => {},
});

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function resolveCanonicalUrl(canonicalPath?: string): string {
  const normalizedPath = canonicalPath
    ? canonicalPath.startsWith('/')
      ? canonicalPath
      : `/${canonicalPath}`
    : typeof window !== 'undefined'
      ? window.location.pathname || '/'
      : '/';

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'ulax.com.tr' || host === 'www.ulax.com.tr') {
      return `${ULAX_DOMAIN}${normalizedPath}`;
    }
    if (host.includes('localhost') || host.includes('ais-dev') || host.includes('ais-pre')) {
      return `${ULAX_DOMAIN}${normalizedPath}`;
    }
    return `${window.location.origin}${normalizedPath}`;
  }
  return `${ULAX_DOMAIN}${normalizedPath}`;
}

/**
 * React 19-native dynamic document <head> & JSON-LD structured data provider
 * (drop-in equivalent of react-helmet-async without React 18 peer-dependency conflicts).
 */
export const SeoHeadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const injectedSchemaIdsRef = useRef<Set<string>>(new Set());

  const applySeoHead = useCallback((payload: SeoHeadPayload) => {
    if (typeof document === 'undefined') return;

    const lang = payload.lang ?? 'tr';
    const canonicalUrl = resolveCanonicalUrl(payload.canonicalPath);
    const ogImage = payload.ogImage || ULAX_OG_IMAGE_URL;
    const robots = payload.robots || 'index, follow';
    const ogType = payload.ogType || 'website';

    document.documentElement.lang = lang;
    document.title = payload.title;

    // Standard SEO Meta Tags
    upsertMetaTag('name', 'description', payload.description);
    upsertMetaTag('name', 'robots', robots);
    if (payload.keywords) {
      upsertMetaTag('name', 'keywords', payload.keywords);
    }

    // Dynamic Canonical URL
    upsertLinkTag('canonical', canonicalUrl);

    // Open Graph (WhatsApp, LinkedIn, Facebook, Slack)
    upsertMetaTag('property', 'og:site_name', 'ULAX');
    upsertMetaTag('property', 'og:type', ogType);
    upsertMetaTag('property', 'og:locale', lang === 'en' ? 'en_US' : 'tr_TR');
    upsertMetaTag('property', 'og:title', payload.title);
    upsertMetaTag('property', 'og:description', payload.description);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', ogImage);
    upsertMetaTag('property', 'og:image:alt', payload.title);

    // Twitter / X Summary Large Image Card
    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', payload.title);
    upsertMetaTag('name', 'twitter:description', payload.description);
    upsertMetaTag('name', 'twitter:image', ogImage);

    // Sync JSON-LD Structured Data <script type="application/ld+json">
    if (payload.jsonLd) {
      const nextIds = new Set(payload.jsonLd.map((entry) => entry.id));

      // Remove stale dynamically injected schemas not in the current view
      for (const prevId of injectedSchemaIdsRef.current) {
        if (!nextIds.has(prevId)) {
          const oldNode = document.head.querySelector(
            `script[type="application/ld+json"][data-ulax-seo="${prevId}"]`
          );
          if (oldNode) oldNode.remove();
        }
      }

      for (const entry of payload.jsonLd) {
        let scriptEl = document.head.querySelector(
          `script[type="application/ld+json"][data-ulax-seo="${entry.id}"]`
        ) as HTMLScriptElement | null;
        if (!scriptEl) {
          scriptEl = document.createElement('script');
          scriptEl.type = 'application/ld+json';
          scriptEl.setAttribute('data-ulax-seo', entry.id);
          document.head.appendChild(scriptEl);
        }
        scriptEl.textContent = JSON.stringify(entry.data);
      }

      injectedSchemaIdsRef.current = nextIds;
    }
  }, []);

  return <SeoHeadContext.Provider value={{ applySeoHead }}>{children}</SeoHeadContext.Provider>;
};

export function useSeoHead(): SeoHeadContextValue {
  return useContext(SeoHeadContext);
}

/**
 * Declarative SEO component — place inside any page or view to dynamically update
 * <title>, meta tags, Open Graph, Twitter cards, canonical link, and JSON-LD schemas.
 */
export const SeoHead: React.FC<SeoHeadPayload> = ({
  title,
  description,
  canonicalPath,
  robots,
  ogType,
  ogImage,
  keywords,
  lang,
  jsonLd,
}) => {
  const { applySeoHead } = useSeoHead();
  const schemaSignature = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    applySeoHead({
      title,
      description,
      canonicalPath,
      robots,
      ogType,
      ogImage,
      keywords,
      lang,
      jsonLd,
    });
  }, [
    applySeoHead,
    title,
    description,
    canonicalPath,
    robots,
    ogType,
    ogImage,
    keywords,
    lang,
    schemaSignature,
  ]);

  return null;
};
