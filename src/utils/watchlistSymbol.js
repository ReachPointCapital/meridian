// Checks a symbol typed into the watchlist before it is added: its shape first, then whether the quote feed knows it.

// Letters, digits and the punctuation real symbols use (BRK.B, BTC-USD, ^GSPC, EURUSD=X); at most 15 characters.
const SHAPE = /^[A-Z0-9^][A-Z0-9.\-=^]{0,14}$/;

// The symbol as it will be stored, or null when it is empty or cannot be a symbol.
export function normalizeSymbol(text) {
  if (typeof text !== 'string') return null;
  const sym = text.trim().toUpperCase();
  return SHAPE.test(sym) ? sym : null;
}

// Resolves { ok: true, symbol } for a symbol the feed has a price for, otherwise { ok: false, reason }:
//   'invalid'     it cannot be a symbol (the feed is not asked)
//   'unknown'     the feed has no such symbol (a 404, an empty answer, or no price)
//   'unavailable' the feed could not be reached or failed, so nothing is known about the symbol
// `fetchQuotes(symbols)` is services/fmp's getQuotes.
export async function checkSymbol(text, fetchQuotes) {
  const sym = normalizeSymbol(text);
  if (!sym) return { ok: false, reason: 'invalid' };
  let rows;
  try {
    rows = await fetchQuotes([sym]);
  } catch (err) {
    return { ok: false, reason: /\b404\b/.test(String(err && err.message)) ? 'unknown' : 'unavailable' };
  }
  const row = Array.isArray(rows) ? rows.find((r) => r && String(r.symbol).toUpperCase() === sym) : null;
  if (!row || row.price == null || !Number.isFinite(Number(row.price))) return { ok: false, reason: 'unknown' };
  return { ok: true, symbol: String(row.symbol).toUpperCase() };
}
