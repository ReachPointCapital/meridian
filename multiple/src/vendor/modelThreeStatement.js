// The 3-Statement model as a roll-forward. Every projected balance sheet line is last year's line plus the cash flow (or
// income statement) item that moved it, so assets equal liabilities plus equity by construction. The old model projected each
// balance sheet line on its own (several as a fixed level) and the check against the cash flow statement failed on real data.
//
// Money is raw dollars. Percent drivers are percent numbers (8 means 8%). Cash flow signs follow the statement: outflows are
// negative (capex, repurchases, repayments), so a driver the user types as an outflow is typed negative.
import { fin, effectiveTaxRate } from './modelMath';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const isNum = (v) => v != null && v !== '' && Number.isFinite(Number(v));
const last = (rows) => (Array.isArray(rows) && rows.length ? rows[rows.length - 1] || {} : {});

// ── Opening balance sheet ─────────────────────────────────────────────────────────────────────────────────────────────

// The last reported balance sheet rebuilt from named lines plus an "other" residual for each subtotal, so the named lines and
// the residuals reproduce the reported subtotals exactly. If the reported totals do not add up (assets <> liabilities + equity)
// the gap is absorbed in other non-current liabilities and returned as `openingDiff`, so the opening sheet balances.
export function openingBalanceSheet(bs) {
  const b = bs && typeof bs === 'object' ? bs : {};
  const cash = fin(b.cashAndCashEquivalents);
  const ar = fin(b.netReceivables);
  const inv = fin(b.inventory);
  const ppe = fin(b.propertyPlantEquipmentNet);
  const intangibles = fin(isNum(b.goodwillAndIntangibleAssets) ? b.goodwillAndIntangibleAssets : b.goodwill);

  const otherCA = isNum(b.totalCurrentAssets) ? Number(b.totalCurrentAssets) - cash - ar - inv : fin(b.otherCurrentAssets);
  const namedAssets = cash + ar + inv + otherCA + ppe + intangibles;
  const otherNonCA = isNum(b.totalAssets) ? Number(b.totalAssets) - namedAssets : fin(b.otherNonCurrentAssets);
  const totalAssets = namedAssets + otherNonCA;

  const ap = fin(b.accountPayables);
  const shortTermDebt = fin(b.shortTermDebt);
  const longTermDebt = fin(b.longTermDebt);
  const otherCL = isNum(b.totalCurrentLiabilities) ? Number(b.totalCurrentLiabilities) - ap - shortTermDebt : fin(b.otherCurrentLiabilities);

  const commonStock = fin(b.commonStock) + fin(b.additionalPaidInCapital);
  const retainedEarnings = fin(b.retainedEarnings);
  const treasuryStock = fin(b.treasuryStock);
  const otherEquity = isNum(b.totalStockholdersEquity) ? Number(b.totalStockholdersEquity) - commonStock - retainedEarnings - treasuryStock : 0;
  const totalEquity = commonStock + retainedEarnings + treasuryStock + otherEquity;

  const totalLiabilities = totalAssets - totalEquity;
  const namedLiabilities = ap + shortTermDebt + otherCL + longTermDebt;
  const otherNonCL = totalLiabilities - namedLiabilities;
  const reportedLiabilities = isNum(b.totalLiabilities) ? Number(b.totalLiabilities) : totalLiabilities;

  return {
    hasData: totalAssets !== 0 || cash !== 0,
    cash, ar, inv, otherCA, ppe, intangibles, otherNonCA, totalAssets,
    ap, shortTermDebt, otherCL, longTermDebt, otherNonCL, totalLiabilities,
    commonStock, retainedEarnings, treasuryStock, otherEquity, totalEquity,
    openingDiff: totalLiabilities - reportedLiabilities,
  };
}

// ── Default drivers ───────────────────────────────────────────────────────────────────────────────────────────────────

const DEFAULT_TAX = 21;

