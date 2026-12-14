import { growthPct } from './growth';

// The 3-Statement income table divided by the prior year's revenue with no guard, so a year whose predecessor
// had no revenue on file showed "Infinity%". Growth that cannot be worked out is null, which the tables show as a dash.

test('growth is the change over the previous year, in percent', () => {
  expect(growthPct(110, 100)).toBeCloseTo(10);
  expect(growthPct(90, 100)).toBeCloseTo(-10);
  expect(growthPct(100, 100)).toBe(0);
});

test('a negative base is measured against its size, so a smaller loss reads as an improvement', () => {
  expect(growthPct(-50, -100)).toBeCloseTo(50);
  expect(growthPct(-150, -100)).toBeCloseTo(-50);
});

test('no previous figure, or a previous figure of zero, is not "Infinity%" and not "0%": it is unknown', () => {
  expect(growthPct(100, 0)).toBeNull();
  expect(growthPct(100, null)).toBeNull();
  expect(growthPct(100, undefined)).toBeNull();
});

test('a missing or junk current figure is unknown too', () => {
  expect(growthPct(null, 100)).toBeNull();
  expect(growthPct(undefined, 100)).toBeNull();
  expect(growthPct(NaN, 100)).toBeNull();
  expect(growthPct('abc', 100)).toBeNull();
});

test('numeric strings from the API are accepted', () => {
  expect(growthPct('110', '100')).toBeCloseTo(10);
});

test('zero revenue this year is a real -100%, not unknown', () => {
  expect(growthPct(0, 100)).toBe(-100);
});
