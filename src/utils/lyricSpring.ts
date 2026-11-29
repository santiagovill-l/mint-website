/**
 * Analytical spring physics, emphasis curves, and timing helpers for Mint's
 * compositor-driven lyrics engine.
 *
 * Pure math module: no DOM, no Vue, fully unit-testable.
 */

export interface SpringParams {
  mass: number;
  stiffness: number;
  damping: number;
  soft?: boolean;
}

export interface LyricFxConfig {
  /** Scale/bump multiplier for sustained words (>= 1 s). Default 1. */
  emphasis: number;
  /** Glow intensity multiplier on emphasized words. Default 1. */
  glow: number;
  /** Vertical word-lift multiplier. Default 1. */
  lift: number;
  /** Spring speed multiplier (higher is snappier). Default 1. */
  speed: number;
  /** Inactive line scale (e.g. 0.8). */
  deselScale: number;
  /** Soft mask edge feather multiplier. Default 1. */
  fade: number;
  /** Line-transition cascade stagger multiplier. Default 1. */
  cascade: number;
}

export interface EmphasisSpec {
  durMs: number;
  amount: number;
  blur: number;
  glowR: number;
}

export interface ArcParams {
  depth: number;
  lift: number;
  yaw: number;
  radiusFactor: number;
  perspective: number;
}

export const DEFAULT_LYRIC_FX: LyricFxConfig = {
  emphasis: 1,
  glow: 1,
  lift: 1,
  speed: 1,
  deselScale: 0.8,
  fade: 1,
  cascade: 1,
};

export const DEFAULT_ARC_PARAMS: ArcParams = {
  depth: 60,
  lift: 40,
  yaw: 0.09,
  radiusFactor: 0.55,
  perspective: 1400,
};

export const POSY_PARAMS: SpringParams = { mass: 1, stiffness: 200, damping: 28 };
export const SCALE_PARAMS: SpringParams = { mass: 1, stiffness: 260, damping: 32 };
export const SCROLL_PARAMS: SpringParams = { mass: 1, stiffness: 240, damping: 28 };

export const EMPHASIS_MIN_S = 1.0;
export const MASK_FADE = 0.5;
export const PRESENT_TAU = 0.12;
export const EMPH_FRAMES = 32;
export const DRIFT_NUDGE_MS = 80;
export const ANIM_AHEAD_MS = 50;
export const INTERLUDE_BREATHE_S = 1.5;
export const INTERLUDE_COLLAPSED_PX = 10;

export function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function clampRange(min: number, value: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - 2 ** (-10 * t);
}

