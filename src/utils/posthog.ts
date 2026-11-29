import posthog from 'posthog-js';

let initialized = false;

export function initPostHog(): void {
  if (initialized || typeof window === 'undefined') return;

  const token =
    import.meta.env.MINT_VITE_POSTHOG_PROJECT_TOKEN ||
    import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;

  if (!token) return;

  const host =
    import.meta.env.MINT_VITE_POSTHOG_HOST ||
    import.meta.env.VITE_POSTHOG_HOST ||
    'https://us.i.posthog.com';

  posthog.init(token, {
    api_host: host,
    person_profiles: 'identified_only',
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
  });

  initialized = true;
}

export function capturePostHogPageview(path?: string): void {
  if (!initialized || typeof window === 'undefined') return;
  posthog.capture('$pageview', {
    $current_url: path ? `${window.location.origin}${path}` : window.location.href,
  });
}

export { posthog };
