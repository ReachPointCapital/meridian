import { parseFieldText, commitField, formatFieldValue } from '../../src/vendor/numberInput';

// Every assumption box on the Models page did `parseFloat(text) || 0` on each keystroke, so clearing a field snapped it to
// "0", typing "-" snapped it to "0" (so "-1.5" became "01.5"), "1e999" became Infinity and a tax rate of 200% was accepted.
// These pin what typing into a number box should do instead.

describe('parseFieldText', () => {
  test('an empty box is empty (not zero)', () => {
    expect(parseFieldText('')).toEqual({ state: 'empty' });
    expect(parseFieldText('   ')).toEqual({ state: 'empty' });
    expect(parseFieldText(null)).toEqual({ state: 'empty' });
    expect(parseFieldText(undefined)).toEqual({ state: 'empty' });
  });

  test('half-typed numbers are partial, so the box can wait for the rest', () => {
    for (const t of ['-', '+', '.', '-.', '+.', '1e', '1e-', '1e+', '-1e']) expect(parseFieldText(t).state).toBe('partial');
  });

  test('complete numbers, including a trailing dot, a leading dot and an exponent', () => {
    expect(parseFieldText('12')).toEqual({ state: 'number', value: 12 });
    expect(parseFieldText('-1.5')).toEqual({ state: 'number', value: -1.5 });
    expect(parseFieldText('5.')).toEqual({ state: 'number', value: 5 });
    expect(parseFieldText('.25')).toEqual({ state: 'number', value: 0.25 });
    expect(parseFieldText('1e3')).toEqual({ state: 'number', value: 1000 });
    expect(parseFieldText('+7')).toEqual({ state: 'number', value: 7 });
  });

  test('pasted text with a currency sign, percent sign, x, thousands separators or spaces still parses', () => {
    expect(parseFieldText('$1,234.50').value).toBeCloseTo(1234.5);
    expect(parseFieldText('5%').value).toBe(5);
    expect(parseFieldText('12.5x').value).toBe(12.5);
    expect(parseFieldText(' 3.2 ').value).toBe(3.2);
    expect(parseFieldText('-$2').value).toBe(-2);
  });

  test('text that is not a number is invalid', () => {
    for (const t of ['abc', '1.2.3', '--1', '1-2', 'NaN', 'Infinity', '1e1.5', '5 5', '0x10', '<script>']) expect(parseFieldText(t).state).toBe('invalid');
  });

  test('a number too large for a double is a number whose value is infinite, so it can be clamped', () => {
    const r = parseFieldText('1e999');
    expect(r.state).toBe('number');
    expect(r.value).toBe(Infinity);
    expect(parseFieldText('-1e999').value).toBe(-Infinity);
  });

  test('a non-string (a number from state) parses as itself', () => {
    expect(parseFieldText(4.3)).toEqual({ state: 'number', value: 4.3 });
    expect(parseFieldText(NaN).state).toBe('invalid');
  });
});

describe('commitField', () => {
  test('a number inside the limits is taken as typed', () => {
    expect(commitField('4.3', { min: 0, max: 20, fallback: 1 })).toEqual({ value: 4.3, clamped: null, reason: null });
  });

  test('a number past a limit is pulled back to it, and says which limit', () => {
    expect(commitField('200', { min: 0, max: 100, fallback: 21 })).toEqual({ value: 100, clamped: 'max', reason: null });
    expect(commitField('-5', { min: 0, max: 100, fallback: 21 })).toEqual({ value: 0, clamped: 'min', reason: null });
  });

  test('infinity is pulled back to the limit instead of poisoning the model', () => {
    expect(commitField('1e999', { min: 0, max: 100, fallback: 21 }).value).toBe(100);
    expect(commitField('-1e999', { min: -50, max: 100, fallback: 21 }).value).toBe(-50);
  });

  test('with no limits a finite number is kept and infinity falls back', () => {
    expect(commitField('250', { fallback: 1 }).value).toBe(250);
    expect(commitField('1e999', { fallback: 1 }).value).toBe(1);
  });

  test('an empty, half-typed or invalid box keeps the value it had, and says why', () => {
    expect(commitField('', { min: 0, max: 100, fallback: 21 })).toEqual({ value: 21, clamped: null, reason: 'empty' });
    expect(commitField('-', { min: 0, max: 100, fallback: 21 })).toEqual({ value: 21, clamped: null, reason: 'incomplete' });
    expect(commitField('abc', { min: 0, max: 100, fallback: 21 })).toEqual({ value: 21, clamped: null, reason: 'invalid' });
  });

  test('negative zero becomes zero', () => {
    expect(Object.is(commitField('-0', { fallback: 1 }).value, 0)).toBe(true);
  });

  test('a limit that is not a number is ignored', () => {
    expect(commitField('7', { min: undefined, max: NaN, fallback: 1 }).value).toBe(7);
  });
});

describe('formatFieldValue', () => {
  test('float noise is trimmed to at most four decimals with no trailing zeros', () => {
    expect(formatFieldValue(1.6300838795550963)).toBe('1.6301');
    expect(formatFieldValue(1.071)).toBe('1.071');
    expect(formatFieldValue(5)).toBe('5');
    expect(formatFieldValue(2.5)).toBe('2.5');
    expect(formatFieldValue(0.1 + 0.2)).toBe('0.3');
  });

  test('tiny values and negative zero show as 0', () => {
    expect(formatFieldValue(1e-9)).toBe('0');
    expect(formatFieldValue(-0)).toBe('0');
    expect(formatFieldValue(-1e-9)).toBe('0');
  });

  test('large values never use exponent notation', () => {
    expect(formatFieldValue(1234567.891)).toBe('1234567.891');
    expect(formatFieldValue(5e9)).toBe('5000000000');
  });

  test('missing or non-finite values are an empty box', () => {
    for (const v of [null, undefined, NaN, Infinity, -Infinity, 'x']) expect(formatFieldValue(v)).toBe('');
  });

  test('the decimals can be asked for', () => {
    expect(formatFieldValue(1.23456, 2)).toBe('1.23');
  });
});
