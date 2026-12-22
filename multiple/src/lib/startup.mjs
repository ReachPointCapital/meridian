// When to draw the first screen (see test/lib/startup.test.mjs). One slow feed must not hold the whole page: it opens
// once the essential loads are in, plus a short grace for the rest, and the stragglers are drawn when they arrive.
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export async function firstPaint(loads, essential, graceMs, wait = sleep) {
  const complete = Promise.allSettled(Object.values(loads));
  const needed = Promise.allSettled(essential.map((key) => loads[key]));
  await Promise.race([complete, needed.then(() => wait(graceMs))]);
  return { complete };
}
