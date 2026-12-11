<script setup lang="ts">
const sections = [
  {
    title: '1. Local-First by Design',
    body: 'Mint is a desktop application. Your local music files, library index, BPM analysis cache, and resolved lyrics stay on your device. Mint never uploads your local audio files.',
  },
  {
    title: '2. Credential & Session Protection',
    body: 'Authentication tokens for your Mint account and connected music services are sealed locally using Windows DPAPI, macOS Keychain, or Linux Secret Service inside the native backend. Refresh tokens are never stored in browser localStorage.',
  },
  {
    title: '3. Loopback IPC Isolation',
    body: 'Communication between the desktop interface and the local audio sidecar runs strictly on loopback (127.0.0.1) and requires a per-session secret token validated in constant time on both WebSocket and HTTP endpoints.',
  },
  {
    title: '4. Mint Account, Cloud Sync & Profile Studio',
    body: 'Signing in with a Mint account is required to use Mint. Only your account identity, profile metadata, pinned playlists, and sync outbox entries are stored in Supabase under Row-Level Security (RLS) policies scoped to your account. Your local audio files are never uploaded.',
  },
  {
    title: '5. Third-Party Services',
    body: 'When you connect Spotify, Apple Music, TIDAL, YouTube Music, SoundCloud, LRCLIB, or Discord Rich Presence, requests to those services are subject to their respective privacy policies. Mint requests only the scopes required for playback, metadata, and library access.',
  },
];
</script>

<template>
  <div class="mx-auto max-w-[760px] px-5 py-20 sm:px-6 sm:py-24">
    <header>
      <p class="font-mono text-xs text-muted">Privacy</p>
      <h1 class="hero-text-shadow mt-3 text-4xl font-semibold tracking-[-0.035em] text-fg sm:text-5xl">
        Your library stays yours.
      </h1>
      <p class="mt-4 text-base leading-relaxed text-muted">
        No ad tracking, no hidden telemetry, and local-first storage backed by OS-native credential encryption.
      </p>
      <p class="mt-3 font-mono text-xs text-subtle">Last updated: December 2026</p>
    </header>

    <div class="clear-glass mt-12 space-y-8 rounded-[24px] p-6 sm:p-8">
      <section v-for="section in sections" :key="section.title" class="space-y-2.5">
        <h2 class="text-base font-semibold text-fg">{{ section.title }}</h2>
        <p class="text-sm leading-relaxed text-muted sm:text-base">{{ section.body }}</p>
      </section>
    </div>
  </div>
</template>
