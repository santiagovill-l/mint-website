// Brings the site up to date with the public Mint releases.
//
// Windows, macOS and Linux ship separately (windows-v…, macos-v…, linux-v…; a plain v…
// is all three), so each download follows the newest release of its own platform.
// Reads the releases of santiagovill-l/mint-releases and writes:
// - src/data/release.json: the newest version, and the version, size and SHA-256 of each download;
// - src/data/changelog.json: an entry from the release notes of every version it lacks;
// - vercel.json: the getmint.studio/download/<slug> redirects to those files.
//
// Run it with `pnpm sync:release`. The "Sync Mint release" workflow runs it on a
// schedule and commits what changed, so Vercel deploys the new version.
// GITHUB_TOKEN, when set, only raises the API rate limit: the repository is public.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'santiagovill-l/mint-releases';
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const releasePath = path.join(rootDir, 'src/data/release.json');
const changelogPath = path.join(rootDir, 'src/data/changelog.json');
const vercelPath = path.join(rootDir, 'vercel.json');

/** Site download id → file name of that build, for a version. */
const DOWNLOADS = {
  windows: (version) => `Mint_${version}_x64-setup.exe`,
  macos: (version) => `Mint_${version}_aarch64.dmg`,
  'linux-appimage': (version) => `Mint_${version}_amd64.AppImage`,
  'linux-deb': (version) => `Mint_${version}_amd64.deb`,
};

/** The downloads each platform's release carries. */
const PLATFORM_FILES = {
  windows: ['windows'],
  macos: ['macos'],
  linux: ['linux-appimage', 'linux-deb'],
};

/** Release-notes heading → changelog group. Headings not listed (Install…) are left out. */
const GROUPS = {
  new: 'New',
  added: 'New',
  features: 'New',
  improved: 'Improved',
  improvements: 'Improved',
  changes: 'Improved',
  fixes: 'Improved',
  fixed: 'Improved',
  security: 'Security',
};
const GROUP_ORDER = ['New', 'Improved', 'Security'];

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'mint-website-release-sync',
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
};

async function publicReleases() {
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100`, { headers });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for the releases of ${REPO}.`);
  return response.json();
}

