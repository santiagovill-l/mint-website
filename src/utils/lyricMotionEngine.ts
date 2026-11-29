/**
 * Mint Website Lyric Motion Engine.
 *
 * Compositor-driven DOM + Web Animations API engine supporting all 7 Mint
 * lyric animation styles: fluid, stage, arc3d, line, classic, desktop, reduced.
 */

import {
  ANIM_AHEAD_MS,
  DEFAULT_ARC_PARAMS,
  DEFAULT_LYRIC_FX,
  DRIFT_NUDGE_MS,
  EMPH_FRAMES,
  EMPHASIS_MIN_S,
  INTERLUDE_BREATHE_S,
  INTERLUDE_COLLAPSED_PX,
  LyricSpring,
  POSY_PARAMS,
  PRESENT_TAU,
  SCALE_PARAMS,
  SCROLL_PARAMS,
  clamp01,
  clampRange,
  computeMaskGeometry,
  easeInOutBack,
  easeOutExpo,
  empEasing,
  emphasisSpec,
  scaleSpring,
  type ArcParams,
  type LyricFxConfig,
} from './lyricSpring';

export type LyricsAnimationStyle =
  | 'fluid'
  | 'stage'
  | 'arc3d'
  | 'line'
  | 'classic'
  | 'desktop'
  | 'reduced';

export interface WebsiteLyricToken {
  text: string;
  startMs: number;
  endMs: number;
}

export interface WebsiteLyricWord {
  tokens: WebsiteLyricToken[];
  separator: string;
}

export interface WebsiteLyricLine {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
  words: WebsiteLyricWord[];
}

export interface WebsiteLyricBreak {
  afterIndex: number;
  startMs: number;
  endMs: number;
}

interface AnimEntry {
  anim: Animation;
  startMs: number;
  endMs: number;
  phase: 'pre' | 'run' | 'post' | null;
}

interface MaskTarget {
  el: HTMLElement;
  startMs: number;
  endMs: number;
}

interface WordSpec {
  el: HTMLElement;
  charEls: HTMLElement[];
  startMs: number;
  endMs: number;
  isBackground: boolean;
  isFinal: boolean;
}

interface RowData {
  kind: 'lyric' | 'interlude' | 'credit';
  startMs: number;
  endMs: number;
  line?: WebsiteLyricLine;
  creditText?: string;
  isDuet?: boolean;
}

const BAKE_AHEAD = 10;
const BAKE_BEHIND = 4;
const RELEASE_AHEAD = 14;
const RELEASE_BEHIND = 8;
const BAKE_BUDGET_MS = 3;
const USER_SCROLL_RESUME_S = 2.6;
const SEEK_THRESHOLD_MS = 600;

class WebsiteLyricLineNode {
  readonly data: RowData;
  readonly element: HTMLDivElement;
  readonly bodyEl: HTMLDivElement;
  readonly mainEl: HTMLDivElement;
  readonly posY: LyricSpring;
  readonly scale: LyricSpring;

  height = 0;
  mounted = false;
  placed = false;
  activeNow = false;
  live = false;
  state: 'upcoming' | 'active' | 'passed' = 'upcoming';
  animEndMs: number;

  private readonly words: WordSpec[] = [];
  private readonly maskTargets: MaskTarget[] = [];
  private fxAnims: AnimEntry[] = [];
  private maskAnims: AnimEntry[] = [];
  private maskGeo: ({ w: number; h: number } | null)[] = [];
  private geoValid = false;
  private baked = false;
  private coldSung = false;

  private dotsEl: HTMLDivElement | null = null;
  private dotEls: HTMLSpanElement[] = [];
  private lastDotsState = '';
  interludeReveal = 0;
  lastLayoutReveal = 0;

  opacity = 1;
  targetOpacity = 1;
  blur = 0;
  targetBlur = 0;
  private lastTransform = '';
  private lastOpacity = '';
  private lastFilter = '';
  private lastTMs = 0;
  private lastPlaying = false;
  private styleDirty = true;
  private style: LyricsAnimationStyle;
  private timingMode: 'character' | 'syllable' | 'line';
  private fx: LyricFxConfig;
  private reducedMotion: boolean;

  constructor(
    data: RowData,
    style: LyricsAnimationStyle,
    timingMode: 'character' | 'syllable' | 'line',
    fx: LyricFxConfig,
    reducedMotion: boolean,
  ) {
    this.data = data;
    this.style = style;
    this.timingMode = timingMode;
    this.fx = fx;
    this.reducedMotion = reducedMotion;
    this.animEndMs = data.endMs;

    const inactiveScale = style === 'desktop' ? 1 : fx.deselScale;
    this.posY = new LyricSpring(0, scaleSpring(POSY_PARAMS, fx.speed));
    this.scale = new LyricSpring(inactiveScale, scaleSpring(SCALE_PARAMS, fx.speed));

    const el = document.createElement('div');
    el.className = 'ml-line';
    if (data.kind === 'lyric') {
      el.dataset.mlStart = String(Math.round(data.startMs));
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
    }
    if (data.isDuet) el.classList.add('ml-line--duet');
    if (data.kind === 'credit') el.classList.add('ml-line--credit');
    if (style === 'line' || timingMode === 'line') el.classList.add('ml-line--timed');
    if (style === 'classic') el.classList.add('ml-line--classic');

    const body = document.createElement('div');
    body.className = 'ml-body';
    const main = document.createElement('div');
    main.className = 'ml-main';
    body.appendChild(main);
    el.appendChild(body);

    this.element = el;
    this.bodyEl = body;
    this.mainEl = main;

    if (data.kind === 'interlude') {
      this.buildDots();
    } else if (data.kind === 'credit') {
      main.textContent = data.creditText ?? '';
    } else if (data.line) {
      this.buildWords(data.line);
    }

    this.animEndMs = this.computeAnimEndMs();
  }

  get bakeable(): boolean {
    if (this.data.kind !== 'lyric') return false;
    if (this.style === 'line' || this.timingMode === 'line') return false;
    return this.words.length > 0;
  }

