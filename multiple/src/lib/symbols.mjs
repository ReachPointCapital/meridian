// Class shares are written BRK.B in print; the feed knows them as BRK-B. Exchange suffixes (.L, .TO, .SS) are left
// alone (see test/lib/symbols.test.mjs).
export const canonicalSymbol = (s) => {
  const t = String(s || '').trim().toUpperCase();
  return /^[A-Z]{1,5}\.[AB]$/.test(t) ? t.replace('.', '-') : t;
};
