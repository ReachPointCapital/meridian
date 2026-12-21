// The transaction models (leveraged buyout and merger) as plain functions. Same rules as modelMath: percentages are percent
// numbers, money is raw dollars, share counts are raw, and a result is either finite numbers or { valid: false, reason }.
import { fin } from './modelMath';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isNum = (v) => v != null && v !== '' && Number.isFinite(Number(v));

// ── LBO ───────────────────────────────────────────────────────────────────────────────────────────────────────────────

const LBO_NONE = Object.freeze({
  valid: false, reason: null, purchaseEV: null, fees: null, totalDebt: null, equity: null, years: [],
  exitEV: null, exitEquity: null, exitDebt: null, exitCash: null, moic: null, irr: null, wipedOut: false,
});

// A leveraged buyout priced on EBITDA. Each year: EBITDA less capex (standing in for D&A), interest on the opening debt and
// tax on what is left give free cash flow; `sweepPct` of it repays debt and the rest is kept as cash (a shortfall is
// borrowed). At exit the sponsor's equity is exit value less debt plus cash, and cannot be worth less than nothing.
// reason (when not valid): 'no-ebitda' | 'bad-multiple' | 'no-equity' | 'bad-input'.
export function lboReturns(p = {}) {
  const fail = (reason) => ({ ...LBO_NONE, reason });
  if (!isNum(p.baseEbitda) || !(Number(p.baseEbitda) > 0)) return fail('no-ebitda');
  if (!isNum(p.entryMultiple) || !(Number(p.entryMultiple) > 0)) return fail('bad-multiple');

  const purchaseEV = Number(p.baseEbitda) * Number(p.entryMultiple);
  const fees = (purchaseEV * clamp(fin(p.feesPct), 0, 50)) / 100;
  const uses = purchaseEV + fees;
  const totalDebt = (uses * clamp(fin(p.debtPct), 0, 100)) / 100;
  const equity = uses - totalDebt;
  if (!(equity > 0)) return fail('no-equity');

  const n = clamp(Math.round(fin(p.exitYear, 5)), 1, 10);
  const rev0 = Math.max(0, fin(p.baseRevenue));
  const growth = Math.max(0, 1 + fin(p.revGrowth) / 100);
  const sweep = clamp(fin(p.sweepPct), 0, 100) / 100;
  const tax = clamp(fin(p.taxRate), 0, 100) / 100;

  let debt = totalDebt;
  let cash = 0;
  const years = [];
  for (let y = 1; y <= n; y++) {
    const rev = rev0 * Math.pow(growth, y);
    const ebitda = (rev * fin(p.ebitdaMargin)) / 100;
    const capex = (rev * fin(p.capexPct)) / 100;
    const interest = (debt * fin(p.intRate)) / 100;
    const ebt = ebitda - capex - interest;
    const taxPaid = ebt > 0 ? ebt * tax : 0;
    const fcf = ebt - taxPaid;
    if (fcf >= 0) {
      const paydown = Math.min(debt, fcf * sweep);
      debt -= paydown;
      cash += fcf - paydown;
    } else {
      debt += -fcf;
    }
    years.push({ y, rev, ebitda, capex, interest, tax: taxPaid, fcf, debt, cash });
  }

  const exitEV = years[n - 1].ebitda * fin(p.exitMultiple);
  const rawEquity = exitEV - debt + cash;
  const exitEquity = Math.max(0, rawEquity);
  const moic = exitEquity / equity;
  const irr = exitEquity > 0 ? (Math.pow(moic, 1 / n) - 1) * 100 : -100;
  const out = { valid: true, reason: null, purchaseEV, fees, totalDebt, equity, years, exitEV, exitEquity, exitDebt: debt, exitCash: cash, moic, irr, wipedOut: rawEquity <= 0 };
  return ['purchaseEV', 'fees', 'totalDebt', 'equity', 'exitEV', 'exitEquity', 'exitDebt', 'exitCash', 'moic', 'irr'].every((k) => Number.isFinite(out[k]))
    ? out
    : fail('bad-input');
}

