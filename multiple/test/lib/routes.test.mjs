import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseModelArg } from '../../src/lib/routes.mjs';

const TOOLS = ['master', 'dcf', 'eps', 'lbo', 'comps', 'stmt', 'ma'];

test('a models address is a tool and a ticker, or just a ticker, or nothing', () => {
  assert.deepEqual(parseModelArg('dcf-aapl', TOOLS), { tool: 'dcf', sym: 'AAPL' });
  assert.deepEqual(parseModelArg('aapl', TOOLS), { tool: null, sym: 'AAPL' });
  assert.deepEqual(parseModelArg('', TOOLS), { tool: null, sym: '' });
  assert.deepEqual(parseModelArg(undefined, TOOLS), { tool: null, sym: '' });
  assert.deepEqual(parseModelArg('lbo', TOOLS), { tool: 'lbo', sym: '' });
});

test('a ticker that contains a hyphen keeps all of it', () => {
  assert.deepEqual(parseModelArg('lbo-btc-usd', TOOLS), { tool: 'lbo', sym: 'BTC-USD' });
  assert.deepEqual(parseModelArg('btc-usd', TOOLS), { tool: null, sym: 'BTC-USD' });
  assert.deepEqual(parseModelArg('master-brk-b', TOOLS), { tool: 'master', sym: 'BRK-B' });
});

test('text that happens to start like a tool name only counts when it is exactly one', () => {
  assert.deepEqual(parseModelArg('dcfx-aapl', TOOLS), { tool: null, sym: 'DCFX-AAPL' });
  assert.deepEqual(parseModelArg('--dcf--aapl--', TOOLS), { tool: 'dcf', sym: 'AAPL' });
});
