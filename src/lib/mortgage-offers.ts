// Curated PT mortgage (crédito habitação) offers.
//
// These are INDICATIVE spreads compiled from public bank communications and
// comparator sites as of the `lastUpdated` date. They are NOT a binding
// proposal — always confirm with the bank directly.
//
// To refresh: edit this file and bump `LAST_UPDATED`. Commit → Vercel redeploys.

export type LtvBand = "≤70%" | "≤80%" | "≤90%";

export interface Bonification {
  id: string;
  label: { pt: string; en: string };
  spreadReductionPct: number; // e.g. 0.10 means -0.10pp on spread
  /** Approximate monthly cost (€) of the product required to get the bonification. */
  monthlyCost?: number;
  /** Approximate annual cost (€) — used for insurance products. */
  annualCost?: number;
}

export interface MortgageOffer {
  id: string;
  bank: string;
  product: string;
  /** Variable-rate product → index + spread. */
  index: "Euribor 3M" | "Euribor 6M" | "Euribor 12M" | "Fixa";
  /** Spread base (no bonifications) for each LTV band. */
  spreadByLtv: Record<LtvBand, number>;
  /** Optional fixed-rate APR for "Fixa" products. */
  fixedRatePct?: number;
  /** Bonifications the bank advertises. */
  bonifications: Bonification[];
  /** Approximate up-front fees (avaliação, dossier, etc.) in EUR. */
  upfrontFees: number;
  /** Approximate monthly account-maintenance fee (some are waived). */
  monthlyFee: number;
  /** Notes shown in the UI. */
  notes: { pt: string; en: string };
}

export const LAST_UPDATED = "2026-05";

const COMMON_BONIFS: Bonification[] = [
  {
    id: "salary",
    label: { pt: "Domiciliação do ordenado", en: "Salary domiciliation" },
    spreadReductionPct: 0.1,
  },
  {
    id: "life",
    label: { pt: "Seguro de vida do banco", en: "Bank life insurance" },
    spreadReductionPct: 0.1,
    annualCost: 280,
  },
  {
    id: "multirisk",
    label: { pt: "Seguro multirriscos do banco", en: "Bank multi-risk insurance" },
    spreadReductionPct: 0.05,
    annualCost: 180,
  },
  {
    id: "card",
    label: { pt: "Cartão de crédito + utilização mínima", en: "Credit card + minimum usage" },
    spreadReductionPct: 0.05,
    monthlyCost: 4,
  },
  {
    id: "savings",
    label: { pt: "PPR / poupança mensal", en: "PPR / monthly savings" },
    spreadReductionPct: 0.05,
    monthlyCost: 50,
  },
];

export const OFFERS: MortgageOffer[] = [
  {
    id: "cgd-habitacao",
    bank: "Caixa Geral de Depósitos",
    product: "Crédito Habitação Caixa",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 0.95, "≤80%": 1.1, "≤90%": 1.35 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 600,
    monthlyFee: 6.5,
    notes: { pt: "Avaliação ~€280. Bonificações cumulativas até -0.35pp.", en: "Valuation ~€280. Stacked discounts up to -0.35pp." },
  },
  {
    id: "millennium-bcp",
    bank: "Millennium BCP",
    product: "Crédito Habitação Millennium",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 1.0, "≤80%": 1.15, "≤90%": 1.4 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 650,
    monthlyFee: 7,
    notes: { pt: "Frequente campanha de spread reduzido em LTV ≤70%.", en: "Often runs reduced-spread campaigns at LTV ≤70%." },
  },
  {
    id: "santander",
    bank: "Santander Totta",
    product: "Crédito Habitação Santander",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 0.9, "≤80%": 1.05, "≤90%": 1.3 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 600,
    monthlyFee: 6,
    notes: { pt: "Spread agressivo para perfis com rendimentos elevados.", en: "Aggressive spreads for high-income profiles." },
  },
  {
    id: "novobanco",
    bank: "Novo Banco",
    product: "Crédito Habitação NB",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 1.0, "≤80%": 1.15, "≤90%": 1.4 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 600,
    monthlyFee: 6.5,
    notes: { pt: "Bonificação adicional para clientes private.", en: "Extra discount for private banking clients." },
  },
  {
    id: "bpi",
    bank: "BPI",
    product: "Crédito Habitação BPI",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 0.95, "≤80%": 1.1, "≤90%": 1.35 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 600,
    monthlyFee: 6.5,
    notes: { pt: "Boas condições em LTV baixo e prazos curtos.", en: "Good terms for low LTV / short terms." },
  },
  {
    id: "montepio",
    bank: "Montepio",
    product: "Crédito Habitação Montepio",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 1.05, "≤80%": 1.2, "≤90%": 1.45 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 600,
    monthlyFee: 6,
    notes: { pt: "Spread um pouco acima da média.", en: "Spreads slightly above average." },
  },
  {
    id: "bankinter",
    bank: "Bankinter",
    product: "Hipoteca Sem Mais",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 0.85, "≤80%": 1.0, "≤90%": 1.25 },
    bonifications: [
      ...COMMON_BONIFS.filter((b) => b.id !== "card"),
      {
        id: "bk-investments",
        label: { pt: "Carteira de investimentos Bankinter (≥10k€)", en: "Bankinter investment portfolio (≥€10k)" },
        spreadReductionPct: 0.1,
      },
    ],
    upfrontFees: 700,
    monthlyFee: 0,
    notes: { pt: "Sem comissão de manutenção; foca em perfis premium.", en: "No maintenance fee; targets premium clients." },
  },
  {
    id: "credito-agricola",
    bank: "Crédito Agrícola",
    product: "Crédito Habitação CA",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 1.1, "≤80%": 1.25, "≤90%": 1.5 },
    bonifications: COMMON_BONIFS,
    upfrontFees: 550,
    monthlyFee: 6,
    notes: { pt: "Forte presença regional, condições variam por balcão.", en: "Regional bank; terms vary by branch." },
  },
  {
    id: "activobank",
    bank: "ActivoBank",
    product: "Crédito Habitação ActivoBank",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 0.85, "≤80%": 1.0, "≤90%": 1.25 },
    bonifications: COMMON_BONIFS.filter((b) => b.id !== "card"),
    upfrontFees: 500,
    monthlyFee: 0,
    notes: { pt: "Banco digital, sem comissões de conta.", en: "Digital bank, no account fees." },
  },
  {
    id: "uci",
    bank: "UCI",
    product: "Hipoteca Variável UCI",
    index: "Euribor 6M",
    spreadByLtv: { "≤70%": 1.5, "≤80%": 1.75, "≤90%": 2.0 },
    bonifications: COMMON_BONIFS.filter((b) => ["life", "multirisk"].includes(b.id)),
    upfrontFees: 800,
    monthlyFee: 0,
    notes: { pt: "Aceita perfis recusados pela banca tradicional; spread superior.", en: "Accepts profiles rejected by traditional banks; higher spread." },
  },
];

/** Current reference Euribor values (manual update, in %). */
export const EURIBOR_REFERENCE = {
  "3M": 2.15,
  "6M": 2.25,
  "12M": 2.35,
  asOf: "2026-05",
};

export interface CustomOffer extends MortgageOffer {
  custom: true;
}
