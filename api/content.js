const { getCached, setCached } = require('./_cache');
const { yahooNews, yahooGeneralNews } = require('./_yahoo');
const { fetchPublic, UrlNotAllowedError } = require('./_safeFetch');
const { extractArticle } = require('./_article');
const { withApi, createRateLimiter, clientIp, redactUrl } = require('./_api');

// The shared per-endpoint limit is generous because news is polled; the article reader does real work per call, so it
// gets its own, tighter, per-client limit (per instance; see docs/backend.md for a Firewall rule that is global).
const articleLimiter = createRateLimiter({ limit: 20, windowMs: 60000 });

function tooManyRequests(limiter, req, res) {
  const verdict = limiter(clientIp(req));
  if (verdict.ok) return false;
  res.setHeader('Retry-After', String(verdict.retryAfter));
  res.status(429).json({ error: 'Too many requests' });
  return true;
}

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
};

// ── news ──
async function news(req, res) {
  const { symbol } = req.query;
  const cacheKey = symbol ? `news_${symbol}` : 'news_general';
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }
  const data = symbol ? await yahooNews(symbol) : await yahooGeneralNews();
  if (data.length === 0) {
    res.setHeader('Cache-Control', 'no-store'); // do not pin an empty answer
    return res.json([]);
  }
  setCached(cacheKey, data, 300);
  res.setHeader('X-Cache', 'MISS');
  res.setHeader('X-Source', 'yahoo');
  return res.json(data);
}

// ── article ── (fetches a page for a visitor, so it only talks to public hosts: see _safeFetch.js)
async function article(req, res) {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'URL required' });
  const cacheKey = `article_${url}`;
  const cached = getCached(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }
  if (tooManyRequests(articleLimiter, req, res)) return undefined;

  let page;
  try {
    page = await fetchPublic(url, { headers: BROWSER_HEADERS });
  } catch (e) {
    if (e instanceof UrlNotAllowedError) return res.status(400).json({ error: 'That address cannot be fetched' });
    console.error('Article fetch failed:', redactUrl(e.message));
    return res.status(502).json({ error: 'Failed to fetch article' });
  }
  const data = extractArticle(page.text, page.url);
  setCached(cacheKey, data, 3600);
  res.setHeader('X-Cache', 'MISS');
  return res.json(data);
}

async function handler(req, res) {
  const { type } = req.query;
  if (type === 'news') return news(req, res);
  if (type === 'article') return article(req, res);
  return res.status(400).json({ error: 'Invalid type. Expected: news, article' });
}

const CACHE = {
  news: { sMaxAge: 300, swr: 600 },
  article: { sMaxAge: 3600, swr: 86400 },
};

module.exports = withApi(handler, { name: 'content', cache: (query) => (Object.hasOwn(CACHE, query.type) ? CACHE[query.type] : null) });
