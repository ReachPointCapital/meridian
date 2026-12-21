// Address parsing that does not depend on the page. A models address is /models/<tool>-<TICKER>, or just /models/<TICKER>.
// A ticker may itself contain a hyphen (BTC-USD, BRK-B), so only a leading word that is exactly a tool name is a tool;
// everything after it is the ticker.
export function parseModelArg(arg, tools) {
  const parts = String(arg || '').toLowerCase().split('-').filter(Boolean);
  const tool = parts.length && tools.includes(parts[0]) ? parts.shift() : null;
  return { tool, sym: parts.join('-').toUpperCase() };
}