// Drivers taken from the last reported year. A line the company does not report is 0, not a guess. Operating expense lines that
// are not broken out (an "other operating expenses" remainder) are reconciled to the reported EBIT.
export function threeStatementDefaults({ income, cashFlow, balanceSheet, quote } = {}) {
  const inc = last(income);
  const cf = last(cashFlow);
  const open = openingBalanceSheet(last(balanceSheet));
  const rev = isNum(inc.revenue) && Number(inc.revenue) > 0 ? Number(inc.revenue) : 0;
  const cogs = fin(inc.costOfRevenue);
  const pct = (v) => (rev > 0 ? (fin(v) / rev) * 100 : 0);

  const rd = fin(inc.researchAndDevelopmentExpenses);
  const sm = fin(inc.sellingAndMarketingExpenses);
  const ga = fin(inc.generalAndAdministrativeExpenses);
  const ebit = isNum(inc.ebit) ? Number(inc.ebit) : isNum(inc.operatingIncome) ? Number(inc.operatingIncome) : null;
  const otherOpexPct = rev > 0 && ebit != null ? pct(rev - cogs - rd - sm - ga - ebit) : 0;

  const intIncome = fin(inc.interestIncome);
  const intExpense = Math.abs(fin(inc.interestExpense));
  const otherIncome = isNum(inc.incomeBeforeTax) && ebit != null
    ? Number(inc.incomeBeforeTax) - ebit - intIncome + intExpense
    : fin(inc.totalOtherIncomeExpensesNet);

  const taxRate = effectiveTaxRate(inc, DEFAULT_TAX);

  let sharesOut = null;
  if (isNum(inc.weightedAverageShsOutDil) && Number(inc.weightedAverageShsOutDil) > 0) sharesOut = Number(inc.weightedAverageShsOutDil);
  else if (quote && isNum(quote.marketCap) && isNum(quote.price) && Number(quote.marketCap) > 0 && Number(quote.price) > 0) sharesOut = Math.round(Number(quote.marketCap) / Number(quote.price));

  return {
    revGrowth: 8, cogsPct: pct(cogs), rdPct: pct(rd), smPct: pct(sm), gaPct: pct(ga), otherOpexPct,
    intIncome, intExpense, otherIncome, taxRate, sharesOut, dps: 0,
    arDays: rev > 0 ? (open.ar / rev) * 365 : 0,
    invDays: cogs > 0 ? (open.inv / cogs) * 365 : 0,
    apDays: cogs > 0 ? (open.ap / cogs) * 365 : 0,
    otherCAPct: pct(open.otherCA), otherCLPct: pct(open.otherCL), otherNonCAGrowth: 0, otherNonCLGrowth: 0,
    daaPct: pct(Math.abs(fin(cf.depreciationAndAmortization))),
    sbcPct: pct(Math.abs(fin(cf.stockBasedCompensation))),
    capexPct: pct(Math.abs(fin(cf.capitalExpenditure))),
    acquisitions: 0, otherInvesting: 0, debtIssuance: 0, shareRepurchases: 0, otherFinancing: 0,
  };
}

