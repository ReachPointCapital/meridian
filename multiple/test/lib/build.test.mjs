import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { wrapModule, bundleJs, pageHtml, build } from '../../build.mjs';

const PAGES = [
  { path: '/', nav: 'Home', key: 'home', title: 'multiple — home', description: 'Live markets in one place.', h1: 'multiple', intro: 'A free market terminal.', features: [{ label: 'Dashboard', path: '/dashboard', text: 'Indices and movers' }] },
  { path: '/dashboard', nav: 'Dashboard', key: 'dashboard', title: 'Dashboard <b>', description: 'Indices & movers', h1: 'Dashboard', intro: 'Live.' },
  { path: '/login', key: 'login', title: 'Sign in', description: 'Sign in', indexable: false },
];

test('a module with import and export becomes a scope that hands back what it exports', () => {
  const code = "import { x } from './other.mjs';\nconst hidden = 2;\nexport const a = hidden + 1;\nexport function twice(n) { return n * 2; }\nexport async function later() { return 1; }\n";
  const wrapped = wrapModule(code);
  assert.doesNotMatch(wrapped, /^import|^export/m);
  const scope = new Function(`${wrapped}\nreturn { a, twice, later, hidden: typeof hidden };`)();
  assert.equal(scope.a, 3);
  assert.equal(scope.twice(4), 8);
  assert.equal(scope.hidden, 'undefined'); // private names stay private
});

test('the app bundle is one valid script with no module syntax and no unreplaced markers', () => {
  const js = bundleJs();
  assert.doesNotThrow(() => new vm.Script(js));
  assert.doesNotMatch(js, /^(import|export)\s/m);
  for (const marker of ['/*SIGNATURE*/', '/*MARK*/', '/*MARKLIGHT*/']) assert.ok(!js.includes(marker), marker);
  assert.match(js, /startLive\(runApp\)/);
});

test('a page gets its own title, description, address, robots rule, script and readable text', () => {
  const template = readFileSync(new URL('../../template.html', import.meta.url), 'utf8');
  const html = pageHtml(template, PAGES[1], PAGES, { js: 'app.abc.js', css: 'app.def.css' });
  for (const marker of ['/*HEAD*/', '/*CSS*/', '/*SHELL*/', '/*SCRIPTS*/']) assert.ok(!html.includes(marker), marker);
  assert.match(html, /<title>Dashboard &lt;b&gt;<\/title>/); // page text is escaped
  assert.match(html, /<link rel="canonical" href="https:\/\/multiple\.reachpointcapital\.com\/dashboard">/);
  assert.match(html, /<meta name="robots" content="index, follow/);
  assert.match(html, /<script src="\/assets\/app\.abc\.js" defer><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="\/assets\/app\.def\.css">/);
  assert.match(html, /<h1>Dashboard<\/h1>/);
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /<script>[^<]/); // no inline script: the page policy blocks it
});

test('the home page tells search engines what the app is and who makes it; other pages do not repeat it', () => {
  const template = readFileSync(new URL('../../template.html', import.meta.url), 'utf8');
  const assets = { js: 'app.abc.js', css: 'app.def.css' };
  const found = pageHtml(template, PAGES[0], PAGES, assets).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(found, 'structured data on the home page');
  const data = JSON.parse(found[1]);
  assert.equal(data['@type'], 'WebApplication');
  assert.equal(data.name, 'multiple');
  assert.equal(data.alternateName, 'Meridian');
  assert.equal(data.url, 'https://multiple.reachpointcapital.com/');
  assert.equal(data.publisher.name, 'Reach Point Capital');
  assert.doesNotMatch(pageHtml(template, PAGES[1], PAGES, assets), /ld\+json/);
});

test('client-only pages (sign-in) are kept out of search results', () => {
  const template = readFileSync(new URL('../../template.html', import.meta.url), 'utf8');
  const html = pageHtml(template, PAGES[2], PAGES, { js: 'a.js', css: 'a.css' });
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(html, /<a href="\/login">/); // and are not in the crawlable menu
});

test('building writes every page, hashed assets and fonts into the folder', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'multiple-build-'));
  const r = build({ out, pages: PAGES });
  assert.deepEqual(r.written.sort(), ['dashboard.html', 'index.html', 'login.html']);
  assert.match(r.assets.js, /^app\.[0-9a-f]{10}\.js$/);
  assert.match(r.assets.css, /^app\.[0-9a-f]{10}\.css$/);
  const assets = readdirSync(path.join(out, 'assets'));
  assert.ok(assets.includes(r.assets.js) && assets.includes(r.assets.css) && assets.includes('fonts'));
  assert.ok(existsSync(path.join(out, 'assets', 'fonts', 'DM-Sans-500.ttf')));
  assert.ok(readFileSync(path.join(out, 'index.html'), 'utf8').includes(r.assets.js));
  // building again leaves exactly one copy of each asset
  build({ out, pages: PAGES });
  assert.equal(readdirSync(path.join(out, 'assets')).filter((f) => f.endsWith('.js')).length, 1);
});