// The entry EV/EBITDA multiple at which the sponsor earns `targetIrr` percent (the price a buyer could pay for that return),
// or null when no multiple from 1x to 100x does it.
export function lboEntryForIrr(params, targetIrr) {
  const irrAt = (m) => {
    const r = lboReturns({ ...params, entryMultiple: m });
    return r.valid ? r.irr : null;
  };
  let lo = 1;
  let hi = 100;
  const atLo = irrAt(lo);
  if (atLo == null || atLo < targetIrr) return null;
  const atHi = irrAt(hi);
  if (atHi != null && atHi >= targetIrr) return null;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const v = irrAt(mid);
    if (v != null && v >= targetIrr) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ── Merger ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const MERGER_NONE = Object.freeze({
  valid: false, reason: null, offerPrice: null, transactionValue: null, fees: null, totalUses: null, cashPortion: null, stockPortion: null,
  newShares: null, afterTaxFinCost: null, afterTaxSynergies: null, afterTaxWriteups: null, proFormaNI: null, proFormaShares: null,
  standaloneEPS: null, proFormaEPS: null, accDilAmt: null, accDilPct: null, status: null,
});

// Accretion / dilution of the acquirer's EPS. Synergies and write-up depreciation are given in $M before tax and are taxed
// here; the cash part of the price costs `cashIntRate` after tax; the stock part issues shares at the acquirer's price.
// A target with no earnings figure counts as earning nothing. status: 'accretive' | 'dilutive' | 'neutral'.
// reason (when not valid): 'no-acquirer-price' | 'no-acquirer-shares' | 'no-acquirer-earnings' | 'no-target-price' |
// 'no-target-shares' | 'bad-premium' | 'bad-input'.
export function mergerAccretion(p = {}) {
  const fail = (reason) => ({ ...MERGER_NONE, reason });
  const positive = (v) => isNum(v) && Number(v) > 0;
  if (!positive(p.acqPrice)) return fail('no-acquirer-price');
  if (!positive(p.acqShares)) return fail('no-acquirer-shares');
  if (!isNum(p.acqNI)) return fail('no-acquirer-earnings');
  if (!positive(p.tgtPrice)) return fail('no-target-price');
  if (!positive(p.tgtShares)) return fail('no-target-shares');
  const premium = fin(p.premium);
  if (premium <= -100) return fail('bad-premium');

  const acqPrice = Number(p.acqPrice);
  const acqShares = Number(p.acqShares);
  const acqNI = Number(p.acqNI);
  const tgtNI = fin(p.tgtNI);
  const tax = clamp(fin(p.taxRate), 0, 100) / 100;
  const cashShare = clamp(fin(p.cashPct), 0, 100) / 100;

  const offerPrice = Number(p.tgtPrice) * (1 + premium / 100);
  const transactionValue = offerPrice * Number(p.tgtShares);
  const fees = (transactionValue * clamp(fin(p.feePct, 1), 0, 20)) / 100;
  const totalUses = transactionValue + fees;
  const cashPortion = totalUses * cashShare;
  const stockPortion = totalUses - cashPortion;
  const newShares = stockPortion / acqPrice;

  const afterTaxFinCost = (cashPortion * fin(p.cashIntRate)) / 100 * (1 - tax);
  const afterTaxSynergies = fin(p.synergies) * 1e6 * (1 - tax);
  const afterTaxWriteups = fin(p.writeups) * 1e6 * (1 - tax);
  const proFormaNI = acqNI + tgtNI + afterTaxSynergies - afterTaxFinCost - afterTaxWriteups;
  const proFormaShares = acqShares + newShares;
  const standaloneEPS = acqNI / acqShares;
  const proFormaEPS = proFormaNI / proFormaShares;
  const accDilAmt = proFormaEPS - standaloneEPS;
  const accDilPct = standaloneEPS !== 0 ? (accDilAmt / Math.abs(standaloneEPS)) * 100 : null;
  const tolerance = 1e-9 * Math.max(1, Math.abs(standaloneEPS));
  const status = accDilAmt > tolerance ? 'accretive' : accDilAmt < -tolerance ? 'dilutive' : 'neutral';

  const out = {
    valid: true, reason: null, offerPrice, transactionValue, fees, totalUses, cashPortion, stockPortion, newShares, afterTaxFinCost,
    afterTaxSynergies, afterTaxWriteups, proFormaNI, proFormaShares, standaloneEPS, proFormaEPS, accDilAmt, accDilPct, status,
  };
  const numeric = ['offerPrice', 'transactionValue', 'fees', 'totalUses', 'cashPortion', 'stockPortion', 'newShares', 'afterTaxFinCost',
    'afterTaxSynergies', 'afterTaxWriteups', 'proFormaNI', 'proFormaShares', 'standaloneEPS', 'proFormaEPS', 'accDilAmt'];
  return numeric.every((k) => Number.isFinite(out[k])) && (accDilPct === null || Number.isFinite(accDilPct)) ? out : fail('bad-input');
}

// Pre-tax synergies, in $M, at which pro forma EPS equals standalone EPS (zero or negative when the deal is already
// accretive). Null when the deal cannot be analysed or the tax rate leaves nothing of a synergy.
export function breakEvenSynergies(p = {}) {
  const r = mergerAccretion({ ...p, synergies: 0 });
  if (!r.valid) return null;
  const keep = 1 - clamp(fin(p.taxRate), 0, 100) / 100;
  if (!(keep > 0)) return null;
  return (r.standaloneEPS * r.proFormaShares - r.proFormaNI) / keep / 1e6;
}

// The offer premium at which the deal is neither accretive nor dilutive, searched from -50% to +300%.
// status: 'ok' (premium is the answer) | 'always-accretive' | 'always-dilutive' (no premium in that range changes the verdict)
// | 'unavailable' (the deal cannot be analysed).
export function breakEvenPremium(p = {}) {
  const gap = (premium) => {
    const r = mergerAccretion({ ...p, premium });
    return r.valid ? r.accDilAmt : null;
  };
  let lo = -50;
  let hi = 300;
  const atLo = gap(lo);
  const atHi = gap(hi);
  if (atLo == null || atHi == null) return { premium: null, status: 'unavailable' };
  if (atLo < 0) return { premium: null, status: 'always-dilutive' };
  if (atHi > 0) return { premium: null, status: 'always-accretive' };
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > 0) lo = mid;
    else hi = mid;
  }
  return { premium: (lo + hi) / 2, status: 'ok' };
}