  get isBaked(): boolean {
    return this.baked;
  }

  get isAnimActive(): boolean {
    return this.state === 'active';
  }

  get layoutHeight(): number {
    if (this.data.kind !== 'interlude') return this.height;
    const h = this.height || INTERLUDE_COLLAPSED_PX;
    return INTERLUDE_COLLAPSED_PX + this.interludeReveal * Math.max(0, h - INTERLUDE_COLLAPSED_PX);
  }

  private buildDots(): void {
    this.element.classList.add('ml-interlude');
    const dots = document.createElement('div');
    dots.className = 'ml-dots';
    for (let i = 0; i < 3; i++) {
      const d = document.createElement('span');
      d.className = 'ml-dot';
      dots.appendChild(d);
      this.dotEls.push(d);
    }
    this.mainEl.appendChild(dots);
    this.dotsEl = dots;
  }

  private buildWords(line: WebsiteLyricLine): void {
    const effectiveRm = this.reducedMotion || this.style === 'reduced';
    const isClassic = this.style === 'classic';
    const isLineOnly = this.style === 'line' || this.timingMode === 'line';

    if (!line.words.length || isLineOnly) {
      this.mainEl.textContent = line.text;
      return;
    }

    const lastIdx = line.words.length - 1;
    for (let wi = 0; wi < line.words.length; wi++) {
      const w = line.words[wi]!;
      const first = w.tokens[0];
      const last = w.tokens[w.tokens.length - 1];
      if (!first || !last) continue;

      const startMs = first.startMs;
      const endMs = Math.max(startMs + 40, last.endMs);
      const durMs = endMs - startMs;
      const text = w.tokens.map((t) => t.text).join('');
      const isEmph = !effectiveRm && durMs >= EMPHASIS_MIN_S * 1000;

      const wordSpan = document.createElement('span');
      wordSpan.className = 'ml-word';
      const charEls: HTMLElement[] = [];

      if (isClassic) {
        for (const ch of Array.from(text)) {
          const c = document.createElement('span');
          c.className = ch === ' ' ? 'ml-char ml-char--classic ml-space' : 'ml-char ml-char--classic';
          c.textContent = ch;
          wordSpan.appendChild(c);
          charEls.push(c);
        }
      } else if (isEmph) {
        wordSpan.classList.add('ml-word--emphasize');
        for (const ch of Array.from(text)) {
          const c = document.createElement('span');
          c.className = ch === ' ' ? 'ml-char ml-space' : 'ml-char';
          c.textContent = ch;
          wordSpan.appendChild(c);
          charEls.push(c);
        }
        this.maskTargets.push({ el: wordSpan, startMs, endMs });
      } else if (this.timingMode === 'syllable' && w.tokens.length > 1) {
        wordSpan.className = 'ml-word-group';
        for (const tk of w.tokens) {
          const sp = document.createElement('span');
          sp.className = 'ml-syllable';
          sp.textContent = tk.text;
          wordSpan.appendChild(sp);
          this.maskTargets.push({ el: sp, startMs: tk.startMs, endMs: Math.max(tk.startMs + 1, tk.endMs) });
        }
      } else {
        wordSpan.textContent = text;
        this.maskTargets.push({ el: wordSpan, startMs, endMs });
      }

      this.mainEl.appendChild(wordSpan);
      if (w.separator) this.mainEl.appendChild(document.createTextNode(w.separator));

      this.words.push({
        el: wordSpan,
        charEls,
        startMs,
        endMs,
        isBackground: false,
        isFinal: wi === lastIdx,
      });
    }
  }

  private computeAnimEndMs(): number {
    if (!this.bakeable || this.reducedMotion || this.style === 'reduced') return this.data.endMs;
    let maxRel = Math.max(0, this.data.endMs - this.data.startMs);
    for (const w of this.words) {
      const delayMs = Math.max(0, w.startMs - this.data.startMs);
      maxRel = Math.max(maxRel, delayMs + Math.max(1000, w.endMs - w.startMs));
      const spec = emphasisSpec(w.endMs - w.startMs, w.isFinal, this.fx);
      if (spec && w.charEls.length) {
        const lastDelay = delayMs + (spec.durMs / 2.5 / w.charEls.length) * (w.charEls.length - 1);
        maxRel = Math.max(maxRel, lastDelay + spec.durMs, Math.max(0, lastDelay - 400) + spec.durMs * 1.4);
      }
    }
    return this.data.startMs + maxRel;
  }

  measureHeight(): void {
    this.height = this.element.offsetHeight;
  }

  measureGeometry(): void {
    this.height = this.element.offsetHeight;
    if (!this.bakeable) return;
    if (this.height <= 0) {
      this.geoValid = false;
      return;
    }
    const fontPx = parseFloat(getComputedStyle(this.element).fontSize) || 24;
    let anyValid = false;
    this.maskGeo = this.maskTargets.map(({ el }) => {
      const pad = el.classList.contains('ml-word--emphasize')
        ? parseFloat(getComputedStyle(el).paddingLeft) || 0
        : 0;
      const w = el.offsetWidth - pad * 2;
      const h = el.offsetHeight - pad * 2 || fontPx;
      if (w > 0) {
        anyValid = true;
        return { w, h };
      }
      return null;
    });
    this.geoValid = anyValid;
  }

  measureGeometryIfNeeded(): void {
    if (!this.geoValid) this.measureGeometry();
  }

  invalidateGeometry(): void {
    this.height = this.element.offsetHeight;
    this.geoValid = false;
  }

  bake(): number {
    this.setColdSung(false);
    if (!this.bakeable || this.baked) return 0;
    this.measureGeometryIfNeeded();
    if (this.style === 'classic') {
      this.buildClassicAnims();
    } else {
      this.buildMasks();
      if (!this.reducedMotion && this.style !== 'reduced') {
        this.buildFx();
      }
    }
    this.baked = true;
    this.reapply();
    return this.fxAnims.length + this.maskAnims.length;
  }

