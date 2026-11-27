<script setup lang="ts">
import { computed, ref } from 'vue';

type TransitionMode = 'gapless' | 'crossfade' | 'automix';

const labsEnabled = ref(true);
const compressorEnabled = ref(false);
const limiterEnabled = ref(true);
const transitionMode = ref<TransitionMode>('automix');
const transitionSeconds = ref(4.5);

const transitionUsesSeconds = computed(() => transitionMode.value !== 'gapless');
</script>

<template>
  <div class="clear-glass flex flex-col justify-between rounded-[24px] p-6 sm:p-7">
    <div>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="font-mono text-[11px] text-muted">Settings → Audio Labs (.NET 10 + ManagedBass)</p>
        <span
          class="clear-glass-inner inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10.5px]"
          :class="labsEnabled ? 'text-fg' : 'text-subtle'"
        >
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="labsEnabled ? 'bg-switch-on' : 'bg-subtle'"
          />
          <span>{{ labsEnabled ? 'DSP Active · 32-bit Float' : 'Bit-Perfect Bypassed' }}</span>
        </span>
      </div>

      <h3 class="mt-2.5 text-xl font-semibold tracking-[-0.02em] text-fg">
        Native ManagedBass Signal Chain
      </h3>
      <p class="mt-1.5 text-xs leading-relaxed text-muted">
        Mirrors <code class="font-mono text-fg">AudioSection.vue</code>. Toggle stages or switch
        transition mode to see how dependent controls stay in place and explain their state.
      </p>

      <div class="mt-4 divide-y clear-divider overflow-hidden rounded-2xl clear-glass-inner">
        <button
          type="button"
          role="switch"
          :aria-checked="labsEnabled"
          class="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
          @click="labsEnabled = !labsEnabled"
        >
          <div>
            <p class="text-xs font-semibold text-fg">Audio Labs DSP</p>
            <p class="text-[11px] text-muted">BS.1770 −14 LUFS loudness normalization &amp; 10-band Biquad EQ</p>
          </div>
          <span class="st-switch" :class="{ on: labsEnabled }" aria-hidden="true"><i /></span>
        </button>

        <button
          type="button"
          role="switch"
          :aria-checked="compressorEnabled"
          :disabled="!labsEnabled"
          class="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-55"
          @click="labsEnabled && (compressorEnabled = !compressorEnabled)"
        >
          <div>
            <p class="text-xs font-semibold text-fg">Dynamics Compressor</p>
            <p class="text-[11px] text-muted">
              {{ labsEnabled ? 'Tames wide dynamic jumps on late-night sessions' : 'Requires Audio Labs DSP' }}
            </p>
          </div>
          <span
            class="st-switch"
            :class="{ on: compressorEnabled, dead: !labsEnabled }"
            aria-hidden="true"
          ><i /></span>
        </button>

        <button
          type="button"
          role="switch"
          :aria-checked="limiterEnabled"
          :disabled="!labsEnabled"
          class="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.04] disabled:cursor-not-allowed disabled:opacity-55"
          @click="labsEnabled && (limiterEnabled = !limiterEnabled)"
        >
          <div>
            <p class="text-xs font-semibold text-fg">True-Peak Limiter</p>
            <p class="text-[11px] text-muted">
              {{ labsEnabled ? 'Ceiling −1.0 dBTP prevents inter-sample clipping' : 'Requires Audio Labs DSP' }}
            </p>
          </div>
          <span
            class="st-switch"
            :class="{ on: limiterEnabled, dead: !labsEnabled }"
            aria-hidden="true"
          ><i /></span>
        </button>

        <div class="space-y-3 px-4 py-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p class="text-xs font-semibold text-fg">Transition mode</p>
              <p class="text-[11px] text-muted">
                {{
                  transitionMode === 'automix'
                    ? 'Offline SQLite SHA-256 BPM + intro-gate cache prevents playback stutter.'
                    : transitionMode === 'crossfade'
                      ? 'Smooth equal-power fade on the shared BASS mix device.'
                      : 'Zero-gap sample-accurate track handoff.'
                }}
              </p>
            </div>
            <div class="clear-glass-inner inline-flex rounded-lg p-0.5 text-[11px]">
              <button
                v-for="m in (['gapless', 'crossfade', 'automix'] as const)"
                :key="m"
                type="button"
                class="rounded-md px-2.5 py-1 font-medium capitalize transition-colors"
                :class="transitionMode === m ? 'bg-btn-primary-bg text-btn-primary-fg' : 'text-muted hover:text-fg'"
                @click="transitionMode = m"
              >
                {{ m }}
              </button>
            </div>
          </div>

          <div
            class="flex items-center gap-3 pt-1 transition-opacity"
            :class="transitionUsesSeconds ? 'opacity-100' : 'opacity-45'"
          >
            <label for="audio-overlap-slider" class="shrink-0 text-[11px] font-medium text-fg">
              {{ transitionMode === 'automix' ? 'Overlap length' : 'Crossfade length' }}
            </label>
            <input
              id="audio-overlap-slider"
              v-model.number="transitionSeconds"
              type="range"
              min="1"
              max="12"
              step="0.1"
              :disabled="!transitionUsesSeconds"
              class="w-full accent-white"
            />
            <span class="shrink-0 whitespace-nowrap text-right font-mono text-[11px] tabular-nums text-fg">
              {{ transitionSeconds.toFixed(1) }} s
            </span>
          </div>
        </div>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
      <span class="clear-glass-inner rounded-md px-2 py-0.5 text-fg">
        {{ labsEnabled ? 'Gain (−14 LUFS)' : 'Gain (Bypass)' }}
      </span>
      <span class="text-subtle">→</span>
      <span class="clear-glass-inner rounded-md px-2 py-0.5 text-fg">
        {{ labsEnabled ? 'Biquad EQ' : 'EQ (Bypass)' }}
      </span>
      <span class="text-subtle">→</span>
      <span
        class="rounded-md px-2 py-0.5"
        :class="labsEnabled && compressorEnabled ? 'bg-white/20 text-fg' : 'clear-glass-inner text-subtle'"
      >
        Compressor
      </span>
      <span class="text-subtle">→</span>
      <span
        class="rounded-md px-2 py-0.5"
        :class="labsEnabled && limiterEnabled ? 'bg-white/20 text-fg' : 'clear-glass-inner text-subtle'"
      >
        True-Peak Limiter
      </span>
    </div>
  </div>
</template>
