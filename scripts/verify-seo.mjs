import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const routeFiles = [
  { file: 'index.html', ogImage: '/og-mint.png' },
  { file: 'features/index.html', ogImage: '/og-features.png' },
  { file: 'download/index.html', ogImage: '/og-download.png' },
  { file: 'changelog/index.html', ogImage: '/og-changelog.png' },
  { file: 'support/index.html', ogImage: '/og-support.png' },
  { file: 'privacy/index.html', ogImage: '/og-privacy.png' },
];

for (const { file: rel, ogImage } of routeFiles) {
  const fullPath = path.join(distDir, rel);
  assert.ok(fs.existsSync(fullPath), `Missing prerendered HTML: ${rel}`);
  const html = fs.readFileSync(fullPath, 'utf8');

  assert.ok(!html.includes('fonts.googleapis.com'), `${rel} must not link external Google Fonts`);
  assert.ok(html.includes('data-theme="dark"'), `${rel} must default to dark theme`);
  assert.ok(html.includes('/fonts/HostGrotesk.woff2'), `${rel} must preload HostGrotesk.woff2`);
  assert.ok(html.includes(ogImage), `${rel} must reference ${ogImage}`);
  assert.ok(html.includes('property="og:image:alt"'), `${rel} must include og:image:alt`);
  assert.ok(html.includes('<noscript>'), `${rel} must provide noscript semantic fallback`);

  const titleMatch = html.match(/<title>(.*?)<\/title>/s);
  assert.ok(titleMatch, `${rel} missing <title>`);
  assert.ok(
    titleMatch[1].length >= 15 && titleMatch[1].length <= 65,
    `${rel} <title> length (${titleMatch[1].length}) outside 15..65`,
  );

  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  assert.ok(descMatch, `${rel} missing meta description`);
  assert.ok(
    descMatch[1].length >= 70 && descMatch[1].length <= 165,
    `${rel} meta description length (${descMatch[1].length}) outside 70..165`,
  );

  const canonicalMatches = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/gi) ?? [];
  assert.equal(canonicalMatches.length, 1, `${rel} must have exactly one canonical link`);

  const jsonLdMatches = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)];
  assert.ok(jsonLdMatches.length >= 1, `${rel} missing JSON-LD structured data`);
  for (const m of jsonLdMatches) {
    assert.doesNotThrow(() => JSON.parse(m[1]), `${rel} has invalid JSON-LD`);
  }
}

const notFound = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
assert.ok(notFound.includes('noindex, nofollow'), '404.html must include noindex, nofollow');

const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
assert.ok(sitemap.includes('/features') && sitemap.includes('/download'), 'sitemap.xml missing core routes');

const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap:'), 'robots.txt missing Sitemap directive');
assert.ok(robots.includes('Disallow: /listen/'), 'robots.txt must disallow /listen/');
assert.ok(/^Disallow: \/open$/m.test(robots), 'robots.txt must disallow /open');
assert.ok(robots.includes('Disallow: /ingest/'), 'robots.txt must disallow /ingest/');
assert.ok(!robots.includes('Disallow: /assets'), 'robots.txt must not block /assets');

const llmsTxt = fs.readFileSync(path.join(distDir, 'llms.txt'), 'utf8');
assert.ok(llmsTxt.includes('https://getmint.studio/download'), 'llms.txt missing download URL');

const homeHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
assert.ok(homeHtml.includes('"@type":"Organization"'), 'index.html missing Organization JSON-LD');
assert.ok(homeHtml.includes('"screenshot"'), 'index.html SoftwareApplication missing screenshot array');
assert.ok(homeHtml.includes('"featureList"'), 'index.html SoftwareApplication missing featureList');
assert.ok(homeHtml.includes('macOS 12+, Linux'), 'index.html SoftwareApplication missing macOS/Linux');
assert.ok(homeHtml.includes('rel="manifest"'), 'index.html missing webmanifest link');

const supportHtml = fs.readFileSync(path.join(distDir, 'support/index.html'), 'utf8');
assert.ok(supportHtml.includes('"@type":"FAQPage"'), 'support/index.html missing FAQPage JSON-LD');
assert.ok(supportHtml.includes('"@type":"BreadcrumbList"'), 'support/index.html missing BreadcrumbList JSON-LD');
const supportFaqMatch = supportHtml.match(/<script type="application\/ld\+json">(\{"@context":"https:\/\/schema\.org","@type":"FAQPage".*?\})<\/script>/);
assert.ok(supportFaqMatch, 'support/index.html missing parsable FAQPage schema');
const parsedFaq = JSON.parse(supportFaqMatch[1]);
assert.equal(parsedFaq.mainEntity.length, 7, 'support/index.html FAQPage should include all 7 visible FAQs');

const vercelConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
assert.ok(
  !vercelConfig.rewrites?.some((r) => r.source === '/(.*)'),
  'vercel.json must not have a catch-all /(.*) rewrite that causes Soft 404s',
);

for (const asset of [
  'site.webmanifest',
  'llms.txt',
  'og-mint.png',
  'og-features.png',
  'og-download.png',
  'og-changelog.png',
  'og-support.png',
  'og-privacy.png',
  'fonts/HostGrotesk.woff2',
  'fonts/InterVariable.woff2',
  'brand/mint-app.svg',
  'svg/Nova.svg',
  'svg/Calico.svg',
  'svg/Mojave.svg',
  'svg/Maverick.svg',
  'mockups/art/mbdtf.jpg',
  'mockups/art/blonde.jpg',
  'mockups/art/starboy.jpg',
  'mockups/art/currents.jpg',
  'mockups/art/tpab.jpg',
  'mockups/art/ram.jpg',
  'mockups/mint-calico-dark.webp',
  'mockups/mint-nova-dark.webp',
  'mockups/mint-mojave-dark.webp',
  'mockups/mint-mavericks-dark.webp',
  'mockups/mint-solarium.webp',
  'mockups/mint-audio-eq-dark.webp',
]) {
  const assetPath = path.join(distDir, asset);
  assert.ok(fs.existsSync(assetPath), `Missing built asset: ${asset}`);
  if (asset.endsWith('.webp')) {
    const size = fs.statSync(assetPath).size;
    assert.ok(size > 1024 && size < 300 * 1024, `${asset} size (${size}) outside 1KB..300KB`);
  }
}

console.log(`SEO verification passed: ${routeFiles.length} routes, 404, sitemap, robots, JSON-LD & assets.`);
