import changelog from '@/data/changelog.json';

export interface ReleaseEntry {
  version: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  summary: string;
  changes: {
    group: 'New' | 'Improved' | 'Security';
    items: string[];
  }[];
}

/**
 * Newest first. `scripts/sync-release.mjs` adds an entry here, from the
 * release notes, when Mint publishes a new version.
 */
export const RELEASES = changelog as ReleaseEntry[];
