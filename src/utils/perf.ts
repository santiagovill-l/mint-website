export type BrowserEngine = 'chrome' | 'edge' | 'firefox' | 'safari' | 'other';
export type GpuTier = 'hardware' | 'software';

export interface BrowserPerfProfile {
  browser: BrowserEngine;
  gpu: GpuTier;
}

const SOFTWARE_GPU_RE = /swiftshader|llvmpipe|software|basic render driver|mesa offscreen/i;

let cachedBrowser: BrowserEngine | null = null;
let cachedGpu: GpuTier = 'hardware';

export function detectBrowser(): BrowserEngine {
  if (cachedBrowser) return cachedBrowser;
  if (typeof navigator === 'undefined') {
    cachedBrowser = 'other';
    return cachedBrowser;
  }

  const uaData = (
    navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }
  ).userAgentData;
  if (uaData?.brands && uaData.brands.length > 0) {
    const brands = uaData.brands.map((b) => b.brand.toLowerCase());
    if (brands.some((b) => b.includes('microsoft edge'))) {
      cachedBrowser = 'edge';
    } else if (brands.some((b) => b.includes('google chrome'))) {
      cachedBrowser = 'chrome';
    }
  }

  if (!cachedBrowser) {
    const ua = navigator.userAgent;
    if (/Edg\//i.test(ua)) {
      cachedBrowser = 'edge';
    } else if (/Firefox\//i.test(ua)) {
      cachedBrowser = 'firefox';
    } else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua) && !/Chromium\//i.test(ua)) {
      cachedBrowser = 'safari';
    } else if (/Chrome\//i.test(ua) && !/OPR\/|Opera|Vivaldi|SamsungBrowser/i.test(ua)) {
      cachedBrowser = 'chrome';
    } else {
      cachedBrowser = 'other';
    }
  }

  return cachedBrowser;
}

export function initBrowserPerfProfile(): BrowserPerfProfile {
  const browser = detectBrowser();
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.browser = browser;
    document.documentElement.dataset.gpu = cachedGpu;
  }
  return { browser, gpu: cachedGpu };
}

export function setDetectedGpuTier(tier: GpuTier): GpuTier {
  cachedGpu = tier;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.gpu = cachedGpu;
  }
  return cachedGpu;
}

export function reportWebGLContext(gl: WebGL2RenderingContext): GpuTier {
  try {
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? '');
      cachedGpu = SOFTWARE_GPU_RE.test(renderer) ? 'software' : 'hardware';
    }
  } catch {
    cachedGpu = 'hardware';
  }
  return setDetectedGpuTier(cachedGpu);
}

export function getBrowserPerfProfile(): BrowserPerfProfile {
  return {
    browser: detectBrowser(),
    gpu: cachedGpu,
  };
}
