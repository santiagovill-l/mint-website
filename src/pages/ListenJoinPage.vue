<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { RouterLink } from 'vue-router';
import { PhHeadphones } from '@phosphor-icons/vue';

/**
 * Where a Discord "Listen along" button lands.
 *
 * Discord buttons only take https links, so the button points here and this
 * page hands the room code to the desktop app through a mint:// link. When
 * Mint is not installed nothing happens, and the page offers the download.
 */
const route = useRoute();

const code = computed(() => {
  const raw = String(route.params.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-HJ-NP-Z2-9]{6}$/.test(raw) ? raw : null;
});

const appLink = computed(() => (code.value ? `mint://listen-together?join=${code.value}` : null));
const tried = ref(false);

function openMint(): void {
  if (!appLink.value) return;
  tried.value = true;
  window.location.href = appLink.value;
}

onMounted(() => {
  // One automatic attempt; the browser asks before opening the app.
  openMint();
});

const spaced = computed(() => (code.value ? `${code.value.slice(0, 3)} ${code.value.slice(3)}` : ''));
</script>

<template>
  <div class="mx-auto flex min-h-[70vh] max-w-[560px] flex-col justify-center px-5 py-20 sm:px-6">
    <div class="clear-glass rounded-[24px] px-6 py-8 text-center sm:px-10 sm:py-10">
      <PhHeadphones :size="32" class="mx-auto text-fg" aria-hidden="true" />

      <template v-if="code">
        <h1 class="mt-4 text-2xl font-semibold tracking-[-0.03em] text-fg sm:text-3xl">
          You're invited to listen together
        </h1>
        <p class="mt-3 text-sm leading-relaxed text-muted sm:text-base">
          Open Mint to join the room and hear the same song at the same moment, each on your own account.
        </p>
        <p class="mt-6 font-mono text-2xl tracking-[0.2em] text-fg" :aria-label="`Room code ${code.split('').join(' ')}`">
          {{ spaced }}
        </p>

        <div class="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            class="rounded-full bg-btn-primary-bg px-6 py-2.5 text-sm font-semibold text-btn-primary-fg transition-colors hover:bg-btn-primary-hover"
            @click="openMint"
          >
            Open in Mint
          </button>
          <RouterLink
            to="/download"
            class="rounded-full border border-border px-6 py-2.5 text-sm font-semibold text-fg transition-colors hover:border-border-strong"
          >
            Get Mint
          </RouterLink>
        </div>

        <p v-if="tried" class="mt-6 text-xs leading-relaxed text-subtle">
          Nothing happened? Install Mint, sign in, then open this link again — or type the code in
          Listen Together.
        </p>
      </template>

      <template v-else>
        <h1 class="mt-4 text-2xl font-semibold tracking-[-0.03em] text-fg">This invite link isn't valid</h1>
        <p class="mt-3 text-sm text-muted">Ask your friend for the room code and type it in Mint's Listen Together.</p>
        <RouterLink to="/" class="mt-8 inline-block text-sm font-semibold text-fg underline underline-offset-4">
          Go to getmint.studio
        </RouterLink>
      </template>
    </div>
  </div>
</template>
