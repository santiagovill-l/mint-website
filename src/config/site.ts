export interface SiteScreenshots {
  player?: string;
  lyrics?: string;
  audio?: string;
}

export const SITE_CONFIG = {
  name: 'Mint',
  tagline: 'Music, composed.',
  siteUrl: 'https://mint-audio.vercel.app',
  version: '0.1.1',
  releaseDate: 'November 2026',
  platformLabel: 'Windows 10 & 11 (64-bit)',
  installerFileName: 'Mint-Setup-0.1.1-x64.exe',
  installerSize: '94 MB',
  sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  links: {
    downloadDirect: 'https://github.com/mint-audio/mint/releases/latest',
    githubReleases: 'https://github.com/mint-audio/mint/releases',
    githubRepo: 'https://github.com/mint-audio/mint',
    githubIssues: 'https://github.com/mint-audio/mint/issues',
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
