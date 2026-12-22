// What the site says about itself: one entry per address, the private pages, and the files search engines read
// (sitemap.xml, robots.txt, llms.txt). build.mjs writes a page for each entry; the tests keep the wording honest
// (no performance claims, no index the app does not carry, no "real-time").
export const ORIGIN = 'https://meridian.reachpointcapital.com';
// The date the text of these pages last changed; it feeds the sitemap's lastmod. Change it when the copy below changes.
export const UPDATED = '2026-12-21';

const feature = (label, path, text) => ({ label, path, text });

export const PAGES = [
  {
    path: '/', nav: 'Home', key: 'home',
    title: 'multiple — a free market terminal by Reach Point Research',
    description: 'Market overview, company research, valuation models, a screener and an options pricer in one free workspace. Formerly Meridian.',
    h1: 'multiple',
    intro: 'A free market terminal by Reach Point Research, formerly Meridian. Follow the markets, research any listed company and test your own assumptions in valuation models.',
    features: [
      feature('Global markets', '/dashboard', 'world indices, rates, commodities, currencies and crypto'),
      feature('Company research', '/analysis', 'price history, financial statements and analyst views'),
      feature('Valuation models', '/models', 'DCF, LBO, comparable companies and scenarios'),
      feature('Earnings calendar', '/earnings', 'upcoming reports and past results'),
      feature('Screener', '/screener', 'gainers, losers, most active and most shorted'),
      feature('Options pricer', '/options', 'Black-Scholes prices and Greeks'),
    ],
  },
  {
    path: '/dashboard', nav: 'Dashboard', key: 'dashboard',
    title: 'Global markets — indices, rates, commodities and currencies | multiple',
    description: 'World indices, rates, commodities, currencies and crypto with performance charts, the Treasury yield curve and the economic calendar. Free to use.',
    h1: 'Global markets',
    intro: 'World indices, Treasury yields, currencies, commodities and crypto, compared over a month to five years.',
  },
  {
    path: '/macro', nav: 'Macro', key: 'macro',
    title: 'Macro — yield curve, central banks and economic releases | multiple',
    description: 'The Treasury yield curve, central bank policy rates, the economic calendar and recent data releases in one place.',
    h1: 'Macro',
    intro: 'Rates, central banks, new listings and the latest economic releases.',
  },
  {
    path: '/news', nav: 'News', key: 'news',
    title: 'Market news — headlines by company and topic | multiple',
    description: 'Recent market headlines, with links to the publisher, and news for any company you search.',
    h1: 'Market news',
    intro: 'Recent headlines from independent publishers. Open a story to read it at its source.',
  },
  {
    path: '/earnings', nav: 'Earnings', key: 'earnings',
    title: 'Earnings calendar — reports, estimates and past results | multiple',
    description: 'Upcoming earnings reports with consensus estimates, plus each company’s last four quarters against what was expected.',
    h1: 'Earnings calendar',
    intro: 'Who reports this week and next, what analysts expect, and how recent quarters compared.',
  },
  {
    path: '/screener', nav: 'Screener', key: 'screener',
    title: 'Stock screener — filter by size, price and daily change | multiple',
    description: 'Filter the day’s gainers, losers, most active and most shorted stocks by market capitalisation, price and daily change.',
    h1: 'Stock screener',
    intro: 'Start from a list, then narrow it by size, price and move.',
  },
  {
    path: '/analysis', nav: 'Analysis', key: 'analysis',
    title: 'Company research — price, financials and analyst views | multiple',
    description: 'Research any listed stock or ETF: price history, key statistics, financial statements, earnings, analyst targets and news.',
    h1: 'Company research',
    intro: 'Search a company by name or ticker to see its price history, financial statements, earnings and what analysts expect.',
  },
  {
    path: '/models', nav: 'Models', key: 'models',
    title: 'Valuation models — DCF, LBO and scenario analysis | multiple',
    description: 'Build a DCF, LBO, EPS, comparable-company, three-statement or M&A model for a listed company and change the assumptions yourself.',
    h1: 'Valuation models',
    intro: 'Models start from a company’s reported figures and let you change every assumption. Results are illustrations that depend on what you enter.',
  },
  {
    path: '/options', nav: 'Options', key: 'options',
    title: 'Options pricer — Black-Scholes prices and Greeks | multiple',
    description: 'Price calls and puts with Black-Scholes, including dividend yield, and see delta, gamma, theta, vega and rho.',
    h1: 'Options pricer',
    intro: 'Enter a strike, expiry and volatility, or start from the company’s own recent volatility, to price an option and read its Greeks.',
  },
  {
    path: '/compare', nav: 'Compare', key: 'compare',
    title: 'Compare companies — valuation and margins | multiple',
    description: 'Put up to four companies side by side: price change over a year, market value, price to earnings, growth, margins and debt.',
    h1: 'Compare companies',
    intro: 'Choose up to four tickers to compare their valuation, growth, margins and a year of price change.',
  },
  {
    path: '/disclaimer', nav: 'Disclaimer', key: 'disclaimer',
    title: 'Disclaimer and data sources | multiple',
    description: 'multiple is for information only. It is not investment, legal or tax advice. Read how the data is sourced and how the models work.',
    h1: 'Disclaimer',
    intro: 'multiple is for information only. It is not investment, legal or tax advice, and nothing on it is an offer or a recommendation to buy or sell any security. Models are illustrations: their results depend entirely on the assumptions you enter, and past results do not predict future ones.',
  },
];

// Pages that exist for one person's own use. Each gets its own file so it loads at its address, and none is indexed.
export const CLIENT_ONLY = [
  { path: '/watchlist', key: 'watchlist', title: 'Watchlist | multiple', description: 'Your saved tickers.', h1: 'Watchlist', intro: 'Your saved tickers.', indexable: false },
  { path: '/portfolio', key: 'portfolio', title: 'Portfolio | multiple', description: 'Your holdings.', h1: 'Portfolio', intro: 'Your holdings.', indexable: false },
];

export const NOT_FOUND = {
  path: '/404', key: 'notfound', title: 'Page not found | multiple',
  description: 'That page could not be found.', h1: 'Page not found',
  intro: 'We could not find that page. Open the market overview or use the search bar.', indexable: false,
};

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sitemapXml(pages, origin = ORIGIN, lastmod) {
  const rows = pages.filter((p) => p.indexable !== false).map((p) => `  <url>\n    <loc>${xml(origin + p.path)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''}\n  </url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(origin = ORIGIN) {
  return ['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /account', ...CLIENT_ONLY.map((p) => `Disallow: ${p.path}`), `Sitemap: ${origin}/sitemap.xml`, ''].join('\n');
}

export function llmsTxt(pages = PAGES, origin = ORIGIN) {
  const home = pages.find((p) => p.key === 'home');
  return [
    '# multiple',
    '',
    `> ${home.intro} It is made by Reach Point Research, a division of Reach Point Capital LLC (Westport, Connecticut). It is free to use. It is for information only and is not investment advice.`,
    '',
    '## Pages',
    '',
    ...pages.map((p) => `- [${p.nav || p.h1}](${origin}${p.path}): ${p.description}`),
    '',
  ].join('\n');
}
