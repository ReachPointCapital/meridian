import { summarizeSignals, signalCountsText } from './signalSummary';

// The Analysis page said "NEUTRAL, 0/2 bullish, 2/2 bearish": the "/2" was how many signals happened to fire, not how
// many indicators were checked, so it read like a score out of 2 that contradicted the NEUTRAL verdict. The summary now
// counts every indicator that had data: bullish, bearish and neutral add up to the number checked.

const tech = (over = {}) => ({
  rsi: { value: 50, label: 'Neutral' },
  cross: { signal: 'Neutral', sma50: 100, sma200: 100 },
  macd: { macd: 1, signal: 1, histogram: 0, label: 'Bullish' },
  volume: { ratio: 1, label: 'Normal' },
  ...over,
});

test('two bearish signals out of five checked is neutral overall, with the other three counted as neutral', () => {
  const s = summarizeSignals(tech({
    cross: { signal: 'Death Cross', sma50: 90, sma200: 100 },
    macd: { macd: -1, signal: 0, histogram: -1, label: 'Bearish' },
  }), 3);
  expect(s).toMatchObject({ bullish: 0, bearish: 2, neutral: 3, evaluated: 5, overall: 'NEUTRAL' });
  expect(s.signals.map((x) => x.label)).toEqual(['Death Cross', 'MACD Bearish']);
});

test('three bullish signals and more bullish than bearish is bullish', () => {
  const s = summarizeSignals(tech({
    rsi: { value: 25, label: 'Oversold' },
    cross: { signal: 'Golden Cross', sma50: 110, sma200: 100 },
    macd: { macd: 1, signal: 0, histogram: 1, label: 'Bullish' },
  }), 3);
  expect(s).toMatchObject({ bullish: 3, bearish: 0, overall: 'BULLISH' });
});

test('three bearish signals and more bearish than bullish is bearish', () => {
  const s = summarizeSignals(tech({
    rsi: { value: 80, label: 'Overbought' },
    cross: { signal: 'Death Cross', sma50: 90, sma200: 100 },
    macd: { macd: -1, signal: 0, histogram: -1, label: 'Bearish' },
  }), 3);
  expect(s).toMatchObject({ bullish: 0, bearish: 3, overall: 'BEARISH' });
});

test('volume and valuation count too, in the order the signal chips are shown', () => {
  const s = summarizeSignals(tech({ volume: { ratio: 1.5, label: 'Above Average' } }), 4);
  expect(s.signals.map((x) => x.label)).toEqual(['MACD Bullish', 'Volume Above Avg', 'Undervalued']);
  expect(summarizeSignals(tech({ volume: { ratio: 0.5, label: 'Below Average' } }), 1.5).signals.map((x) => x.label))
    .toEqual(['MACD Bullish', 'Volume Below Avg', 'Overvalued']);
});

test('an indicator with no data is not counted as checked', () => {
  const s = summarizeSignals(tech({
    rsi: { value: null, label: 'Neutral' },
    cross: { signal: 'Neutral', sma50: null, sma200: null },
    volume: { ratio: null, label: 'Normal' },
  }), NaN);
  expect(s.evaluated).toBe(1); // only MACD had data
  expect(s.bullish + s.bearish + s.neutral).toBe(s.evaluated);
});

test('counts always add up to the number checked', () => {
  for (const valuation of [1, 2, 2.5, 3.5, 5]) {
    const s = summarizeSignals(tech({ rsi: { value: 80, label: 'Overbought' } }), valuation);
    expect(s.bullish + s.bearish + s.neutral).toBe(s.evaluated);
  }
});

test('the line under the verdict reads as plain counts, not a fraction', () => {
  expect(signalCountsText({ bullish: 0, bearish: 2, neutral: 3 })).toBe('0 bullish · 2 bearish · 3 neutral');
});
