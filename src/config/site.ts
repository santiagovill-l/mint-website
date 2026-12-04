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
const VERSION = '0.2.3';

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://mint-audio.vercel.app',
  version: VERSION,
  releaseDate: 'December 2026',
  platformLabel: 'Windows 10 & 11 (64-bit)',
  installerFileName: `Mint_${VERSION}_x64-setup.exe`,
  installerSize: '59 MB',
  sha256: '6079de81321fcfa04c488084633a965e98341d4ffb1991cad8873ff9c9dc44ff',
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      fileName: `Mint_${VERSION}_x64-setup.exe`,
      size: '59 MB',
      sha256: '6079de81321fcfa04c488084633a965e98341d4ffb1991cad8873ff9c9dc44ff',
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      fileName: `Mint_${VERSION}_aarch64.dmg`,
      size: '71 MB',
      sha256: '7f75071415cad9700f81fedd3a5139d2d9aa087f2a75cb01f101eb2c3d8eefbb',
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      fileName: `Mint_${VERSION}_amd64.AppImage`,
      size: '146 MB',
      sha256: '8124f155136ab4674926e29075687bfbfb5b5ec1c1374a6c33ec4d11fae7dee8',
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      fileName: `Mint_${VERSION}_amd64.deb`,
      size: '75 MB',
      sha256: '4ca7bee37311c98f525010a493147732cba519aad7d08a7281b3dedd6cb3a36b',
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