  release(): void {
    if (!this.baked) return;
    this.cancelAnims();
    this.baked = false;
    for (const { el } of this.maskTargets) {
      el.style.webkitMaskImage = '';
      el.style.maskImage = '';
      el.style.webkitMaskOrigin = '';
      el.style.maskOrigin = '';
      el.style.webkitMaskSize = '';
      el.style.maskSize = '';
    }
    this.setColdSung(this.state === 'passed');
  }

  private buildMasks(): void {
    const lineStart = this.data.startMs;
    let lineEnd = this.data.endMs;
    for (const mt of this.maskTargets) lineEnd = Math.max(lineEnd, mt.endMs);
    const lineDurMs = Math.max(1, lineEnd - lineStart);

    for (const e of this.maskAnims) e.anim.cancel();
    this.maskAnims = [];

    for (let i = 0; i < this.maskTargets.length; i++) {
      const target = this.maskTargets[i]!;
      const geo = this.maskGeo[i];
      if (!geo) continue;

      const { maskSizeX, startPct, endPct } = computeMaskGeometry(geo.w, geo.h, this.fx.fade);
      const grad = `linear-gradient(to right, rgba(0,0,0,var(--ml-bright,1)) ${startPct.toFixed(2)}%, rgba(0,0,0,var(--ml-dark,0.42)) ${endPct.toFixed(2)}%)`;

      target.el.style.webkitMaskImage = grad;
      target.el.style.maskImage = grad;
      target.el.style.webkitMaskOrigin = 'content-box';
      target.el.style.maskOrigin = 'content-box';
      target.el.style.webkitMaskSize = `${maskSizeX.toFixed(1)}% 300%`;
      target.el.style.maskSize = `${maskSizeX.toFixed(1)}% 300%`;

      const o0 = clamp01((target.startMs - lineStart) / lineDurMs);
      const o1 = Math.min(1, Math.max(clamp01((target.endMs - lineStart) / lineDurMs), o0 + 1e-4));

      const kfs: Keyframe[] = [{ offset: 0, maskPosition: '100% 50%', webkitMaskPosition: '100% 50%' } as Keyframe];
      if (o0 > 1e-4) kfs.push({ offset: o0, maskPosition: '100% 50%', webkitMaskPosition: '100% 50%' } as Keyframe);
      kfs.push({ offset: o1, maskPosition: '0% 50%', webkitMaskPosition: '0% 50%' } as Keyframe);
      if (o1 < 0.9999) kfs.push({ offset: 1, maskPosition: '0% 50%', webkitMaskPosition: '0% 50%' } as Keyframe);

      const anim = target.el.animate(kfs, { duration: lineDurMs, fill: 'both' });
      anim.pause();
      this.maskAnims.push({ anim, startMs: o0 * lineDurMs, endMs: o1 * lineDurMs, phase: null });
    }
  }

  private buildFx(): void {
    const lineStart = this.data.startMs;
    const isDesktop = this.style === 'desktop';
    for (const w of this.words) {
      const delayMs = Math.max(0, w.startMs - lineStart);
      const wordDurMs = Math.max(1, w.endMs - w.startMs);

      if (!isDesktop && this.fx.lift > 0) {
        const liftDur = Math.max(1000, wordDurMs);
        const liftAnim = w.el.animate(
          [{ transform: 'translateY(0)' }, { transform: `translateY(${(-0.05 * this.fx.lift).toFixed(4)}em)` }],
          { duration: liftDur, delay: delayMs, composite: 'add', fill: 'both', easing: 'ease-out' },
        );
        liftAnim.pause();
        this.fxAnims.push({ anim: liftAnim, startMs: delayMs, endMs: delayMs + liftDur, phase: null });
      }

      const chars = w.charEls.filter((c) => !c.classList.contains('ml-space'));
      if (!chars.length || isDesktop) continue;
      const spec = emphasisSpec(wordDurMs, w.isFinal, this.fx);
      if (!spec) continue;

      const n = chars.length;
      for (let i = 0; i < n; i++) {
        const cEl = chars[i]!;
        const cDelay = delayMs + (spec.durMs / 2.5 / n) * i;
        const glowKfs: Keyframe[] = [
          { offset: 0, transform: 'scale(1) translate(0em, 0em)', textShadow: `0 0 ${spec.glowR}em transparent` },
        ];
        for (let f = 0; f < EMPH_FRAMES; f++) {
          const r = (f + 1) / EMPH_FRAMES;
          const s = empEasing(r);
          const sc = 1 + s * 0.1 * spec.amount;
          const tx = -s * 0.03 * spec.amount * (n / 2 - i);
          const ty = -s * 0.025 * spec.amount;
          const glowPct = Math.round(clamp01(s * spec.blur) * 100);
          glowKfs.push({
            offset: r,
            transform: `scale(${sc.toFixed(4)}) translate(${tx.toFixed(4)}em, ${ty.toFixed(4)}em)`,
            textShadow: `0 0 ${spec.glowR}em color-mix(in srgb, currentColor ${glowPct}%, transparent)`,
          });
        }
        const ga = cEl.animate(glowKfs, { duration: spec.durMs, delay: cDelay, composite: 'replace', fill: 'both' });
        ga.pause();
        this.fxAnims.push({ anim: ga, startMs: cDelay, endMs: cDelay + spec.durMs, phase: null });

        const sineDelay = Math.max(0, cDelay - 400);
        const sineDur = spec.durMs * 1.4;
        const sineKfs: Keyframe[] = [{ offset: 0, transform: 'translateY(0em)' }];
        for (let f = 0; f < EMPH_FRAMES; f++) {
          const a = (f + 1) / EMPH_FRAMES;
          sineKfs.push({ offset: a, transform: `translateY(${(-Math.sin(a * Math.PI) * 0.05 * this.fx.lift).toFixed(4)}em)` });
        }
        const sa = cEl.animate(sineKfs, { duration: sineDur, delay: sineDelay, composite: 'add', fill: 'both' });
        sa.pause();
        this.fxAnims.push({ anim: sa, startMs: sineDelay, endMs: sineDelay + sineDur, phase: null });
      }
    }
  }

