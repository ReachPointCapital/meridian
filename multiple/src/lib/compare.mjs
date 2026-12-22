// The companies named in a compare address (/compare/aapl,msft): up to four, each once. Commas separate them because
// tickers carry hyphens (see test/lib/research.test.mjs).
export const COMPARE_MAX = 4;
export const compareList = (arg) => [...new Set(String(arg || '').toUpperCase().split(',').map((s) => s.trim()).filter((s) => /^[A-Z0-9][A-Z0-9.\-=]{0,11}$/.test(s)))].slice(0, COMPARE_MAX);
