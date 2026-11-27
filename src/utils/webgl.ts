let cachedWebGL2Availability: boolean | null = null;

/**
 * Probes WebGL2 availability once per session and immediately releases
 * the temporary probe context so Chromium does not retain an extra GL context.
 */
export function isWebGL2Available(): boolean {
  if (cachedWebGL2Availability !== null) {
    return cachedWebGL2Availability;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    cachedWebGL2Availability = false;
    return false;
  }
  let canvas: HTMLCanvasElement | null = null;
  let gl: WebGL2RenderingContext | null = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    cachedWebGL2Availability = Boolean(gl);
    return cachedWebGL2Availability;
  } catch {
    cachedWebGL2Availability = false;
    return false;
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore context disposal errors during feature detection
    }
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}