  private buildClassicAnims(): void {
    const lineStart = this.data.startMs;
    for (const w of this.words) {
      const delayMs = Math.max(0, w.startMs - lineStart);
      const wordDurMs = Math.max(80, w.endMs - w.startMs);
      const chars = w.charEls;
      if (!chars.length) continue;

      if (!this.reducedMotion) {
        const waveScale = clampRange(1, (wordDurMs / 1000) * 2, 1.08);
        const wave = w.el.animate(
          [{ transform: 'scale(1)' }, { transform: `scale(${waveScale.toFixed(3)})`, offset: 0.5 }, { transform: 'scale(1)' }],
          { duration: wordDurMs, delay: delayMs, easing: 'ease-out', fill: 'both' },
        );
        wave.pause();
        this.fxAnims.push({ anim: wave, startMs: delayMs, endMs: delayMs + wordDurMs, phase: null });
      }

      const charDur = Math.max(30, wordDurMs / chars.length);
      const intensityPct = Math.round(clampRange(20, (wordDurMs / 1000) * 100, 95));
      for (let i = 0; i < chars.length; i++) {
        const cEl = chars[i]!;
        const cDelay = delayMs + charDur * i;
        const sweep = cEl.animate(
          [{ backgroundSize: '0% 100%' }, { backgroundSize: '110% 100%' }],
          { duration: charDur, delay: cDelay, easing: 'linear', fill: 'both' },
        );
        sweep.pause();
        this.maskAnims.push({ anim: sweep, startMs: cDelay, endMs: cDelay + charDur, phase: null });

        if (!this.reducedMotion) {
          const flow = cEl.animate(
            [
              { transform: 'translate3d(0, 5%, 0)', textShadow: '0 0 6px transparent' },
              { transform: 'translate3d(0, 0, 0)', textShadow: `0 0 6px color-mix(in srgb, currentColor ${intensityPct}%, transparent)`, offset: 0.3 },
              { transform: 'translate3d(0, 0, 0)', textShadow: '0 0 6px transparent' },
            ],
            { duration: 600, delay: cDelay, easing: 'ease-out', fill: 'both' },
          );
          flow.pause();
          this.fxAnims.push({ anim: flow, startMs: cDelay, endMs: cDelay + 600, phase: null });
        }
      }
    }
  }

  private *allAnims(): Generator<AnimEntry> {
    yield* this.fxAnims;
    yield* this.maskAnims;
  }

  private tickAnim(entry: AnimEntry, relMs: number, playing: boolean, forceSync: boolean): void {
    if (relMs < entry.startMs - ANIM_AHEAD_MS) {
      if (forceSync || entry.phase !== 'pre') {
        entry.anim.currentTime = 0;
        entry.anim.pause();
        entry.phase = 'pre';
      }
      return;
    }
    if (relMs >= entry.endMs) {
      if (forceSync || entry.phase !== 'post') {
        entry.anim.currentTime = entry.endMs;
        entry.anim.pause();
        entry.phase = 'post';
      }
      return;
    }
    if (forceSync || entry.phase !== 'run') {
      entry.anim.currentTime = relMs;
      if (playing) entry.anim.play();
      else entry.anim.pause();
      entry.phase = 'run';
    }
  }

  private tickAnims(relMs: number, playing: boolean, forceSync: boolean): void {
    for (const e of this.fxAnims) this.tickAnim(e, relMs, playing, forceSync);
    for (const e of this.maskAnims) this.tickAnim(e, relMs, playing, forceSync);
  }

  private nudgeDrift(positionMs: number): void {
    const relMs = Math.max(0, positionMs - this.data.startMs);
    for (const entry of this.allAnims()) {
      if (entry.phase !== 'run' || entry.anim.playState !== 'running') continue;
      const cur = typeof entry.anim.currentTime === 'number' ? entry.anim.currentTime : 0;
      if (Math.abs(cur - relMs) > DRIFT_NUDGE_MS) {
        this.tickAnims(relMs, this.lastPlaying, true);
      }
      return;
    }
  }

  private setAnimsPlaying(playing: boolean): void {
    for (const entry of this.allAnims()) {
      if (entry.phase !== 'run') continue;
      if (playing && entry.anim.playState !== 'running') entry.anim.play();
      else if (!playing && entry.anim.playState === 'running') entry.anim.pause();
    }
  }

  reapply(): void {
    if (!this.baked) return;
    if (this.state === 'active') {
      this.tickAnims(Math.max(0, this.lastTMs - this.data.startMs), this.lastPlaying, true);
    } else {
      const target = this.state === 'passed' ? this.animEndMs - this.data.startMs + 999 : 0;
      this.tickAnims(target, false, true);
    }
  }

  setColdSung(sung: boolean): void {
    const next = this.bakeable ? sung : false;
    if (next !== this.coldSung) {
      this.coldSung = next;
      this.element.classList.toggle('ml-cold-sung', next);
    }
  }

  applyTime(positionMs: number, playing: boolean, isSeek: boolean, playStateChanged: boolean): void {
    this.lastTMs = positionMs;
    this.lastPlaying = playing;
    const startMs = this.data.startMs;

    if (this.data.kind === 'interlude' && isSeek) {
      const inRange = positionMs >= startMs && positionMs < this.data.endMs;
      this.interludeReveal = inRange ? 1 : 0;
      this.lastLayoutReveal = this.interludeReveal;
    }

    const nextState: 'upcoming' | 'active' | 'passed' =
      positionMs < startMs ? 'upcoming' : positionMs > this.animEndMs ? 'passed' : 'active';
    const stateChanged = nextState !== this.state;
    this.state = nextState;

    if ((stateChanged || isSeek) && !this.baked) {
      this.setColdSung(nextState === 'passed');
    }

    if (nextState === 'active') {
      const relMs = Math.max(0, positionMs - startMs);
      if (stateChanged || isSeek) {
        this.tickAnims(relMs, playing, true);
      } else if (playStateChanged) {
        if (playing) this.tickAnims(relMs, true, true);
        else this.setAnimsPlaying(false);
      } else if (playing) {
        this.tickAnims(relMs, true, false);
        this.nudgeDrift(positionMs);
      }
    } else if (stateChanged || isSeek) {
      const target = nextState === 'passed' ? this.animEndMs - startMs + 999 : 0;
      this.tickAnims(target, false, true);
    }
  }