// ── Projection ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Projects the income statement, cash flow statement and balance sheet. Returns { is[], cf[], bs[], flags }.
// flags: negativeCash, firstNegativeCashYear, negativePPE, debtRepaymentCapped, balanced.
export function projectThreeStatements({ lastRevenue, opening, a = {}, years = 3 } = {}) {
  const o = opening && typeof opening === 'object' ? opening : openingBalanceSheet(null);
  const baseRev = Math.max(0, fin(lastRevenue));
  const growth = Math.max(0, 1 + fin(a.revGrowth) / 100);
  const tax = clamp(fin(a.taxRate), 0, 100) / 100;
  const shares = isNum(a.sharesOut) && Number(a.sharesOut) > 0 ? Number(a.sharesOut) : 0;
  const dps = Math.max(0, fin(a.dps));
  const nonCAFactor = Math.max(0, 1 + fin(a.otherNonCAGrowth) / 100);
  const nonCLFactor = Math.max(0, 1 + fin(a.otherNonCLGrowth) / 100);
  const days = (v) => Math.max(0, fin(v));
  const pctOf = (v) => fin(v) / 100;

  const isRows = [];
  const cfRows = [];
  const bsRows = [];
  const flags = { negativeCash: false, firstNegativeCashYear: null, negativePPE: false, debtRepaymentCapped: false, balanced: true };

  let prev = {
    cash: o.cash, ar: o.ar, inv: o.inv, otherCA: o.otherCA, ppe: o.ppe, intangibles: o.intangibles, otherNonCA: o.otherNonCA,
    ap: o.ap, std: o.shortTermDebt, otherCL: o.otherCL, ltd: o.longTermDebt, otherNonCL: o.otherNonCL,
    common: o.commonStock, re: o.retainedEarnings, treasury: o.treasuryStock, otherEq: o.otherEquity,
  };

  for (let y = 1; y <= years; y++) {
    // Income statement
    const rev = baseRev * Math.pow(growth, y);
    const cogs = rev * pctOf(a.cogsPct);
    const rd = rev * pctOf(a.rdPct);
    const sm = rev * pctOf(a.smPct);
    const ga = rev * pctOf(a.gaPct);
    const otherOpex = rev * pctOf(a.otherOpexPct);
    const totalOpex = cogs + rd + sm + ga + otherOpex;
    const ebit = rev - totalOpex;
    const intIncome = fin(a.intIncome);
    const intExpense = Math.abs(fin(a.intExpense));
    const otherIncome = fin(a.otherIncome);
    const pretax = ebit + intIncome - intExpense + otherIncome;
    const taxExpense = pretax > 0 ? pretax * tax : 0;
    const ni = pretax - taxExpense;
    const eps = shares > 0 ? ni / shares : null;
    const divPaid = shares > 0 ? dps * shares : 0;
    isRows.push({ rev, cogs, gp: rev - cogs, rd, sm, ga, otherOpex, totalOpex, ebit, intIncome, intExpense, otherIncome, pretax, tax: taxExpense, ni, eps, sharesOut: shares > 0 ? shares : null, dps, divPaid });

    // Working capital and other operating lines
    const ar = (rev / 365) * days(a.arDays);
    const inv = (cogs / 365) * days(a.invDays);
    const ap = (cogs / 365) * days(a.apDays);
    const otherCA = rev * pctOf(a.otherCAPct);
    const otherCL = rev * pctOf(a.otherCLPct);
    const otherNonCABase = prev.otherNonCA * nonCAFactor;
    const otherNonCL = prev.otherNonCL * nonCLFactor;

    const daa = Math.max(0, rev * pctOf(a.daaPct));
    const sbc = Math.max(0, rev * pctOf(a.sbcPct));
    const capexAbs = Math.max(0, rev * pctOf(a.capexPct));

    const chgAR = -(ar - prev.ar);
    const chgInv = -(inv - prev.inv);
    const chgAP = ap - prev.ap;
    const chgOtherOperating = (otherCL - prev.otherCL) - (otherCA - prev.otherCA) + (otherNonCL - prev.otherNonCL) - (otherNonCABase - prev.otherNonCA);
    const cfo = ni + daa + sbc + chgAR + chgInv + chgAP + chgOtherOperating;

    // Investing: acquisitions become intangibles, other investing builds other non-current assets
    const acqRequested = fin(a.acquisitions);
    let intangibles = prev.intangibles - acqRequested;
    if (prev.intangibles >= 0 && intangibles < 0) intangibles = 0;
    const acquisitions = prev.intangibles - intangibles;

    const otherInvRequested = fin(a.otherInvesting);
    let otherNonCA = otherNonCABase - otherInvRequested;
    if (otherNonCABase >= 0 && otherNonCA < 0) otherNonCA = 0;
    const otherInvesting = otherNonCABase - otherNonCA;

    const capex = -capexAbs;
    const cfi = capex + acquisitions + otherInvesting;
    const ppe = prev.ppe + capexAbs - daa;

    // Financing
    const debtRequested = fin(a.debtIssuance);
    let ltd = prev.ltd;
    let std = prev.std;
    let debtIssuance;
    if (debtRequested >= 0) {
      ltd += debtRequested;
      debtIssuance = debtRequested;
    } else {
      const repay = -debtRequested;
      const fromLT = Math.min(Math.max(ltd, 0), repay);
      const fromST = Math.min(Math.max(std, 0), repay - fromLT);
      ltd -= fromLT;
      std -= fromST;
      debtIssuance = -(fromLT + fromST);
      if (fromLT + fromST < repay - 1e-9 * Math.max(1, repay)) flags.debtRepaymentCapped = true;
    }
    const equityFlow = fin(a.shareRepurchases);
    const otherFinancing = fin(a.otherFinancing);
    const cff = debtIssuance - divPaid + equityFlow + otherFinancing;

    const beginCash = prev.cash;
    const netChange = cfo + cfi + cff;
    const endCash = beginCash + netChange;
    cfRows.push({ ni, daa, sbc, chgAR, chgInv, chgAP, chgOtherOperating, cfo, capex, acquisitions, otherInvesting, cfi, debtIssuance, divPaid: -divPaid, shareRepurchases: equityFlow, otherFinancing, cff, beginCash, netChange, endCash });

    // Balance sheet
    const common = prev.common + sbc + (equityFlow > 0 ? equityFlow : 0);
    const treasury = prev.treasury + (equityFlow < 0 ? equityFlow : 0);
    const re = prev.re + ni - divPaid;
    const otherEq = prev.otherEq + otherFinancing;
    const totalCA = endCash + ar + inv + otherCA;
    const totalAssets = totalCA + ppe + intangibles + otherNonCA;
    const totalCL = ap + std + otherCL;
    const totalLiabilities = totalCL + ltd + otherNonCL;
    const totalEquity = common + re + treasury + otherEq;
    const totalLE = totalLiabilities + totalEquity;
    const balCheck = Math.abs(totalAssets - totalLE);
    bsRows.push({
      cash: endCash, ar, inv, otherCA, totalCA, ppeNet: ppe, intangibles, otherNonCA, totalAssets,
      ap, shortTermDebt: std, otherCL, totalCL, longTermDebt: ltd, otherNonCL, totalLiabilities,
      commonStock: common, re, treasuryStock: treasury, otherEquity: otherEq, totalEquity, totalLE, balCheck,
    });

    if (endCash < -1e-9 * Math.max(1, Math.abs(totalAssets))) {
      flags.negativeCash = true;
      if (flags.firstNegativeCashYear == null) flags.firstNegativeCashYear = y;
    }
    if (ppe < -1e-9 * Math.max(1, Math.abs(totalAssets))) flags.negativePPE = true;
    if (!(balCheck < Math.max(1, 1e-9 * Math.abs(totalAssets)))) flags.balanced = false;

    prev = { cash: endCash, ar, inv, otherCA, ppe, intangibles, otherNonCA, ap, std, otherCL, ltd, otherNonCL, common, re, treasury, otherEq };
  }

  return { is: isRows, cf: cfRows, bs: bsRows, flags };
}
