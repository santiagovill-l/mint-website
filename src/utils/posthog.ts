import posthog from 'posthog-js';
import { SITE_CONFIG, type SiteDownload } from '@/config/site';

let initialized = false;

const DEFAULT_US_INGEST_HOST = 'https://us.i.posthog.com';
const DEFAULT_US_UI_HOST = 'https://us.posthog.com';
const DEFAULT_EU_UI_HOST = 'https://eu.posthog.com';

function resolvePostHogHosts(): { apiHost: string; uiHost: string } {
  const configuredHost = (
    import.meta.env.MINT_VITE_POSTHOG_HOST ||
    import.meta.env.VITE_POSTHOG_HOST ||
    DEFAULT_US_INGEST_HOST
  ).replace(/\/+$/, '');

  const isEuHost = configuredHost.includes('eu.i.posthog.com') || configuredHost.includes('eu.posthog.com');
  const isDefaultUsHost =
    configuredHost === DEFAULT_US_INGEST_HOST ||
    configuredHost === DEFAULT_US_UI_HOST ||
    configuredHost === 'https://app.posthog.com';

  // Route production US traffic through Vercel's first-party /ingest reverse proxy
  // so ad blockers do not drop analytics events.
  const apiHost = !import.meta.env.DEV && isDefaultUsHost ? '/ingest' : configuredHost;
  const uiHost = isEuHost ? DEFAULT_EU_UI_HOST : DEFAULT_US_UI_HOST;

  return { apiHost, uiHost };
}

export function initPostHog(): void {
  if (initialized || typeof window === 'undefined') return;

  const token =
    import.meta.env.MINT_VITE_POSTHOG_PROJECT_TOKEN ||
    import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;

  if (!token) return;

  const { apiHost, uiHost } = resolvePostHogHosts();

  posthog.init(token, {
    api_host: apiHost,
    ui_host: uiHost,
    person_profiles: 'identified_only',
    capture_pageview: false,
    capture_pageleave: true,
    capture_dead_clicks: true,
    capture_exceptions: true,
    capture_performance: {
      web_vitals: true,
    },
    autocapture: true,
    respect_dnt: true,
    loaded: (ph) => {
      ph.register({
        app_surface: 'website',
        site_version: SITE_CONFIG.version,
      });
    },
  });

  initialized = true;
}

export function capturePostHogPageview(path?: string): void {
  if (!initialized || typeof window === 'undefined') return;
  posthog.capture('$pageview', {
    $current_url: path ? `${window.location.origin}${path}` : window.location.href,
  });
}

export function registerPlatformContext(platform: string, isIntelMac: boolean): void {
  if (!initialized || typeof window === 'undefined') return;
  posthog.register({
    detected_platform: platform,
    is_intel_mac: isIntelMac,
  });
}

export function trackEvent(event: string, properties?: Record<string, unknown>): void {
  if (!initialized || typeof window === 'undefined') return;
  posthog.capture(event, properties);
}

export function trackDownloadStarted(params: {
  item: SiteDownload;
  source: 'home_hero' | 'download_primary' | 'download_other';
  detectedPlatform: string;
}): void {
  trackEvent('download_started', {
    platform_id: params.item.id,
    platform_name: params.item.platform,
    file_name: params.item.fileName,
    file_size: params.item.size,
    is_preview: Boolean(params.item.preview),
    version: SITE_CONFIG.version,
    source: params.source,
    detected_platform: params.detectedPlatform,
  });
}

export function trackChecksumCopied(item: SiteDownload): void {
  trackEvent('checksum_copied', {
    platform_id: item.id,
    file_name: item.fileName,
    version: SITE_CONFIG.version,
  });
}

export function trackCtaClicked(cta: string, location: string, destination: string): void {
  trackEvent('cta_clicked', {
    cta,
    location,
    destination,
  });
}

export function trackOutboundLink(label: string, location: string, href: string): void {
  trackEvent('outbound_link_clicked', {
    label,
    location,
    href,
  });
}

export function trackDemoInteraction(
  demo: string,
  action: string,
  value: string,
  extra?: Record<string, unknown>,
): void {
  trackEvent('demo_interaction', {
    demo,
    action,
    value,
    ...extra,
  });
}

export function trackFaqToggled(faqId: string, page: 'home' | 'support', expanded: boolean): void {
  if (!expanded) return;
  trackEvent('faq_expanded', {
    faq_id: faqId,
    page,
  });
}

export function capturePostHogException(error: unknown, context?: Record<string, unknown>): void {
  if (!initialized || typeof window === 'undefined') return;
  if (typeof posthog.captureException === 'function') {
    posthog.captureException(error, context);
  }
}

export { posthog };
