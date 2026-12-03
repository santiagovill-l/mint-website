export interface SiteScreenshots {
  player?: string;
  lyrics?: string;
  audio?: string;
}

export interface SiteDownload {
  id: 'windows' | 'macos' | 'linux-appimage' | 'linux-deb';
  platform: string;
  requirement: string;
  fileName: string;
  size: string;
  sha256: string;
  preview?: boolean;
}

const RELEASES = 'https://github.com/santiagovill-l/mint-releases/releases';
const VERSION = '0.2.1';

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://mint-audio.vercel.app',
  version: VERSION,
  releaseDate: 'December 2026',
  platformLabel: 'Windows 10 & 11 (64-bit)',
  installerFileName: `Mint_${VERSION}_x64-setup.exe`,
  installerSize: '58 MB',
  sha256: 'a25e115b130a49b814ee21f6358bc9860208a852168bbee18a825b3f9c4bcda5',
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      fileName: `Mint_${VERSION}_x64-setup.exe`,
      size: '58 MB',
      sha256: 'a25e115b130a49b814ee21f6358bc9860208a852168bbee18a825b3f9c4bcda5',
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      fileName: `Mint_${VERSION}_aarch64.dmg`,
      size: '72 MB',
      sha256: '59854b9fb0f86f3d5d34c64fbc5d547967af5c74fa819394f3a7db7c21468a9a',
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      fileName: `Mint_${VERSION}_amd64.AppImage`,
      size: '146 MB',
      sha256: '89b1d57dde260964975dd374520fc7ab7165720915947bab989ca9a158ae9599',
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      fileName: `Mint_${VERSION}_amd64.deb`,
      size: '76 MB',
      sha256: '6dcb2d4516a7bff5015a044a84955948330bc78e2c35daa89c30635fae66c38d',
      preview: true,
    },
  ] as readonly SiteDownload[],
  links: {
    downloadDirect: `${RELEASES}/latest`,
    downloadFile: (fileName: string) => `${RELEASES}/download/v${VERSION}/${fileName}`,
    githubReleases: RELEASES,
    githubRepo: 'https://github.com/santiagovill-l/mint-releases',
    githubIssues: 'https://github.com/santiagovill-l/mint-releases/issues',
    discord: 'https://discord.gg/getmint',
    tiktok: 'https://www.tiktok.com/@getmint.studio',
    instagram: 'https://www.instagram.com/getmint.studio',
    stems: 'https://stems.getmint.studio/',
  },
  screenshots: {} as SiteScreenshots,
} as const;

export const NAV_LINKS = [
  { label: 'Overview', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'Changelog', to: '/changelog' },
  { label: 'Support', to: '/support' },
] as const;
