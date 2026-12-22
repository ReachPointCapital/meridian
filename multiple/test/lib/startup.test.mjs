import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstPaint } from '../../src/lib/startup.mjs';

const never = () => new Promise(() => {});
const later = (ms) => new Promise((r) => setTimeout(r, ms));

test('the page opens a short grace after the essential loads, whatever else is still running', async () => {
  let graced = 0;
  const wait = (ms) => { graced = ms; return Promise.resolve(); };
  const { complete } = await firstPaint({ quotes: Promise.resolve(), calendar: never() }, ['quotes'], 1500, wait);
  assert.equal(graced, 1500);
  assert.ok(complete instanceof Promise);
});

test('it does not wait out the grace when everything has arrived, and waits for a slow essential', async () => {
  await firstPaint({ quotes: Promise.resolve(), news: Promise.resolve() }, ['quotes'], 60000, never);
  let arrived = false;
  await firstPaint({ quotes: later(20).then(() => { arrived = true; }), news: never() }, ['quotes'], 0, () => Promise.resolve());
  assert.ok(arrived);
});

test('a failed load counts as finished', async () => {
  await firstPaint({ quotes: Promise.reject(new Error('down')) }, ['quotes'], 60000, never);
});
