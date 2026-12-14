// The Analysis page's overall signal: which indicators lean bullish or bearish, and the verdict.
//
// Every indicator that had data counts as checked, so bullish + bearish + neutral = checked. (The page used to divide
// by the number of signals that fired, which read like a score out of 2 under a NEUTRAL verdict.)

const hasValue = (v) => v != null && Number.isFinite(Number(v));

// technicals = { rsi, cross, macd, volume } from utils/technicals.js; valuation is the 1 to 5 score.
export function summarizeSignals(technicals, valuation) {
  const { rsi, cross, macd, volume } = technicals;
  const signals = [];
  let evaluated = 0;

  if (hasValue(rsi.value)) evaluated += 1;
  if (rsi.label === 'Oversold') signals.push({ type: 'bullish', label: 'RSI Oversold' });
  if (rsi.label === 'Overbought') signals.push({ type: 'bearish', label: 'RSI Overbought' });

  if (hasValue(cross.sma50) && hasValue(cross.sma200)) evaluated += 1;
  if (cross.signal === 'Golden Cross') signals.push({ type: 'bullish', label: 'Golden Cross' });
  if (cross.signal === 'Death Cross') signals.push({ type: 'bearish', label: 'Death Cross' });

  if (hasValue(macd.macd)) evaluated += 1;
  if (macd.label === 'Bullish') signals.push({ type: 'bullish', label: 'MACD Bullish' });
  if (macd.label === 'Bearish') signals.push({ type: 'bearish', label: 'MACD Bearish' });

  if (hasValue(volume.ratio)) evaluated += 1;
  if (volume.label === 'Above Average') signals.push({ type: 'bullish', label: 'Volume Above Avg' });
  if (volume.label === 'Below Average') signals.push({ type: 'bearish', label: 'Volume Below Avg' });

  if (hasValue(valuation)) evaluated += 1;
  if (valuation >= 3.5) signals.push({ type: 'bullish', label: 'Undervalued' });
  else if (valuation <= 2) signals.push({ type: 'bearish', label: 'Overvalued' });

  const bullish = signals.filter((s) => s.type === 'bullish').length;
  const bearish = signals.filter((s) => s.type === 'bearish').length;

  let overall = 'NEUTRAL';
  if (bullish > bearish && bullish >= 3) overall = 'BULLISH';
  else if (bearish > bullish && bearish >= 3) overall = 'BEARISH';

  return { signals, bullish, bearish, neutral: Math.max(0, evaluated - bullish - bearish), evaluated, overall };
}

// "0 bullish · 2 bearish · 3 neutral"
export const signalCountsText = ({ bullish, bearish, neutral }) =>
  `${bullish} bullish · ${bearish} bearish · ${neutral} neutral`;
