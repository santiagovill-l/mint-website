# Mint Website

Minimal, Apple-inspired product website for **Mint**, built with Vue 3, Vite, Tailwind CSS 4, and Phosphor Icons.

## Commands

```powershell
cd website
pnpm install
pnpm dev        # Local dev server (http://localhost:5174)
pnpm typecheck  # vue-tsc --noEmit
pnpm build      # Typecheck + production bundle into dist/
pnpm preview    # Preview production build locally
```

## Customizing Links & Real Screenshots

All release metadata, download URLs, and optional real screenshots live in [`src/config/site.ts`](src/config/site.ts):

1. Update `version`, `installerFileName`, `sha256`, and `links.*` (GitHub Releases, Discord, direct `.exe` URL).
2. To replace any built-in Mint UI mockup with a real capture, drop PNG/WebP files into `public/screenshots/` and point `SITE_CONFIG.screenshots.player`, `.lyrics`, or `.audio` to `/screenshots/<file>.png`.
