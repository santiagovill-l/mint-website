// Brings the site up to date with the latest public Mint release.
//
// Reads the latest release of santiagovill-l/mint-releases and writes:
// - src/data/release.json: version, date, and the size and SHA-256 of each download;
// - src/data/changelog.json: a new entry from the release notes, if the version has none;
// - vercel.json: the getmint.studio/download/<slug> redirects to this version's files.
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

async function latestRelease() {
  const response = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers });
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for the latest release of ${REPO}.`);
  return response.json();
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

const release = await latestRelease();
const version = String(release.tag_name).replace(/^v/, '');
const date = String(release.published_at ?? release.created_at).slice(0, 10);
const assets = new Map(release.assets.map((asset) => [asset.name, asset]));

const downloads = {};
for (const [id, fileName] of Object.entries(DOWNLOADS)) {
  const asset = assets.get(fileName(version));
  if (!asset) throw new Error(`Release ${version} has no ${fileName(version)}; the site was left as it was.`);
  downloads[id] = { size: megabytes(asset.size), sha256: await sha256Of(asset) };
}

const changelog = JSON.parse(fs.readFileSync(changelogPath, 'utf8'));
const hasEntry = changelog.some((entry) => entry.version === version);
if (!hasEntry) changelog.unshift(entryFromNotes(version, date, release.body ?? ''));

const current = JSON.parse(fs.readFileSync(releasePath, 'utf8'));
// Keep the date of a version the site already shows: only a new version moves it.
const releaseChanged = writeJson(releasePath, { version, date: current.version === version ? current.date : date, downloads });
const changelogChanged = !hasEntry && writeJson(changelogPath, changelog);

// getmint.studio/download/<slug> → this version's file on GitHub.
// Temporary (307) redirects: the destination moves with every release.
// Keep the slugs in step with DOWNLOAD_SLUGS in src/config/site.ts.
const SLUGS = { windows: 'windows', macos: 'mac', 'linux-appimage': 'linux', 'linux-deb': 'deb' };
const fileUrl = (id) => `https://github.com/${REPO}/releases/download/v${version}/${DOWNLOADS[id](version)}`;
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