function compareVersions(a, b) {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** The SHA-256 GitHub reports for an asset, or one computed from its bytes. */
async function sha256Of(asset) {
  const digest = typeof asset.digest === 'string' ? asset.digest.match(/^sha256:([0-9a-f]{64})$/) : null;
  if (digest) return digest[1];
  const response = await fetch(asset.browser_download_url, { headers: { 'User-Agent': headers['User-Agent'] } });
  if (!response.ok) throw new Error(`Could not download ${asset.name} (${response.status}).`);
  return crypto.createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
}

function megabytes(bytes) {
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`;
}

/** Plain text from one line of release-notes Markdown. */
function plain(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A changelog entry from release notes written like docs/release-notes/v*.md:
 * a summary paragraph, then `**New**`, `**Fixes**`… headings over `- ` lists.
 */
function entryFromNotes(version, date, notes) {
  const lines = notes.replace(/\r\n/g, '\n').split('\n');
  const summaryLines = [];
  const groups = new Map();
  let group = undefined; // undefined: still in the summary; null: a heading we leave out.
  for (const raw of lines) {
    const line = raw.trim();
    const heading = line.match(/^(?:\*\*(.+?)\*\*|#{1,6}\s+(.+))$/);
    if (heading) {
      group = GROUPS[plain(heading[1] ?? heading[2]).replace(/:$/, '').toLowerCase()] ?? null;
      continue;
    }
    if (group === undefined) {
      if (line) summaryLines.push(line);
      else if (summaryLines.length) group = null;
      continue;
    }
    const item = line.match(/^[-*]\s+(.+)$/);
    if (group && item) {
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(plain(item[1]));
    }
  }
  const summary = plain(summaryLines.join(' '));
  if (!summary) throw new Error(`The release notes of ${version} have no summary paragraph.`);
  return {
    version,
    date,
    summary,
    changes: GROUP_ORDER.filter((name) => groups.has(name)).map((name) => ({ group: name, items: groups.get(name) })),
  };
}

function writeJson(file, value) {
  const text = `${JSON.stringify(value, null, 2)}\n`;
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return false;
  fs.writeFileSync(file, text);
  return true;
}

const releases = (await publicReleases()).flatMap((release) => {
  const match = String(release.tag_name).match(/^(?:(windows|macos|linux)-)?v(\d+\.\d+\.\d+)$/);
  if (!match || release.draft || release.prerelease) return [];
  return [{
    version: match[2],
    platforms: match[1] ? [match[1]] : Object.keys(PLATFORM_FILES),
    tag: release.tag_name,
    date: String(release.published_at ?? release.created_at).slice(0, 10),
    notes: release.body ?? '',
    assets: new Map(release.assets.map((asset) => [asset.name, asset])),
  }];
}).sort((a, b) => compareVersions(b.version, a.version));

const downloads = {};
for (const [platform, ids] of Object.entries(PLATFORM_FILES)) {
  const release = releases.find((entry) => entry.platforms.includes(platform));
  if (!release) throw new Error(`There is no public release for ${platform}; the site was left as it was.`);
  for (const id of ids) {
    const fileName = DOWNLOADS[id](release.version);
    const asset = release.assets.get(fileName);
    if (!asset) throw new Error(`Release ${release.tag} has no ${fileName}; the site was left as it was.`);
    downloads[id] = {
      version: release.version,
      date: release.date,
      tag: release.tag,
      size: megabytes(asset.size),
      sha256: await sha256Of(asset),
    };
  }
}

// The newest version of any platform is the one the site leads with.
const newest = Object.values(downloads).sort((a, b) => compareVersions(b.version, a.version))[0];
const { version, date } = newest;

// Every release the changelog lacks, so none is lost when several come out between two runs.
const changelog = JSON.parse(fs.readFileSync(changelogPath, 'utf8'));
const lastListed = changelog.map((entry) => entry.version).sort(compareVersions).at(-1) ?? '0.0.0';
const known = new Set(changelog.map((entry) => `${entry.version} ${entry.platforms?.join() ?? ''}`));
const missing = releases.filter((release) => {
  const separate = release.platforms.length === 1;
  return !known.has(`${release.version} ${separate ? release.platforms.join() : ''}`)
    && (separate || compareVersions(release.version, lastListed) > 0);
});
for (const release of missing) {
  const entry = entryFromNotes(release.version, release.date, release.notes);
  if (release.platforms.length === 1) entry.platforms = release.platforms;
  changelog.push(entry);
}
changelog.sort((a, b) => compareVersions(b.version, a.version) || b.date.localeCompare(a.date));

const releaseChanged = writeJson(releasePath, { version, date, downloads });
const changelogChanged = missing.length > 0 && writeJson(changelogPath, changelog);

// getmint.studio/download/<slug> → the newest file of that platform on GitHub.
// Temporary (307) redirects: the destination moves with every release.
// Keep the slugs in step with DOWNLOAD_SLUGS in src/config/site.ts.
const SLUGS = { windows: 'windows', macos: 'mac', 'linux-appimage': 'linux', 'linux-deb': 'deb' };
const fileUrl = (id) =>
  `https://github.com/${REPO}/releases/download/${downloads[id].tag}/${DOWNLOADS[id](downloads[id].version)}`;
const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
const managedSources = new Set(Object.values(SLUGS).map((slug) => `/download/${slug}`));
const otherRedirects = (vercel.redirects ?? []).filter((r) => !managedSources.has(r.source));
vercel.redirects = [
  ...Object.entries(SLUGS).map(([id, slug]) => ({
    source: `/download/${slug}`,
    destination: fileUrl(id),
    permanent: false,
  })),
  ...otherRedirects,
];
const vercelChanged = writeJson(vercelPath, vercel);

const changed = releaseChanged || changelogChanged || vercelChanged;
console.log(changed ? `Site updated to Mint ${version}.` : `Site already shows Mint ${version}.`);
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\nversion=${version}\n`);
}
