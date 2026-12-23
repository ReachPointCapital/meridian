#!/usr/bin/env node
// Local server for trying the built app against the real API code.   node multiple/dev-server.mjs [--port 4173] [--dir multiple/dist]
// Pages come from the build folder; /api/<name> runs the real handler in api/<name>.js, so what you see is what Vercel will serve.
import http from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const PORT = Number(arg('port', 4173));
const DIR = path.resolve(arg('dir', path.join(HERE, 'dist')));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml' };

// --mock-accounts [AAPL,TM]: a stand-in for the shared account service at /tranche and the sign-in page at /access/, for
// trying sign-in locally. Opening /access/ signs in a test person; the optional list is the watchlist already "saved" for them.
const MOCK = process.argv.includes('--mock-accounts');
const MOCK_ARG = process.argv[process.argv.indexOf('--mock-accounts') + 1];
const mock = { saved: MOCK_ARG && !MOCK_ARG.startsWith('--') ? MOCK_ARG.split(',') : null, log: [] };
const MOCK_ME = { id: 'u-mock', name: 'Test Person', email: 'test@example.test', csrf: 'csrf-mock' };
async function mockAccounts(req, res, url) {
  const signedIn = /(^|; )mock_session=1/.test(req.headers.cookie || '');
  const send = (code, body, headers = {}) => { res.statusCode = code; for (const [k, v] of Object.entries(headers)) res.setHeader(k, v); if (body !== undefined) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); } else res.end(); };
  const route = url.pathname.replace('/tranche', '');
  let body = ''; for await (const c of req) body += c;
  mock.log.push({ method: req.method, route, csrf: req.headers['x-tranche-csrf'] || null, body: body || null });
  if (route === '/_log') return send(200, mock.log);
  if (route === '/access/') return send(302, undefined, { Location: url.searchParams.get('return') || '/', 'Set-Cookie': 'mock_session=1; Path=/' });
  if (!signedIn) return send(401, { error: 'not signed in' });
  if (route === '/api/me' && req.method === 'GET') return send(200, MOCK_ME);
  if (route === '/api/me' && req.method === 'DELETE') return send(200, {}, { 'Set-Cookie': 'mock_session=; Path=/; Max-Age=0' });
  if (route === '/api/auth/logout') return send(200, {}, { 'Set-Cookie': 'mock_session=; Path=/; Max-Age=0' });
  if (route === '/api/me/export') return send(200, { exported: true });
  if (route === '/api/me/apps/meridian/watchlist') {
    if (req.method === 'GET') return send(200, { data: mock.saved });
    if (req.headers['x-tranche-csrf'] !== MOCK_ME.csrf) return send(403, { error: 'csrf' });
    mock.saved = JSON.parse(body || '{}').tickers || null; return send(200, {});
  }
  return send(404, { error: 'not found' });
}

const CONFIG = JSON.parse(readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
// vercel.json sources are path patterns: /name, /name/:param (one segment), /name/(.*) (the rest).
function matchSource(source, pathname) {
  const re = new RegExp('^' + source.replace(/:[A-Za-z]+/g, '[^/]+').replace(/\(\.\*\)/g, '.*') + '$');
  return re.test(pathname);
}

async function runApi(name, url, req, res) {
  const file = path.join(ROOT, 'api', `${name}.js`);
  if (!/^[a-z-]+$/.test(name) || !existsSync(file)) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"Not found"}'); }
  req.query = Object.fromEntries(url.searchParams);
  // FAIL=market,dashboard:macro makes those endpoints answer 503 (a whole endpoint, or one `type` of it), to see how a page copes with a feed that is down.
  const failing = (process.env.FAIL || '').split(',').filter(Boolean);
  if (failing.some((f) => { const [n, t] = f.split(':'); return n === name && (!t || t === url.searchParams.get('type')); })) { res.statusCode = 503; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"Injected failure"}'); }
  if (process.env.API_LOG) console.log(new Date().toISOString().slice(11, 23), req.method, name, url.search.slice(0, 90));
  res.status =(code) => { res.statusCode = code; return res; };
  res.json = (body) => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); };
  try { await require(file)(req, res); } catch (e) { if (!res.headersSent) { res.statusCode = 500; res.end(JSON.stringify({ error: 'Server error' })); } console.error(`api/${name}:`, e.message); }
}

function sendFile(res, file, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
  res.end(readFileSync(file));
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (MOCK && (url.pathname.startsWith('/tranche/') || url.pathname === '/access/')) return mockAccounts(req, res, url);
  if (url.pathname.startsWith('/api/')) return runApi(url.pathname.slice(5).replace(/\/$/, ''), url, req, res);
  const clean = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  const candidates = [path.join(DIR, clean), path.join(DIR, `${clean}.html`), path.join(DIR, clean, 'index.html')];
  const hit = candidates.find((c) => c.startsWith(DIR) && existsSync(c) && statSync(c).isFile());
  if (hit) return sendFile(res, hit);
  // Redirects and rewrites come from vercel.json, as they do on Vercel: an old address moves, a company page serves its tool's page.
  // Rules with a `has` condition (the old address moving to the new one) depend on the host, so they do not apply locally.
  const rule = (list) => (list || []).map((r) => ({ r, m: !r.has && matchSource(r.source, url.pathname) })).find((x) => x.m);
  const moved = rule(CONFIG.redirects);
  if (moved) { res.statusCode = moved.r.permanent ? 308 : 307; res.setHeader('Location', moved.r.destination); return res.end(); }
  const rewritten = rule(CONFIG.rewrites);
  if (rewritten) { const page = path.join(DIR, `${rewritten.r.destination.replace(/^\//, '')}.html`); if (existsSync(page)) return sendFile(res, page); }
  // Anything else is not a page: the real 404 page with a 404 status.
  return sendFile(res, path.join(DIR, '404.html'), 404);
}).listen(PORT, () => console.log(`multiple dev server: http://localhost:${PORT}  (pages from ${DIR}, API from ${path.join(ROOT, 'api')})`));
