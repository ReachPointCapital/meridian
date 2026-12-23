#!/usr/bin/env node
// Builds multiple into static files.   node multiple/build.mjs [--out <folder>]
//
//   <out>/index.html and one page per route   the same app shell with its own title, description and static text
//   <out>/assets/app.<hash>.js                the whole app: model maths, data layer, views
//   <out>/assets/app.<hash>.css               fonts and styles
//   <out>/assets/fonts, and the files in the repository's public/ folder
//
// It replaces build.py (the offline build, which baked a saved snapshot into the page). Nothing is fetched at build time.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const read = (...p) => readFileSync(path.join(HERE, ...p), 'utf8');

import { ORIGIN, UPDATED, PAGES, CLIENT_ONLY, NOT_FOUND, sitemapXml, robotsTxt, llmsTxt } from './site.mjs';
export { ORIGIN };
const VENDOR = ['modelMath.js', 'modelFormat.js', 'numberInput.js', 'watchlistSymbol.js', 'modelDeals.js', 'modelBaseline.js', 'modelThreeStatement.js'];
const LIB = ['datastore.mjs', 'adapters.mjs', 'search.mjs', 'earnings.mjs', 'sections.mjs', 'accounts.mjs', 'routes.mjs', 'symbols.mjs', 'metrics.mjs', 'stories.mjs', 'startup.mjs', 'research.mjs', 'csv.mjs', 'compare.mjs'];
const APP = ['core.js', 'viz.js', 'views-market.js', 'views-tools.js', 'views-personal.js', 'views-compare.js', 'studio.js', 'overview.js', 'pro.js', 'history.js', 'account.js', 'refresh.js'];
const FONTS = ['DM-Sans-400.ttf', 'DM-Sans-500.ttf', 'DM-Sans-600.ttf', 'DM-Sans-700.ttf', 'IBM-Plex-Mono-Medium.ttf'];

// What the page may load and talk to: itself, and the shared account service for sign-in.
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self'",
  "connect-src 'self' https://reachpointcapital.com", "base-uri 'self'", "object-src 'none'", "form-action 'self' https://reachpointcapital.com",
].join('; ');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 10);

// A module written with import/export becomes a function scope that returns what it exports, so one script can hold
// many modules without their private names colliding.
const EXPORT = /^export\s+(?:async\s+)?(?:function|const|let|class)\s+(\w+)/gm;
export function wrapModule(code) {
  const names = [...code.matchAll(EXPORT)].map((m) => m[1]);
  const body = code
    .replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '')
    .replace(/^export\s+(async\s+)?(function|const|let|class)\s/gm, '$1$2 ');
  return `const { ${names.join(', ')} } = (() => {\n${body}\nreturn { ${names.join(', ')} };\n})();\n`;
}

const mark = (file) => read('identity', file).replace('<title>multiple</title>', '').replace('<svg ', '<svg class="mlogo" aria-hidden="true" width="32" height="24" ');

const VIEW_OF = { dashboard: 'dash', earnings: 'earn', screener: 'screen', watchlist: 'watch' };

// accountsUrl is for trying sign-in against a stand-in service; the real build leaves the account address alone.
export function bundleJs({ accountsUrl } = {}) {
  const app = APP.map((f) => `/* ===== ${f} ===== */\n${read('src', f)}`).join('\n');
  const parts = [
    "'use strict';",
    ...VENDOR.map((f) => wrapModule(read('src', 'vendor', f))),
    ...LIB.map((f) => wrapModule(read('src', 'lib', f))),
    read('src', 'live.js'),
    '/* ===== the app, started once the first data has arrived ===== */',
    'function runApp() {',
    app,
    'boot(); bindStudio();',
    '}',
    // Each view keeps the title written for its address (the app's view names differ from the page keys for a few).
    `const PAGE_TITLES = ${JSON.stringify(Object.fromEntries([...PAGES, ...CLIENT_ONLY, NOT_FOUND].map((p) => [VIEW_OF[p.key] || p.key, p.title])))};`,
    'startLive(runApp);',
  ];
  const js = parts.join('\n');
  return (accountsUrl ? js.split("'https://reachpointcapital.com/tranche'").join(JSON.stringify(accountsUrl).replace(/"/g, "'")) : js)
    .split('/*SIGNATURE*/').join(read('identity', 'signature.svg'))
    .split('/*MARK*/').join(mark('mark.svg'))
    .split('/*MARKLIGHT*/').join(mark('mark-on-light.svg'));
}

export function bundleCss() {
  const faces = FONTS.map((f) => {
    const dm = f.startsWith('DM-Sans');
    return `@font-face{font-family:'${dm ? 'DM Sans' : 'Plex Mono'}';font-weight:${dm ? f.match(/-(\d+)\./)[1] : '500'};src:url(/assets/fonts/${f}) format('truetype');font-display:swap}`;
  });
  return `${faces.join('\n')}\n${read('src', 'studio.css')}\n${read('src', 'pro.css')}`;
}

const INLINE_CSS = '#app>.splash{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:60vh;color:var(--ink2);font:500 13px var(--mono)}'
  + '#app>.splash b{color:var(--ink);font:600 22px var(--sans);letter-spacing:.01em}'
  + '.seo-static{max-width:760px;margin:0 auto;padding:8px 20px 48px;color:var(--ink2);font:400 13px/1.6 var(--sans)}.seo-static h1{color:var(--ink);font:600 20px var(--sans);margin:18px 0 6px}.seo-static a{color:var(--acc)}.seo-static nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin:12px 0}.seo-static ul{margin:10px 0 0 18px}';

export function headHtml(page, assets) {
  const url = ORIGIN + page.path;
  const robots = page.indexable === false ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1';
  const image = `${ORIGIN}/og-image.jpg`;
  return [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}">`,
    `<meta name="robots" content="${robots}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    // Structured data for search engines, on the home page only. It is data, not a script, so the page policy does not apply.
    ...(page.path === '/' ? [`<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'multiple',
      alternateName: 'Meridian',
      url,
      description: page.description,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      publisher: { '@type': 'Organization', name: 'Reach Point Capital', url: 'https://reachpointcapital.com/' },
    }).replace(/</g, '\\u003c')}</script>`] : []),
    '<meta property="og:type" content="website"><meta property="og:site_name" content="multiple">',
    `<meta property="og:url" content="${esc(url)}"><meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(page.title)}"><meta name="twitter:description" content="${esc(page.description)}"><meta name="twitter:image" content="${image}">`,
    `<meta http-equiv="Content-Security-Policy" content="${CSP}">`,
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.json">',
    '<link rel="preload" href="/assets/fonts/DM-Sans-500.ttf" as="font" type="font/ttf" crossorigin>',
    `<style>${INLINE_CSS}</style>`,
  ].join('\n');
}