export function easeInOutBack(x: number): number {
  const c1 = 1.70158;
  const c2 = c1 * 1.525;
  return x < 0.5
    ? ((2 * x) ** 2 * ((c2 + 1) * 2 * x - c2)) / 2
    : ((2 * x - 2) ** 2 * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
}

/** Evaluates a 1D cubic-bezier easing curve via Newton-Raphson iteration. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  return (x: number): number => {
    let t = x;
    for (let i = 0; i < 5; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-4) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    return sampleY(clamp01(t));
  };
}

const BEZ_IN = cubicBezier(0.2, 0.4, 0.58, 1);
const BEZ_OUT = cubicBezier(0.3, 0, 0.58, 1);

/** Asymmetric rise-and-settle curve used for per-character emphasis & glow. */
export function empEasing(t: number): number {
  return t < 0.5 ? BEZ_IN(t / 0.5) : 1 - BEZ_OUT((t - 0.5) / 0.5);
}

/**
 * Computes emphasis scale, glow blur, and glow radius for sustained words
 * (`durMs >= 1000`). Final words in a line receive extra weight.
 */
export function emphasisSpec(
  durMs: number,
  isFinalWord: boolean,
  fx: Pick<LyricFxConfig, 'emphasis' | 'glow'> = DEFAULT_LYRIC_FX,
): EmphasisSpec | null {
  if (durMs < EMPHASIS_MIN_S * 1000) return null;
  let a = durMs;
  let s = a / 2000;
  s = s > 1 ? Math.sqrt(s) : s ** 3;
  let c = a / 3000;
  c = c > 1 ? Math.sqrt(c) : c ** 3;
  s *= 0.6;
  c *= 0.5;
  if (isFinalWord) {
    s *= 1.6;
    c *= 1.5;
    a *= 1.2;
  }
  s = Math.min(1.2, s) * fx.emphasis;
  c = Math.min(0.8, c) * fx.glow;
  return {
    durMs: a,
    amount: s,
    blur: c,
    glowR: Math.min(0.3, c * 0.3),
  };
}

/** Scales spring stiffness & damping consistently while keeping damping ratio constant. */
export function scaleSpring(params: SpringParams, speed: number): SpringParams {
  const r = speed > 0 ? speed : 1;
  return {
    mass: params.mass,
    stiffness: params.stiffness * r * r,
    damping: params.damping * r,
    soft: params.soft,
  };
}

/**
 * Closed-form analytical solution for a 1D damped harmonic oscillator.
 * Produces frame-rate-independent motion with zero Euler drift.
 */
export function solveSpring(
  from: number,
  v0: number,
  to: number,
  params: SpringParams,
): (t: number) => number {
  const { mass: m, damping: d, stiffness: k, soft } = params;
  const delta = to - from;
  if (soft || d / (2 * Math.sqrt(k * m)) >= 1) {
    const w = -Math.sqrt(k / m);
    const b = -w * delta - v0;
    return (t: number) => (t < 0 ? from : to - (delta + t * b) * Math.exp(t * w));
  }
  const disc = Math.sqrt(4 * m * k - d * d);
  const b = (d * delta - 2 * m * v0) / disc;
  const wd = (0.5 * disc) / m;
  const decay = (-0.5 * d) / m;
  return (t: number) =>
    t < 0 ? from : to - (Math.cos(t * wd) * delta + Math.sin(t * wd) * b) * Math.exp(t * decay);
}

const DEFAULT_SPRING: SpringParams = { mass: 1, damping: 10, stiffness: 100, soft: false };

export class LyricSpring {
  private pos: number;
  private target: number;
  private t = 0;
  private queued: { position: number; time: number } | null = null;
  private params: SpringParams;
  private solver: (t: number) => number;
  private rest = true;

  constructor(initial = 0, params: SpringParams = DEFAULT_SPRING) {
    this.pos = initial;
    this.target = initial;
    this.params = { ...params };
    this.solver = () => initial;
  }

  velocity(): number {
    const eps = 1 / 240;
    return (this.solver(this.t + eps) - this.solver(this.t - eps)) / (2 * eps);
  }

  private reseed(): void {
    const v = this.velocity();
    this.t = 0;
    this.solver = solveSpring(this.pos, v, this.target, this.params);
    this.rest = false;
  }

  setParams(params: Partial<SpringParams>): void {
    this.params = { ...this.params, ...params };
    this.reseed();
  }

  jumpTo(value: number): void {
    this.queued = null;
    this.target = value;
    this.pos = value;
    this.t = 0;
    this.solver = () => value;
    this.rest = true;
  }

  setTarget(value: number, delaySeconds = 0): void {
    if (delaySeconds > 0) {
      this.queued = { position: value, time: delaySeconds };
      return;
    }
    this.queued = null;
    if (value !== this.target) {
      this.target = value;
      this.reseed();
    }
  }

  update(dtSeconds: number): void {
    if (this.queued) {
      this.queued.time -= dtSeconds;
      if (this.queued.time <= 0) {
        const nextPos = this.queued.position;
        this.queued = null;
        this.setTarget(nextPos);
      }
    }
    if (!this.rest) {
      if (this.arrived()) {
        this.pos = this.target;
        this.rest = true;
        return;
      }
      this.t += dtSeconds;
      this.pos = this.solver(this.t);
    }
  }

  arrived(): boolean {
    if (this.queued) return false;
    if (this.rest) return true;
    return Math.abs(this.target - this.pos) < 0.01 && Math.abs(this.velocity()) < 0.01;
  }

  get resting(): boolean {
    return this.rest && !this.queued;
  }

  get position(): number {
    return this.pos;
  }

  get currentTarget(): number {
    return this.target;
  }
}

/**
 * Computes the feathered alpha mask geometry for an element of size (w, h).
 * Returns CSS `maskSize` percentage and gradient stop percentages [startPct, endPct].
 */
export function computeMaskGeometry(
  width: number,
  height: number,
  fade = 1,
): { maskSizeX: number; startPct: number; endPct: number } {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const v = (safeH * MASK_FADE * fade) / safeW;
  const y = 2 + v;
  const x = v / y;
  const startPct = ((1 - x) / 2) * 100;
  const endPct = startPct + x * 100;
  return { maskSizeX: y * 100, startPct, endPct };
}
