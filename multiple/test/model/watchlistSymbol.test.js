import { normalizeSymbol, checkSymbol } from '../../src/vendor/watchlistSymbol';

// The watchlist accepted anything typed into it ("ZZZZZZZ" sat there with a dash for every number). A symbol is now
// checked for shape and then looked up before it is added, and the person is told why when it is refused.

describe('normalizeSymbol', () => {
  test('trims and upper-cases', () => {
    expect(normalizeSymbol('  aapl ')).toBe('AAPL');
  });

  test('keeps the punctuation real symbols use', () => {
    expect(normalizeSymbol('btc-usd')).toBe('BTC-USD');
    expect(normalizeSymbol('brk.b')).toBe('BRK.B');
    expect(normalizeSymbol('^gspc')).toBe('^GSPC');
    expect(normalizeSymbol('eurusd=x')).toBe('EURUSD=X');
  });

  test('refuses empty, spaced, overlong and markup-like text', () => {
    expect(normalizeSymbol('')).toBeNull();
    expect(normalizeSymbol('   ')).toBeNull();
    expect(normalizeSymbol('two words')).toBeNull();
    expect(normalizeSymbol('A'.repeat(20))).toBeNull();
    expect(normalizeSymbol('<script>')).toBeNull();
    expect(normalizeSymbol(null)).toBeNull();
    expect(normalizeSymbol(undefined)).toBeNull();
  });
});

describe('checkSymbol', () => {
  const quote = (symbol, price = 10) => ({ symbol, price });

  test('a symbol the feed knows is ok, and the feed spelling is used', async () => {
    const fetchQuotes = jest.fn().mockResolvedValue([quote('AAPL', 336.7)]);
    await expect(checkSymbol('aapl', fetchQuotes)).resolves.toEqual({ ok: true, symbol: 'AAPL' });
    expect(fetchQuotes).toHaveBeenCalledWith(['AAPL']);
  });

  test('a badly shaped symbol is refused without asking the feed', async () => {
    const fetchQuotes = jest.fn();
    await expect(checkSymbol('two words', fetchQuotes)).resolves.toEqual({ ok: false, reason: 'invalid' });
    expect(fetchQuotes).not.toHaveBeenCalled();
  });

  test('a 404 from the feed means the symbol does not exist', async () => {
    const fetchQuotes = jest.fn().mockRejectedValue(new Error('API error: 404'));
    await expect(checkSymbol('ZZZZZZZ', fetchQuotes)).resolves.toEqual({ ok: false, reason: 'unknown' });
  });

  test('an empty answer, a different symbol, or no price all mean unknown', async () => {
    await expect(checkSymbol('ZZZZ', jest.fn().mockResolvedValue([]))).resolves.toEqual({ ok: false, reason: 'unknown' });
    await expect(checkSymbol('ZZZZ', jest.fn().mockResolvedValue([quote('AAPL')]))).resolves.toEqual({ ok: false, reason: 'unknown' });
    await expect(checkSymbol('ZZZZ', jest.fn().mockResolvedValue([{ symbol: 'ZZZZ', price: null }]))).resolves.toEqual({ ok: false, reason: 'unknown' });
  });

  test('a feed outage is not blamed on the symbol', async () => {
    await expect(checkSymbol('AAPL', jest.fn().mockRejectedValue(new TypeError('Failed to fetch')))).resolves.toEqual({ ok: false, reason: 'unavailable' });
    await expect(checkSymbol('AAPL', jest.fn().mockRejectedValue(new Error('API error: 500')))).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