export function shellHtml(page, pages) {
  const nav = pages.filter((p) => p.indexable !== false && p.nav).map((p) => `<a href="${p.path}">${esc(p.nav)}</a>`).join('');
  const list = (page.features || []).map((f) => `<li>${f.path ? `<a href="${f.path}">${esc(f.label)}</a>` : esc(f.label)}${f.text ? ` — ${esc(f.text)}` : ''}</li>`).join('');
  return '<div class="splash" id="splash" role="status" aria-live="polite"><b>multiple</b><span>Loading market data…</span></div>'
    + `<div class="seo-static" id="seo-static"><nav aria-label="Primary">${nav}</nav><h1>${esc(page.h1 || page.title)}</h1><p>${esc(page.intro || page.description)}</p>${list ? `<ul>${list}</ul>` : ''}`
    + '<noscript><p>multiple needs JavaScript to show live market data.</p></noscript></div>';
}

export function pageHtml(template, page, pages, assets) {
  return template
    .replace('/*HEAD*/', headHtml(page, assets))
    .replace('/*CSS*/', `<link rel="stylesheet" href="/assets/${assets.css}">`)
    .replace('/*SHELL*/', shellHtml(page, pages))
    .replace('/*SCRIPTS*/', `<script src="/assets/${assets.js}" defer></script>`);
}

// pages: the indexable addresses (default: the real site). clientOnly: private pages, one file each, never indexed.
export function build({ out, pages, clientOnly, accountsUrl } = {}) {
  const custom = Boolean(pages);
  pages = pages || PAGES;
  clientOnly = clientOnly || (custom ? [] : CLIENT_ONLY);
  const dest = path.resolve(out || path.join(HERE, 'dist'));
  mkdirSync(dest, { recursive: true });
  rmSync(path.join(dest, 'assets'), { recursive: true, force: true });
  mkdirSync(path.join(dest, 'assets', 'fonts'), { recursive: true });

  const js = bundleJs({ accountsUrl });
  const css = bundleCss();
  const assets = { js: `app.${sha(js)}.js`, css: `app.${sha(css)}.css` };
  writeFileSync(path.join(dest, 'assets', assets.js), js);
  writeFileSync(path.join(dest, 'assets', assets.css), css);
  for (const f of [...FONTS, 'OFL.txt']) cpSync(path.join(HERE, 'fonts', f), path.join(dest, 'assets', 'fonts', f));

  // The repository's public files (icons, robots, social image, manifest) keep their addresses.
  const publicDir = path.join(ROOT, 'public');
  // Files that belonged to the older Meridian app (the compass logos and its cursor effect) are not published with Multiple.
  const OLD_APP_FILES = new Set(['index.html', 'spotlight.js', 'Meridian-Logo-Compass.jpg', 'meridian-logo-dark.jpg', 'rpr-logo-dark.jpg']);
  if (existsSync(publicDir)) for (const f of readdirSync(publicDir)) if (!OLD_APP_FILES.has(f)) cpSync(path.join(publicDir, f), path.join(dest, f), { recursive: true });
  writeFileSync(path.join(dest, 'favicon.svg'), read('identity', 'app-icon.svg'));

  const template = read('template.html');
  const written = [];
  for (const page of [...pages, ...clientOnly]) {
    const file = page.path === '/' ? 'index.html' : `${page.path.replace(/^\//, '')}.html`;
    mkdirSync(path.dirname(path.join(dest, file)), { recursive: true });
    writeFileSync(path.join(dest, file), pageHtml(template, page, pages, assets));
    written.push(file);
  }
  // Shown with a real 404 status by the host for any address that is not a page; the app draws the same message.
  writeFileSync(path.join(dest, '404.html'), pageHtml(template, NOT_FOUND, pages, assets));
  // What search engines and AI crawlers read. These replace the older files in public/ that described Meridian.
  writeFileSync(path.join(dest, 'sitemap.xml'), sitemapXml(pages, ORIGIN, UPDATED));
  writeFileSync(path.join(dest, 'robots.txt'), robotsTxt(ORIGIN));
  writeFileSync(path.join(dest, 'llms.txt'), llmsTxt(pages, ORIGIN));
  return { dest, assets, written, jsBytes: Buffer.byteLength(js), cssBytes: Buffer.byteLength(css) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out');
  const a = process.argv.indexOf('--accounts');
  const r = build({ out: i > 0 ? process.argv[i + 1] : undefined, accountsUrl: a > 0 ? process.argv[a + 1] : undefined });
  console.log(`built ${r.written.length} page(s) into ${r.dest}: app.js ${(r.jsBytes / 1024).toFixed(0)} KB, app.css ${(r.cssBytes / 1024).toFixed(0)} KB`);
}
