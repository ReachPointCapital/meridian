import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStoryIndex, readSaved, isSaved, toggleSaved } from '../../src/lib/stories.mjs';

const story = (title, extra = {}) => ({ title, site: 'Reuters', publishedDate: '2026-12-21T10:00:00Z', url: `https://x/${title}`, ...extra });

test('a headline that arrives after start-up can still be opened', () => {
  const index = createStoryIndex([story('first')]);
  const later = story('loaded with a company page');
  const at = index.add(later);
  assert.equal(at, 1);
  assert.equal(index.get(at), later);
  assert.equal(index.add(story('first')), 0); // the same headline keeps its place
  assert.equal(index.add({}), -1);
});

test('a saved headline keeps everything needed to show it after the feed has moved on', () => {
  const saved = toggleSaved([], story('keep me'));
  assert.ok(isSaved(saved, 'keep me'));
  assert.equal(readSaved(saved, () => undefined)[0].url, 'https://x/keep me');
  assert.deepEqual(toggleSaved(saved, story('keep me')), []);
});

test('headlines saved as bare titles by the earlier version still show when the feed has them', () => {
  const found = story('old style');
  assert.deepEqual(readSaved(['old style', 'gone', 7, null], (t) => (t === 'old style' ? found : undefined)), [found]);
  assert.ok(isSaved(['old style'], 'old style'));
  assert.deepEqual(toggleSaved(['old style', 'other'], found), ['other']);
  assert.deepEqual(readSaved('not a list', () => undefined), []);
});
