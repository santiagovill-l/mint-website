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
const VERSION = '0.2.0';

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://mint-audio.vercel.app',
  version: VERSION,
  releaseDate: 'December 2026',
  platformLabel: 'Windows 10 & 11 (64-bit)',
  installerFileName: `Mint_${VERSION}_x64-setup.exe`,
  installerSize: '58 MB',
  sha256: '083142be2d3893aadaacd0c59ed80e3e3208fd10bde548e9841f68025af5ae0f',
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      fileName: `Mint_${VERSION}_x64-setup.exe`,
      size: '58 MB',
      sha256: '083142be2d3893aadaacd0c59ed80e3e3208fd10bde548e9841f68025af5ae0f',
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      fileName: `Mint_${VERSION}_aarch64.dmg`,
      size: '72 MB',
      sha256: '06d4063c99e535ca85ed6d09ee49080b6d2c3c58ddeefb1d8b31e429d584a8eb',
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      fileName: `Mint_${VERSION}_amd64.AppImage`,
      size: '146 MB',
      sha256: '43f7dd1b24eb2d74f8b3c382e774f21db1cfda9d31051b66af27a1c90de7ef2f',
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      fileName: `Mint_${VERSION}_amd64.deb`,
      size: '76 MB',
      sha256: '73a7688471cd1ddf2299a7bd7f5d47bae72058d37c658be8124456bdb048f5b5',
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
    tiktok: 'https://tiktok.com/@getmint',
    instagram: 'https://instagram.com/getmint',
  },
  screenshots: {} as SiteScreenshots,
} as const;

export const NAV_LINKS = [
  { label: 'Overview', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'Changelog', to: '/changelog' },
  { label: 'Support', to: '/support' },
] as const;
