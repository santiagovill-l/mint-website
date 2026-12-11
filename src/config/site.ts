import release from '@/data/release.json';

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

/** getmint.studio/download/<slug> for each download; vercel.json redirects them (scripts/sync-release.mjs). */
const DOWNLOAD_SLUGS: Record<SiteDownload['id'], string> = {
  windows: 'windows',
  macos: 'mac',
  'linux-appimage': 'linux',
  'linux-deb': 'deb',
};

const RELEASES = 'https://github.com/santiagovill-l/mint-releases/releases';
/** Written by `scripts/sync-release.mjs` from the latest public release. */
const VERSION = release.version;
const RELEASE_DATE = new Date(`${release.date}T12:00:00Z`).toLocaleDateString('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const FILES = release.downloads;

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://getmint.studio',
  version: VERSION,
  releaseDate: RELEASE_DATE,
  platformLabel: 'Windows, macOS & Linux',
  installerFileName: `Mint_${VERSION}_x64-setup.exe`,
  installerSize: FILES.windows.size,
  sha256: FILES.windows.sha256,
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      fileName: `Mint_${VERSION}_x64-setup.exe`,
      size: FILES.windows.size,
      sha256: FILES.windows.sha256,
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      fileName: `Mint_${VERSION}_aarch64.dmg`,
      size: FILES.macos.size,
      sha256: FILES.macos.sha256,
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      fileName: `Mint_${VERSION}_amd64.AppImage`,
      size: FILES['linux-appimage'].size,
      sha256: FILES['linux-appimage'].sha256,
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      fileName: `Mint_${VERSION}_amd64.deb`,
      size: FILES['linux-deb'].size,
      sha256: FILES['linux-deb'].sha256,
      preview: true,
    },
  ] as readonly SiteDownload[],
  links: {
    downloadDirect: `${RELEASES}/latest`,
    /** getmint.studio/download/<slug>: vercel.json redirects it to this version's file on GitHub. */
    downloadFile: (id: SiteDownload['id']) => `/download/${DOWNLOAD_SLUGS[id]}`,
    githubReleases: RELEASES,
    githubRepo: 'https://github.com/santiagovill-l/mint-releases',
    githubIssues: 'https://github.com/santiagovill-l/mint-releases/issues',
    /** getmint.studio/discord: vercel.json redirects it to the Discord server invite. */
    discord: 'https://getmint.studio/discord',
    discordInvite: 'https://discord.gg/FauVMksD',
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
