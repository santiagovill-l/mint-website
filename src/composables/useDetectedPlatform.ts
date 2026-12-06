import { computed, onMounted, ref } from 'vue';
import { SITE_CONFIG, type SiteDownload } from '@/config/site';
import { registerPlatformContext } from '@/utils/posthog';

/**
 * What the visitor is browsing from:
 * - a desktop with a Mint build ('windows' | 'macos' | 'linux-*'),
 * - a phone or tablet ('mobile'), which has no Mint build,
 * - or 'unknown' before the page has mounted (prerendered HTML) or when it cannot be told.
 */
export type DetectedPlatform = SiteDownload['id'] | 'mobile' | 'unknown';

interface UADataLike {
  platform?: string;
  mobile?: boolean;
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
}

function detect(): DetectedPlatform {
  const nav = navigator as Navigator & { userAgentData?: UADataLike };
  const ua = navigator.userAgent.toLowerCase();
  const hinted = nav.userAgentData?.platform?.toLowerCase() ?? '';
  const platform = `${hinted} ${navigator.platform ?? ''}`.toLowerCase();

  // iPadOS reports itself as a Mac; touch points give it away.
  const iPadAsMac = ua.includes('macintosh') && navigator.maxTouchPoints > 1;
  if (nav.userAgentData?.mobile || iPadAsMac || /android|iphone|ipad|ipod|mobile/.test(ua)) {
    return 'mobile';
  }
  if (platform.includes('win') || ua.includes('windows')) return 'windows';
  if (platform.includes('mac') || ua.includes('mac os')) return 'macos';
  if (platform.includes('linux') || ua.includes('linux') || ua.includes('x11')) {
    return /ubuntu|debian|mint|pop!?_os/.test(ua) ? 'linux-deb' : 'linux-appimage';
  }
  return 'unknown';
}

/**
 * Detects the visitor's system after mount, so the prerendered HTML (and crawlers) keep the
 * Windows default and the page never hydrates to a different result.
 */
export function useDetectedPlatform() {
  const platform = ref<DetectedPlatform>('unknown');
  /** True on a Mac that reports an Intel CPU (Chromium only); the macOS build is Apple Silicon. */
  const intelMac = ref(false);

  onMounted(() => {
    platform.value = detect();
    registerPlatformContext(platform.value, false);
    const uaData = (navigator as Navigator & { userAgentData?: UADataLike }).userAgentData;
    if (platform.value === 'macos' && uaData?.getHighEntropyValues) {
      uaData
        .getHighEntropyValues(['architecture'])
        .then((values) => {
          intelMac.value = values.architecture === 'x86';
          if (intelMac.value) {
            registerPlatformContext(platform.value, true);
          }
        })
        .catch(() => {
          // Hint refused: keep offering the Apple Silicon build.
        });
    }
  });

  /** The build to offer first: the visitor's, or Windows when there is none for their system. */
  const primary = computed<SiteDownload>(() => {
    const id = platform.value;
    return SITE_CONFIG.downloads.find((item) => item.id === id) ?? SITE_CONFIG.downloads[0]!;
  });

  /** True when `primary` is the visitor's own build, so it can be downloaded straight away. */
  const matched = computed(() => primary.value.id === platform.value && !intelMac.value);

  /** Short system name for buttons: "Windows", "macOS" or "Linux". */
  const primaryName = computed(() => primary.value.platform.split(' · ')[0]!);

  return { platform, intelMac, primary, primaryName, matched };
}