  private updateDots(): void {
    if (!this.dotsEl) return;
    const startS = this.data.startMs / 1000;
    const durS = Math.max(0.001, (this.data.endMs - this.data.startMs) / 1000);
    const p = this.lastTMs / 1000 - startS;

    if (p <= 0 || p >= durS) {
      this.interludeReveal = 0;
      if (this.lastDotsState !== 'off') {
        this.dotsEl.style.transform = 'scale(0)';
        this.dotsEl.style.opacity = '0';
        this.lastDotsState = 'off';
      }
      return;
    }
    if (this.reducedMotion || this.style === 'reduced') {
      this.interludeReveal = 1;
      if (this.lastDotsState !== 'rm') {
        this.dotsEl.style.transform = 'scale(0.75)';
        this.dotsEl.style.opacity = '1';
        for (const d of this.dotEls) d.style.opacity = '0.85';
        this.lastDotsState = 'rm';
      }
      return;
    }

    this.lastDotsState = 'on';
    let reveal = 1;
    if (p < 0.8) reveal = easeOutExpo(clamp01(p / 0.8));
    if (durS - p < 0.6) reveal = Math.min(reveal, clamp01((durS - p) / 0.6));
    this.interludeReveal = reveal;

    const period = durS / Math.ceil(durS / INTERLUDE_BREATHE_S);
    let sc = Math.sin(1.5 * Math.PI - (p / period) * 2) / 20 + 1;
    let op = p < 0.5 ? 0 : p < 1 ? (p - 0.5) / 0.5 : 1;
    if (p < 2) sc *= easeOutExpo(p / 2);
    const rem = durS - p;
    if (rem < 0.75) sc *= 1 - easeInOutBack(((0.75 - rem) / 0.75) / 2);
    if (rem < 0.375) op *= clamp01(rem / 0.375);

    this.dotsEl.style.transform = `scale(${(Math.max(0, sc) * 0.72).toFixed(3)})`;
    this.dotsEl.style.opacity = op.toFixed(3);
    const u = Math.max(0.001, durS - 0.75);
    this.dotEls[0]!.style.opacity = clampRange(0.25, ((p * 3) / u) * 0.75, 1).toFixed(3);
    this.dotEls[1]!.style.opacity = clampRange(0.25, (((p - u / 3) * 3) / u) * 0.75, 1).toFixed(3);
    this.dotEls[2]!.style.opacity = clampRange(0.25, (((p - (u / 3) * 2) * 3) / u) * 0.75, 1).toFixed(3);
  }

  setPresentationTargets(opacity: number, blur: number): void {
    this.targetOpacity = opacity;
    this.targetBlur = blur;
  }

  setPresentation(opacity: number, blur: number): void {
    this.opacity = this.targetOpacity = opacity;
    this.blur = this.targetBlur = blur;
    this.styleDirty = true;
  }

  get isStyleDirty(): boolean {
    return this.styleDirty;
  }

  setLive(live: boolean): void {
    if (live !== this.live) {
      this.live = live;
      this.element.classList.toggle('ml-live', live);
      this.element.style.visibility = live ? '' : 'hidden';
      this.lastTransform = '';
      this.styleDirty = true;
    }
  }

  settleAt(y: number, scale: number, opacity: number, blur: number): void {
    this.posY.jumpTo(y);
    this.scale.jumpTo(scale);
    this.setPresentation(opacity, blur);
  }

  consumeRevealDirty(): boolean {
    if (this.data.kind !== 'interlude') return false;
    if (Math.abs(this.interludeReveal - this.lastLayoutReveal) <= 0.01) return false;
    this.lastLayoutReveal = this.interludeReveal;
    return true;
  }

  update(dt: number, arc: (ArcParams & { anchorY: number; radius: number }) | null): void {
    this.posY.update(dt);
    this.scale.update(dt);

    const dotsIdle = !this.dotsEl || (this.lastDotsState === 'off' && (this.lastTMs <= this.data.startMs || this.lastTMs >= this.data.endMs));
    if (!this.styleDirty && this.posY.resting && this.scale.resting && this.opacity === this.targetOpacity && this.blur === this.targetBlur && dotsIdle) {
      return;
    }
    this.styleDirty = false;

    const alpha = 1 - Math.exp(-dt / PRESENT_TAU);
    this.opacity += (this.targetOpacity - this.opacity) * alpha;
    this.blur += (this.targetBlur - this.blur) * alpha;
    if (Math.abs(this.targetOpacity - this.opacity) < 0.002) this.opacity = this.targetOpacity;
    if (Math.abs(this.targetBlur - this.blur) < 0.01) this.blur = this.targetBlur;

    let transform: string;
    if (arc) {
      const cy = this.posY.position + this.layoutHeight / 2;
      const r = clampRange(-1, (cy - arc.anchorY) / arc.radius, 1);
      const a = 1 - r * r;
      const dir = this.data.isDuet ? -1 : 1;
      const tx = dir * arc.depth * (1 - a);
      const tz = arc.lift * a;
      const ryDeg = (dir * arc.yaw * r * a * 180) / Math.PI;
      transform = `perspective(${arc.perspective}px) translate3d(${tx.toFixed(2)}px, ${this.posY.position.toFixed(2)}px, ${tz.toFixed(2)}px) rotateY(${ryDeg.toFixed(2)}deg) scale(${this.scale.position.toFixed(4)})`;
    } else {
      transform = `translate3d(0, ${this.posY.position.toFixed(2)}px, 0) scale(${this.scale.position.toFixed(4)})`;
    }

    if (transform !== this.lastTransform) {
      this.element.style.transform = transform;
      this.lastTransform = transform;
    }
    const opStr = this.opacity.toFixed(3);
    if (opStr !== this.lastOpacity) {
      this.element.style.opacity = opStr;
      this.lastOpacity = opStr;
    }
    const b = Math.round(this.blur * 2) / 2;
    const filterStr = b >= 0.5 ? `blur(${b.toFixed(1)}px)` : '';
    if (filterStr !== this.lastFilter) {
      this.bodyEl.style.filter = filterStr;
      this.lastFilter = filterStr;
    }

    if (this.dotsEl) this.updateDots();
  }

