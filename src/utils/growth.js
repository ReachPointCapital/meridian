// Year-over-year change in percent, or null when it cannot be worked out (no previous figure, a previous figure of
// zero, or something that is not a number). Tables show null as a dash rather than "Infinity%" or a made-up 0%.
// A negative base is measured against its size, so a smaller loss counts as growth.
export function growthPct(current, previous) {
  if (current == null || previous == null) return null;
  const cur = Number(current);
  const prev = Number(previous);
  if (!Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}
