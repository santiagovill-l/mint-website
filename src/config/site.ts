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
const VERSION = '0.2.2';

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://mint-audio.vercel.app',
  version: VERSION,
  releaseDate: 'December 2026',
  platformLabel: 'Windows 10 & 11 (64-bit)',
  installerFileName: `Mint_${VERSION}_x64-setup.exe`,
  installerSize: '59 MB',
  sha256: 'a8e2b45d582f5ea3f9a1261d43fdbefdbd9e64478934e2e348ce74872919ff8f',
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      fileName: `Mint_${VERSION}_x64-setup.exe`,
      size: '59 MB',
      sha256: 'a8e2b45d582f5ea3f9a1261d43fdbefdbd9e64478934e2e348ce74872919ff8f',
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      fileName: `Mint_${VERSION}_aarch64.dmg`,
      size: '71 MB',
      sha256: 'd06fde44f4b39d8847b20852942187d198ad6473dfcb8f7f730aa28885895744',
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      fileName: `Mint_${VERSION}_amd64.AppImage`,
      size: '146 MB',
      sha256: 'ce64781c51e6270bfe1f0971a2d45e3f63e55ab163bb735f3ca4bb8e1b7dae26',
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      fileName: `Mint_${VERSION}_amd64.deb`,
      size: '75 MB',
      sha256: '2927920a98a60012d9e17ce13adb119c32becccd5c4e35fc66771e2f77df3f36',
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

/** A page of this site (`to`) or another Mint site that opens in a new tab (`href`). */
export type NavLink = { label: string; to: string; href?: never } | { label: string; href: string; to?: never };

export const NAV_LINKS: readonly NavLink[] = [
  { label: 'Overview', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'Changelog', to: '/changelog' },
  { label: 'Support', to: '/support' },
  { label: 'Stems', href: SITE_CONFIG.links.stems },
];