  cancelAnims(): void {
    for (const e of this.fxAnims) e.anim.cancel();
    for (const e of this.maskAnims) e.anim.cancel();
    this.fxAnims = [];
    this.maskAnims = [];
  }

  dispose(): void {
    this.cancelAnims();
    this.element.remove();
  }
}

export interface WebsiteLyricEngineOptions {
  style: LyricsAnimationStyle;
  timingMode: 'character' | 'syllable' | 'line';
  alignPosition?: number;
  hideCompleted?: boolean;
  reducedMotion?: boolean;
  onSeek?: (startMs: number) => void;
  onUserScrollChange?: (scrolling: boolean) => void;
}

export class WebsiteLyricEngine {
  readonly element: HTMLDivElement;
  private readonly scrollEl: HTMLDivElement;
  private lines: WebsiteLyricLineNode[] = [];
  private activeIndex = 0;
  private viewportH = 0;
  private alignPosition: number;
  private hideCompleted: boolean;
  private style: LyricsAnimationStyle;
  private timingMode: 'character' | 'syllable' | 'line';
  private reducedMotion: boolean;
  private fx: LyricFxConfig = { ...DEFAULT_LYRIC_FX };
  private onSeek?: (startMs: number) => void;
  private onUserScrollChange?: (scrolling: boolean) => void;

  private needsLayout = false;
  private jumpNextLayout = true;
  private forceSyncNext = true;
  private lastTimeMs = NaN;
  private prevPlaying = false;
  private hovering = false;

  private userScrolling = false;
  private userScrollOffset = 0;
  private userResumeIn = 0;
  private scrollAnchorIndex = 0;
  private scrollPos = new LyricSpring(0, SCROLL_PARAMS);
  private scrollMin = 0;
  private scrollMax = 0;
  private lastScrollTransform = '';

