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
  /** Each platform ships on its own, so they can be on different versions. */
  version: string;
  releaseDate: string;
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
/** Written by `scripts/sync-release.mjs` from the public releases. */
const monthOf = (date: string): string =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const FILES = release.downloads;
/** Version, date, file, size and checksum of one download. */
const fileOf = (id: SiteDownload['id'], name: (version: string) => string) => {
  const { version, date, size, sha256 } = FILES[id];
  return { version, releaseDate: monthOf(date), fileName: name(version), size, sha256 };
};

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://getmint.studio',
  /** The newest version of any platform; each download has its own. */
  version: release.version,
  releaseDate: monthOf(release.date),
  platformLabel: 'Windows, macOS & Linux',
  installerFileName: `Mint_${FILES.windows.version}_x64-setup.exe`,
  installerSize: FILES.windows.size,
  sha256: FILES.windows.sha256,
  downloads: [
    {
      id: 'windows',
      platform: 'Windows',
      requirement: 'Windows 10 & 11 · x64',
      ...fileOf('windows', (version) => `Mint_${version}_x64-setup.exe`),
    },
    {
      id: 'macos',
      platform: 'macOS',
      requirement: 'macOS 12+ · Apple Silicon',
      ...fileOf('macos', (version) => `Mint_${version}_aarch64.dmg`),
      preview: true,
    },
    {
      id: 'linux-appimage',
      platform: 'Linux · AppImage',
      requirement: 'x86_64 · glibc 2.35+',
      ...fileOf('linux-appimage', (version) => `Mint_${version}_amd64.AppImage`),
      preview: true,
    },
    {
      id: 'linux-deb',
      platform: 'Linux · Debian / Ubuntu',
      requirement: 'x86_64 · .deb package',
      ...fileOf('linux-deb', (version) => `Mint_${version}_amd64.deb`),
      preview: true,
    },
  ] as readonly SiteDownload[],
  links: {
    downloadDirect: RELEASES,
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
