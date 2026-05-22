// --- Mortgage (Crédito Habitação) calculation helpers ---
// All amounts in EUR, rates as percentages (e.g. 3.5 for 3.5%).

export interface MortgageInputs {
  principal: number;        // loan amount
  termYears: number;        // amortization term
  indexRatePct: number;     // Euribor reference (e.g. 3M = 2.10 → 2.10)
  spreadPct: number;        // bank spread
  /** Annual cost of life + multi-risk insurance, € (optional, for TAEG approx). */
  insuranceAnnual?: number;
  /** Monthly bank-account maintenance fee, € (optional). */
  monthlyFee?: number;
  /** Up-front commissions (avaliação, dossier, escritura), € (optional). */
  upfrontFees?: number;
}

export interface AmortRow {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export function annualRate(i: MortgageInputs): number {
  return i.indexRatePct + i.spreadPct;
}

export function monthlyPayment(i: MortgageInputs): number {
  const r = annualRate(i) / 100 / 12;
  const n = i.termYears * 12;
  if (n <= 0 || i.principal <= 0) return 0;
  if (r === 0) return i.principal / n;
  return (i.principal * r) / (1 - Math.pow(1 + r, -n));
}

export function totalCost(i: MortgageInputs): {
  monthlyMortgage: number;
  monthlyInsurance: number;
  monthlyFee: number;
  effectiveMonthly: number;
  totalInterest: number;
  totalPaid: number;
} {
  const pmt = monthlyPayment(i);
  const months = i.termYears * 12;
  const totalPaid = pmt * months;
  const totalInterest = totalPaid - i.principal;
  const insMonthly = (i.insuranceAnnual ?? 0) / 12;
  const fee = i.monthlyFee ?? 0;
  return {
    monthlyMortgage: pmt,
    monthlyInsurance: insMonthly,
    monthlyFee: fee,
    effectiveMonthly: pmt + insMonthly + fee,
    totalInterest,
    totalPaid,
  };
}

export function amortization(i: MortgageInputs, limit?: number): AmortRow[] {
  const r = annualRate(i) / 100 / 12;
  const n = i.termYears * 12;
  const pmt = monthlyPayment(i);
  const out: AmortRow[] = [];
  let bal = i.principal;
  const upTo = Math.min(limit ?? n, n);
  for (let m = 1; m <= upTo; m++) {
    const interest = bal * r;
    const principalPart = pmt - interest;
    bal = Math.max(0, bal - principalPart);
    out.push({ month: m, payment: pmt, interest, principal: principalPart, balance: bal });
  }
  return out;
}

/**
 * TAEG (APR) approximation — solves for the monthly rate that equates the
 * net loan disbursed (principal − upfront fees) with the present value of
 * all monthly outflows (mortgage + insurance + fee). Returns annual %.
 *
 * Uses bisection — accurate to within 0.001% for any realistic loan.
 */
export function taegApprox(i: MortgageInputs): number {
  const months = i.termYears * 12;
  if (months <= 0 || i.principal <= 0) return 0;
  const pmt = monthlyPayment(i);
  const insMonthly = (i.insuranceAnnual ?? 0) / 12;
  const fee = i.monthlyFee ?? 0;
  const outflow = pmt + insMonthly + fee;
  const net = i.principal - (i.upfrontFees ?? 0);
  if (net <= 0 || outflow <= 0) return annualRate(i);

  const npv = (rateMonthly: number) => {
    if (rateMonthly === 0) return outflow * months - net;
    const pv = outflow * (1 - Math.pow(1 + rateMonthly, -months)) / rateMonthly;
    return pv - net;
  };

  let lo = 0;
  let hi = 1; // 100% monthly is way more than any realistic rate
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (npv(mid) > 0) lo = mid;
    else hi = mid;
  }
  const monthly = (lo + hi) / 2;
  return ((1 + monthly) ** 12 - 1) * 100;
}

/** DSTI helper — debt-service to income ratio. Returns fraction (0.36 = 36%). */
export function dsti(monthlyPayment: number, monthlyNetIncome: number, otherDebt = 0): number {
  if (monthlyNetIncome <= 0) return Infinity;
  return (monthlyPayment + otherDebt) / monthlyNetIncome;
}