test('the sitemap lists indexable pages only, once each, with absolute addresses', async () => {
  const { sitemapXml } = await import('../../site.mjs');
  const xml = sitemapXml(PAGES, 'https://example.test', '2026-12-21');
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<loc>https:\/\/example\.test\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/example\.test\/dashboard<\/loc>/);
  assert.doesNotMatch(xml, /login/); // client-only pages stay out
  assert.equal((xml.match(/<url>/g) || []).length, 2);
  assert.match(xml, /<lastmod>2026-12-21<\/lastmod>/);
});

test('robots.txt points at the sitemap and keeps crawlers off the API and personal pages', async () => {
  const { robotsTxt } = await import('../../site.mjs');
  const txt = robotsTxt('https://example.test');
  assert.match(txt, /^User-agent: \*/m);
  assert.match(txt, /^Disallow: \/api\//m);
  assert.match(txt, /^Disallow: \/watchlist/m);
  assert.match(txt, /^Disallow: \/portfolio/m);
  assert.match(txt, /^Sitemap: https:\/\/example\.test\/sitemap\.xml$/m);
});

test('the real site list covers every route in the app and none of the private ones is indexable', async () => {
  const { PAGES: SITE, CLIENT_ONLY } = await import('../../site.mjs');
  const paths = SITE.map((p) => p.path);
  for (const p of ['/', '/dashboard', '/macro', '/news', '/earnings', '/screener', '/analysis', '/models', '/options', '/disclaimer']) assert.ok(paths.includes(p), p);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of SITE) { assert.ok(p.title && p.description && p.h1, p.path); assert.ok(p.title.length <= 70, `title too long: ${p.path}`); assert.ok(p.description.length <= 170, `description too long: ${p.path}`); }
  for (const c of CLIENT_ONLY) assert.ok(!paths.includes(c.path), c.path);
  assert.ok(CLIENT_ONLY.some((c) => c.path === '/watchlist') && CLIENT_ONLY.some((c) => c.path === '/portfolio'));
});

test('no page promises performance, an index it does not carry, or investment advice', async () => {
  const { PAGES: SITE, CLIENT_ONLY } = await import('../../site.mjs');
  const text = JSON.stringify([...SITE, ...CLIENT_ONLY]);
  assert.doesNotMatch(text, /S&P 500|S&amp;P 500|institutional|hedge fund|real-time|guarantee|beat the market|outperform|returns of/i);
});

test('building also writes the sitemap, robots, the not-found page and the private pages', () => {
  const out = mkdtempSync(path.join(tmpdir(), 'multiple-site-'));
  const r = build({ out });
  for (const f of ['index.html', 'dashboard.html', 'analysis.html', 'disclaimer.html', 'watchlist.html', 'portfolio.html', '404.html', 'sitemap.xml', 'robots.txt']) assert.ok(r.written.includes(f) || existsSync(path.join(out, f)), f);
  assert.match(readFileSync(path.join(out, 'watchlist.html'), 'utf8'), /<meta name="robots" content="noindex, nofollow">/);
  assert.match(readFileSync(path.join(out, '404.html'), 'utf8'), /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(readFileSync(path.join(out, 'sitemap.xml'), 'utf8'), /watchlist|portfolio|404/);
  assert.match(readFileSync(path.join(out, 'robots.txt'), 'utf8'), /Sitemap: https:\/\/multiple\.reachpointcapital\.com\/sitemap\.xml/);
  assert.match(readFileSync(path.join(out, 'dashboard.html'), 'utf8'), /<h1>[^<]+<\/h1>/);
});

test('a test build can point the account service at another address; the real build never does', () => {
  const real = bundleJs();
  assert.match(real, /https:\/\/reachpointcapital\.com\/tranche/);
  const test = bundleJs({ accountsUrl: '/tranche' });
  assert.doesNotMatch(test, /https:\/\/reachpointcapital\.com\/tranche/);
  assert.match(test, /ACCOUNTS_URL = '\/tranche'/);
});

test('the app keeps each page’s own title after it starts, not a shorter one', async () => {
  const { PAGES: SITE } = await import('../../site.mjs');
  const js = bundleJs();
  assert.match(js, /const PAGE_TITLES = \{/);
  for (const page of SITE) assert.ok(js.includes(JSON.stringify(page.title)), page.path);
});

test('page copy only promises what that page shows', async () => {
  const { PAGES: SITE } = await import('../../site.mjs');
  const text = (path) => { const p = SITE.find((x) => x.path === path); return [p.title, p.description, p.intro].join(' ').toLowerCase(); };
  for (const word of ['mover', 'sector', 'largest compan']) assert.ok(!text('/dashboard').includes(word), '/dashboard: ' + word);
  assert.ok(!text('/macro').includes('money supply'));
});
