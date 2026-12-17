import { SITE_CONFIG } from '@/config/site';
import { getRouteSeo } from '@/config/seo';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyRouteSeo(path: string): void {
  if (typeof document === 'undefined') return;
  const isEphemeralRoom = path.startsWith('/listen/');
  // Shared links (/open/…) are one person's song, not pages to index.
  const isSharedLink = path === '/open' || path.startsWith('/open/');
  const ephemeralTitle = isEphemeralRoom ? 'Listen Together — Mint' : isSharedLink ? 'Open in Mint' : null;
  const meta = getRouteSeo(path);
  const canonicalUrl = `${SITE_CONFIG.siteUrl}${meta.path === '/' ? '/' : meta.path}`;
  const ogImageUrl = `${SITE_CONFIG.siteUrl}${meta.ogImage}`;

  document.title = ephemeralTitle ?? meta.title;
  upsertMeta('name', 'robots', ephemeralTitle ? 'noindex, nofollow' : 'index, follow');
  upsertMeta('name', 'description', meta.description);
  upsertMeta('property', 'og:title', ephemeralTitle ?? meta.title);
  upsertMeta('property', 'og:description', meta.description);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImageUrl);
  upsertMeta('property', 'og:image:alt', meta.ogImageAlt);
  upsertMeta('name', 'twitter:title', ephemeralTitle ?? meta.title);
  upsertMeta('name', 'twitter:description', meta.description);
  upsertMeta('name', 'twitter:image', ogImageUrl);
  upsertMeta('name', 'twitter:image:alt', meta.ogImageAlt);
  upsertCanonical(canonicalUrl);
}