  private bakeQueue: WebsiteLyricLineNode[] = [];
  private mountQueue: WebsiteLyricLineNode[] = [];
  private unmountedCount = 0;
  private resizeObs: ResizeObserver | null = null;
  private lineByEl = new Map<Element, WebsiteLyricLineNode>();
  private dirtyLines = new Set<WebsiteLyricLineNode>();
  private measureTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options: WebsiteLyricEngineOptions) {
    this.style = options.style;
    this.timingMode = options.timingMode;
    this.alignPosition = options.alignPosition ?? 0.42;
    this.hideCompleted = options.hideCompleted ?? false;
    this.reducedMotion = options.reducedMotion ?? false;
    this.onSeek = options.onSeek;
    this.onUserScrollChange = options.onUserScrollChange;

    const root = document.createElement('div');
    root.className = 'ml-root';
    const scroll = document.createElement('div');
    scroll.className = 'ml-scroll';
    root.appendChild(scroll);
    this.element = root;
    this.scrollEl = scroll;

    root.addEventListener('click', this.handleClick);
    root.addEventListener('mouseenter', this.handleMouseEnter);
    root.addEventListener('mouseleave', this.handleMouseLeave);
    root.addEventListener('wheel', this.handleWheel, { passive: false });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver((entries) => {
        let changed = false;
        for (const entry of entries) {
          if (entry.target === this.element) {
            const h = entry.contentRect?.height ?? 0;
            if (h && Math.abs(h - this.viewportH) > 0.6) {
              this.viewportH = h;
              for (const l of this.lines) {
                if (l.mounted) l.measureHeight();
              }
              changed = true;
            } else if (h) {
              this.viewportH = h;
            }
            continue;
          }
          const line = this.lineByEl.get(entry.target);
          if (!line) continue;
          const h = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
          if (Math.abs(h - line.height) > 0.6) {
            this.dirtyLines.add(line);
            changed = true;
          }
        }
        if (changed || this.dirtyLines.size > 0) {
          this.needsLayout = true;
          this.jumpNextLayout = true;
          if (this.dirtyLines.size > 0) {
            if (this.measureTimer !== null) clearTimeout(this.measureTimer);
            this.measureTimer = setTimeout(() => {
              this.measureTimer = null;
              for (const l of this.dirtyLines) {
                if (l.isBaked) { l.release(); l.invalidateGeometry(); l.bake(); }
                else l.invalidateGeometry();
              }
              this.dirtyLines.clear();
              this.needsLayout = true;
              this.jumpNextLayout = true;
            }, 150);
          }
        }
      });
      this.resizeObs.observe(root);
    }
  }

  private handleClick = (ev: MouseEvent): void => {
    const target = (ev.target as HTMLElement | null)?.closest?.<HTMLElement>('.ml-line');
    const startAttr = target?.dataset.mlStart;
    if (startAttr != null && this.onSeek) {
      const ms = Number.parseFloat(startAttr);
      if (Number.isFinite(ms)) {
        this.resumeFollowing();
        this.onSeek(ms);
      }
    }
  };

  private handleMouseEnter = (): void => { this.hovering = true; this.needsLayout = true; };
  private handleMouseLeave = (): void => { this.hovering = false; this.needsLayout = true; };
  private handleWheel = (ev: WheelEvent): void => {
    if (!this.lines.length || ev.ctrlKey) return;
    ev.preventDefault();
    if (!this.userScrolling) {
      this.scrollAnchorIndex = this.activeIndex;
      this.userScrolling = true;
      this.onUserScrollChange?.(true);
    }
    const deltaY =
      ev.deltaMode === 1
        ? ev.deltaY * 28
        : ev.deltaMode === 2
          ? ev.deltaY * Math.max(1, this.viewportH)
          : ev.deltaY;
    this.userScrollOffset -= deltaY;
    this.userResumeIn = USER_SCROLL_RESUME_S;
  };

  setHideCompleted(hide: boolean): void {
    if (hide !== this.hideCompleted) {
      this.hideCompleted = hide;
      this.needsLayout = true;
    }
  }

  resumeFollowing(): void {
    if (this.userScrolling) {
      this.userScrolling = false;
      this.userScrollOffset = 0;
      this.needsLayout = true;
      this.onUserScrollChange?.(false);
    }
  }

  setTranscript(lines: WebsiteLyricLine[], breaks: WebsiteLyricBreak[], creditLabel: string): void {
    this.clearLines();
    const rows: RowData[] = [];
    const breakByAfter = new Map<number, WebsiteLyricBreak>();
    for (const b of breaks) breakByAfter.set(b.afterIndex, b);

    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i]!;
      const isStage = this.style === 'stage';
      const isDuet = isStage && (i % 4 === 3 || /^\s*\([^)]+\)\s*$/.test(ln.text));
      rows.push({ kind: 'lyric', startMs: ln.startMs, endMs: ln.endMs, line: ln, isDuet });
      const rest = breakByAfter.get(ln.index);
      if (rest) rows.push({ kind: 'interlude', startMs: rest.startMs, endMs: rest.endMs });
    }
    if (creditLabel) {
      const lastEnd = rows.length ? rows[rows.length - 1]!.endMs : 0;
      rows.push({ kind: 'credit', startMs: lastEnd + 60_000, endMs: lastEnd + 120_000, creditText: creditLabel });
    }

    this.lines = rows.map((r) => new WebsiteLyricLineNode(r, this.style, this.timingMode, this.fx, this.reducedMotion));
    this.unmountedCount = this.lines.length;
    if (this.lines.length) {
      this.mountChunk(this.lines);
    }
    this.viewportH = this.element.clientHeight || 0;
    this.needsLayout = true;
    this.jumpNextLayout = true;
    this.forceSyncNext = true;
    this.activeIndex = 0;
    this.lastTimeMs = NaN;
  }

  private clearLines(): void {
    if (this.measureTimer !== null) { clearTimeout(this.measureTimer); this.measureTimer = null; }
    for (const l of this.lines) { this.resizeObs?.unobserve(l.element); l.dispose(); }
    this.lines = [];
    this.lineByEl.clear();
    this.dirtyLines.clear();
    this.bakeQueue.length = 0;
    this.mountQueue.length = 0;
    this.unmountedCount = 0;
  }

  private mountChunk(chunk: WebsiteLyricLineNode[]): void {
    const frag = document.createDocumentFragment();
    const mounted: WebsiteLyricLineNode[] = [];
    for (const l of chunk) {
      if (!l.mounted) { frag.appendChild(l.element); l.mounted = true; this.unmountedCount--; mounted.push(l); }
    }
    if (!mounted.length) return;
    this.scrollEl.appendChild(frag);
    for (const l of mounted) {
      l.measureHeight();
      this.resizeObs?.observe(l.element);
      this.lineByEl.set(l.element, l);
    }
    this.needsLayout = true;
  }

  private bakeChunk(chunk: WebsiteLyricLineNode[]): void {
    const unmounted = chunk.filter((l) => !l.mounted);
    if (unmounted.length) this.mountChunk(unmounted);
    for (const l of chunk) l.measureGeometryIfNeeded();
    for (const l of chunk) l.bake();
  }

  private rewindow(): void {
    const total = this.lines.length;
    if (!total) return;
    const pin = clampRange(0, this.activeIndex, total - 1);
    for (let i = 0; i < total; i++) {
      if (i >= pin - RELEASE_BEHIND && i <= pin + RELEASE_AHEAD) continue;
      const l = this.lines[i]!;
      if (l.isBaked && !l.isAnimActive && !l.live) l.release();
    }
    const from = Math.max(0, pin - BAKE_BEHIND);
    const to = Math.min(total - 1, pin + BAKE_AHEAD);
    const toBake: WebsiteLyricLineNode[] = [];
    for (let i = pin; i <= to; i++) { const l = this.lines[i]!; if (l.bakeable && !l.isBaked) toBake.push(l); }
    for (let i = pin - 1; i >= from; i--) { const l = this.lines[i]!; if (l.bakeable && !l.isBaked) toBake.push(l); }
    const immediate = toBake.length && toBake[0] === this.lines[pin] ? toBake.splice(0, 1) : [];
    this.bakeQueue = toBake;

    if (this.unmountedCount > 0) {
      const q: WebsiteLyricLineNode[] = [];
      const add = (idx: number) => { const l = this.lines[idx]!; if (!l.mounted) q.push(l); };
      for (let i = pin; i <= to; i++) add(i);
      for (let i = pin - 1; i >= from; i--) add(i);
      let f = to + 1, b = from - 1;
      while (f < total || b >= 0) { if (f < total) add(f++); if (b >= 0) add(b--); }
      this.mountQueue = q;
    }
    if (immediate.length) this.bakeChunk(immediate);
    else if (this.lines[pin] && !this.lines[pin]!.mounted) this.mountChunk([this.lines[pin]!]);
  }

  syncTime(positionMs: number, playing: boolean, forceSeek = false): void {
    const first = Number.isNaN(this.lastTimeMs);
    const delta = first ? 0 : positionMs - this.lastTimeMs;
    const isSeek = first || forceSeek || this.forceSyncNext || Math.abs(delta) > SEEK_THRESHOLD_MS;
    this.forceSyncNext = false;
    const playChanged = playing !== this.prevPlaying;
    this.prevPlaying = playing;
    this.lastTimeMs = positionMs;

    let idx = 0;
    for (let i = 0; i < this.lines.length; i++) {
      const r = this.lines[i]!.data;
      if (r.kind === 'credit') break;
      if (r.startMs <= positionMs) idx = i;
      else break;
    }
    const indexChanged = idx !== this.activeIndex;
    if (indexChanged) { this.activeIndex = idx; this.needsLayout = true; }

    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i]!;
      const act =
        l.data.kind !== 'credit' &&
        (i === idx || (l.data.startMs <= positionMs && positionMs <= l.data.endMs));
      if (act !== l.activeNow) { l.activeNow = act; this.needsLayout = true; }
      l.element.classList.toggle('is-active', act);
      l.applyTime(positionMs, playing, isSeek, playChanged);
    }
    if (isSeek || indexChanged) this.rewindow();
  }

  private calcLayout(): void {
    this.needsLayout = false;
    const total = this.lines.length;
    if (!total || this.viewportH <= 0) return;

    const anchorIdx = clampRange(0, this.userScrolling ? this.scrollAnchorIndex : this.activeIndex, total - 1);
    const jump = this.jumpNextLayout;
    this.jumpNextLayout = false;

    let accBefore = 0;
    for (let i = 0; i < anchorIdx; i++) accBefore += this.lines[i]!.layoutHeight;
    const anchorTop = this.alignPosition * this.viewportH - this.lines[anchorIdx]!.layoutHeight / 2;

    let totalH = 0;
    for (let i = 0; i < total; i++) totalH += this.lines[i]!.layoutHeight;
    this.scrollMax = accBefore - anchorTop + this.viewportH * 0.65;
    this.scrollMin = accBefore - anchorTop - (totalH - this.lines[total - 1]!.layoutHeight) + this.viewportH * 0.35;
    if (this.scrollMin >= this.scrollMax) this.scrollMin = this.scrollMax;

    const noMotion = jump || this.reducedMotion || this.style === 'reduced' || this.style === 'desktop';
    let acc = 0, delay = 0, step = noMotion ? 0 : 0.05 * this.fx.cascade;
    const vh = this.viewportH;

    for (let i = 0; i < total; i++) {
      const line = this.lines[i]!;
      const y = acc - accBefore + anchorTop;
      acc += line.layoutHeight;
      const dist = Math.abs(i - anchorIdx);
      const targetScale = this.style === 'desktop' ? 1 : line.activeNow ? 1 : this.fx.deselScale;
      const targetOpacity = line.data.kind === 'credit'
        ? 0.5
        : this.style === 'desktop'
          ? (line.activeNow ? 1 : 0.35)
          : line.activeNow ? 1 : i < anchorIdx ? (this.hideCompleted && !this.hovering ? 0 : 0.3) : 0.55;
      const targetBlur =
        line.activeNow || this.hovering || this.reducedMotion || this.style === 'reduced' || this.style === 'desktop' || line.data.kind === 'credit'
          ? 0
          : Math.min(3.5, 0.75 + dist * 0.85);

      const offscreen = y < -line.height - vh * 0.3 || y > vh * 1.3;
      line.setLive(!offscreen);
      if (!offscreen && line.bakeable && !line.isBaked && !this.bakeQueue.includes(line)) {
        this.bakeQueue.unshift(line);
      }

      if (jump || offscreen || (line.mounted && !line.placed)) {
        line.settleAt(y, targetScale, targetOpacity, targetBlur);
        if (line.mounted) line.placed = true;
        continue;
      }

      const maxLeap = vh * 1.5;
      if (Math.abs(line.posY.position - y) > maxLeap) {
        line.posY.jumpTo(y + (line.posY.position > y ? maxLeap : -maxLeap));
      }
      line.posY.setTarget(y, this.userScrolling ? 0 : delay);
      line.scale.setTarget(targetScale);
      line.setPresentationTargets(targetOpacity, targetBlur);
      if (!this.userScrolling && y >= 0) { delay += step; if (i >= anchorIdx) step /= 1.05; }
    }
  }

  update(dt: number): void {
    if (this.bakeQueue.length || this.mountQueue.length) {
      const start = performance.now();
      do {
        if (this.bakeQueue.length) this.bakeChunk([this.bakeQueue.shift()!]);
        else {
          const batch: WebsiteLyricLineNode[] = [];
          while (batch.length < 3 && this.mountQueue.length) {
            const n = this.mountQueue.shift()!;
            if (!n.mounted) batch.push(n);
          }
          if (batch.length) this.mountChunk(batch);
        }
      } while ((this.bakeQueue.length || this.mountQueue.length) && performance.now() - start < BAKE_BUDGET_MS);
    }

    if (this.userScrolling) {
      this.userResumeIn -= dt;
      if (this.userResumeIn <= 0) this.resumeFollowing();
    }
    if (this.scrollMax > this.scrollMin) {
      this.userScrollOffset = clampRange(this.scrollMin, this.userScrollOffset, this.scrollMax);
    }
    this.scrollPos.setTarget(this.userScrolling ? this.userScrollOffset : 0);
    this.scrollPos.update(dt);

    const sp = this.scrollPos.position;
    const st = Math.abs(sp) > 0.05 ? `translate3d(0, ${sp.toFixed(2)}px, 0)` : '';
    if (st !== this.lastScrollTransform) {
      this.scrollEl.style.transform = st;
      this.lastScrollTransform = st;
    }
    if (this.needsLayout) this.calcLayout();

    const arc = this.style === 'arc3d' && !this.reducedMotion && this.viewportH > 0
      ? { ...DEFAULT_ARC_PARAMS, anchorY: this.alignPosition * this.viewportH, radius: Math.max(1, this.viewportH * DEFAULT_ARC_PARAMS.radiusFactor) }
      : null;

    let revealDirty = false;
    for (const l of this.lines) {
      if (!l.live && !l.isStyleDirty && l.posY.resting && l.scale.resting) continue;
      l.update(dt, arc);
      if (l.consumeRevealDirty()) revealDirty = true;
    }
    if (revealDirty) this.needsLayout = true;
  }

  dispose(): void {
    this.element.removeEventListener('click', this.handleClick);
    this.element.removeEventListener('mouseenter', this.handleMouseEnter);
    this.element.removeEventListener('mouseleave', this.handleMouseLeave);
    this.element.removeEventListener('wheel', this.handleWheel);
    this.resizeObs?.disconnect();
    this.resizeObs = null;
    this.clearLines();
    this.element.remove();
  }
}
