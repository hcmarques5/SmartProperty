"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useI18n, type Locale } from "@/lib/i18n";
import {
  EURIBOR_REFERENCE,
  LAST_UPDATED,
  OFFERS,
  type Bonification,
  type LtvBand,
  type MortgageOffer,
} from "@/lib/mortgage-offers";
import {
  amortization,
  dsti as computeDsti,
  monthlyPayment,
  taegApprox,
  totalCost,
  type MortgageInputs,
} from "@/lib/mortgage";
import { cn, formatEUR, formatPct } from "@/lib/utils";

const CUSTOM_STORAGE_KEY = "sp.loans.custom";
const SIM_STORAGE_KEY = "sp.loans.sim";

type SimState = {
  principal: number;
  termYears: number;
  propertyValue: number;
  monthlyIncome: number;
  otherDebt: number;
  indexKey: "3M" | "6M" | "12M";
  indexRatePct: number;
  spreadPct: number;
  insuranceAnnual: number;
  monthlyFee: number;
  upfrontFees: number;
};

const SIM_DEFAULTS: SimState = {
  principal: 200_000,
  termYears: 30,
  propertyValue: 250_000,
  monthlyIncome: 3_500,
  otherDebt: 0,
  indexKey: "6M",
  indexRatePct: EURIBOR_REFERENCE["6M"],
  spreadPct: 1.0,
  insuranceAnnual: 460,
  monthlyFee: 6.5,
  upfrontFees: 600,
};

type Tab = "market" | "simulator" | "compare";

export default function LoansPage() {
  const { t, locale } = useI18n();
  const [tab, setTab] = React.useState<Tab>("market");
  const [customOffers, setCustomOffers] = React.useState<MortgageOffer[]>([]);
  const [compareIds, setCompareIds] = React.useState<string[]>([]);
  const [sim, setSim] = React.useState<SimState>(SIM_DEFAULTS);
  const [hydrated, setHydrated] = React.useState(false);

  React.useEffect(() => {
    try {
      const co = window.localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (co) setCustomOffers(JSON.parse(co));
      const s = window.localStorage.getItem(SIM_STORAGE_KEY);
      if (s) setSim((prev) => ({ ...prev, ...JSON.parse(s) }));
    } catch {
      // ignore
    }
    setHydrated(true);
  }, []);
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customOffers));
      window.localStorage.setItem(SIM_STORAGE_KEY, JSON.stringify(sim));
    } catch {
      // ignore
    }
  }, [customOffers, sim, hydrated]);

  const allOffers = React.useMemo(() => [...OFFERS, ...customOffers], [customOffers]);

  const toggleCompare = (id: string) => {
    setCompareIds((arr) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("loans_title")}</CardTitle>
          <CardDescription>{t("loans_tagline")}</CardDescription>
          <p className="text-xs text-muted-foreground">
            {t("loans_lastUpdated")}: {LAST_UPDATED} · Euribor 3M {EURIBOR_REFERENCE["3M"].toFixed(2)}% ·
            6M {EURIBOR_REFERENCE["6M"].toFixed(2)}% · 12M {EURIBOR_REFERENCE["12M"].toFixed(2)}%
          </p>
        </CardHeader>
        <CardContent>
          <div className="inline-flex items-center gap-1 rounded-xl border bg-background/60 p-1" role="tablist">
            {([
              ["market", t("loans_tab_market")],
              ["simulator", t("loans_tab_simulator")],
              ["compare", t("loans_tab_compare")],
            ] as const).map(([id, label]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 h-9 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {tab === "market" && (
        <MarketTab
          offers={allOffers}
          customOffers={customOffers}
          setCustomOffers={setCustomOffers}
          compareIds={compareIds}
          toggleCompare={toggleCompare}
          locale={locale}
        />
      )}
      {tab === "simulator" && <SimulatorTab sim={sim} setSim={setSim} offers={allOffers} />}
      {tab === "compare" && (
        <CompareTab offers={allOffers} compareIds={compareIds} sim={sim} locale={locale} />
      )}
    </div>
  );
}

/* ============================================================ MARKET ============================================================ */

function MarketTab({
  offers,
  customOffers,
  setCustomOffers,
  compareIds,
  toggleCompare,
  locale,
}: {
  offers: MortgageOffer[];
  customOffers: MortgageOffer[];
  setCustomOffers: React.Dispatch<React.SetStateAction<MortgageOffer[]>>;
  compareIds: string[];
  toggleCompare: (id: string) => void;
  locale: Locale;
}) {
  const { t } = useI18n();
  const [ltv, setLtv] = React.useState<LtvBand>("≤80%");
  const [appliedBonifs, setAppliedBonifs] = React.useState<Record<string, Set<string>>>({});

  const rows = offers.map((o) => {
    const baseSpread = o.spreadByLtv[ltv];
    const selectedBonifs = appliedBonifs[o.id] ?? new Set<string>();
    const reduction = o.bonifications
      .filter((b) => selectedBonifs.has(b.id))
      .reduce((sum, b) => sum + b.spreadReductionPct, 0);
    const effectiveSpread = Math.max(0, baseSpread - reduction);
    const indexRate =
      o.index === "Euribor 3M" ? EURIBOR_REFERENCE["3M"] :
      o.index === "Euribor 6M" ? EURIBOR_REFERENCE["6M"] :
      o.index === "Euribor 12M" ? EURIBOR_REFERENCE["12M"] : 0;
    const effectiveRate = (o.fixedRatePct ?? indexRate) + effectiveSpread;
    return { o, baseSpread, reduction, effectiveSpread, indexRate, effectiveRate };
  });
  rows.sort((a, b) => a.effectiveRate - b.effectiveRate);

  const toggleBonif = (offerId: string, bonifId: string) => {
    setAppliedBonifs((prev) => {
      const cur = new Set(prev[offerId] ?? []);
      if (cur.has(bonifId)) cur.delete(bonifId);
      else cur.add(bonifId);
      return { ...prev, [offerId]: cur };
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{t("loans_ltv")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="inline-flex items-center gap-1 rounded-xl border bg-background/60 p-1">
            {(["≤70%", "≤80%", "≤90%"] as LtvBand[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setLtv(b)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg px-3 h-9 text-sm font-medium transition-colors",
                  ltv === b
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                {b}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t("loans_disclaimer")}</p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {rows.map(({ o, baseSpread, effectiveSpread, indexRate, effectiveRate }) => {
          const selected = appliedBonifs[o.id] ?? new Set<string>();
          const inCompare = compareIds.includes(o.id);
          return (
            <Card key={o.id} className={cn(inCompare && "ring-2 ring-primary/50")}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{o.bank}</CardTitle>
                    <CardDescription>{o.product}</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant={inCompare ? "secondary" : "outline"}
                    onClick={() => toggleCompare(o.id)}
                  >
                    {inCompare ? t("loans_removeFromCompare") : t("loans_addToCompare")}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <KV k={t("loans_index")} v={o.index} />
                  <KV k={t("loans_spread")} v={`${baseSpread.toFixed(2)}%`} />
                  <KV k={t("loans_effectiveSpread")} v={`${effectiveSpread.toFixed(2)}%`} emphasis />
                  <KV k={t("loans_effectiveRate")} v={`${effectiveRate.toFixed(2)}%`} emphasis />
                  <KV k={t("loans_upfrontFees")} v={formatEUR(o.upfrontFees)} />
                  <KV k={t("loans_monthlyFee")} v={formatEUR(o.monthlyFee)} />
                </div>
                <div>
                  <div className="text-xs font-semibold text-muted-foreground mb-1">
                    {t("loans_bonifications")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {o.bonifications.map((b) => {
                      const isOn = selected.has(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBonif(o.id, b.id)}
                          className={cn(
                            "text-xs rounded-full border px-2 py-1 transition-colors",
                            isOn
                              ? "bg-success/15 border-success/40 text-success"
                              : "bg-background hover:bg-accent",
                          )}
                          title={bonifTooltip(b)}
                        >
                          {b.label[locale]} (-{b.spreadReductionPct.toFixed(2)}pp)
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground border-t pt-2">{o.notes[locale]}</p>
                <p className="text-[10px] text-muted-foreground">{`Indexante ${o.index} = ${indexRate.toFixed(2)}%`}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <CustomOffers offers={customOffers} setOffers={setCustomOffers} locale={locale} />
    </div>
  );
}

function bonifTooltip(b: Bonification): string {
  const parts: string[] = [];
  if (b.monthlyCost) parts.push(`~€${b.monthlyCost}/mês`);
  if (b.annualCost) parts.push(`~€${b.annualCost}/ano`);
  return parts.join(" · ");
}

function KV({ k, v, emphasis }: { k: string; v: string; emphasis?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{k}</div>
      <div className={cn("font-semibold tabular-nums", emphasis && "text-primary")}>{v}</div>
    </div>
  );
}

/* ---------- Custom offers ---------- */

function CustomOffers({
  offers,
  setOffers,
  locale,
}: {
  offers: MortgageOffer[];
  setOffers: React.Dispatch<React.SetStateAction<MortgageOffer[]>>;
  locale: Locale;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = React.useState({
    bank: "",
    product: "",
    spread: 1.0,
    ltvBand: "≤80%" as LtvBand,
    indexKey: "6M" as "3M" | "6M" | "12M",
    upfrontFees: 600,
    monthlyFee: 6,
    notes: "",
  });

  const add = () => {
    if (!draft.bank.trim()) return;
    const id = `custom-${Date.now()}`;
    const indexName =
      draft.indexKey === "3M" ? "Euribor 3M" : draft.indexKey === "12M" ? "Euribor 12M" : "Euribor 6M";
    const spreadByLtv: Record<LtvBand, number> = {
      "≤70%": draft.spread,
      "≤80%": draft.spread,
      "≤90%": draft.spread,
    };
    spreadByLtv[draft.ltvBand] = draft.spread;
    const newOffer: MortgageOffer = {
      id,
      bank: draft.bank.trim(),
      product: draft.product.trim() || "—",
      index: indexName,
      spreadByLtv,
      bonifications: [],
      upfrontFees: draft.upfrontFees,
      monthlyFee: draft.monthlyFee,
      notes: { pt: draft.notes || "Oferta personalizada", en: draft.notes || "Custom offer" },
    };
    setOffers((arr) => [...arr, newOffer]);
    setDraft({ ...draft, bank: "", product: "", notes: "" });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("loans_custom_title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <FieldS label={t("loans_bank")}>
            <Input value={draft.bank} onChange={(e) => setDraft({ ...draft, bank: e.target.value })} />
          </FieldS>
          <FieldS label={t("loans_product")}>
            <Input value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })} />
          </FieldS>
          <FieldS label={t("loans_index")}>
            <select
              value={draft.indexKey}
              onChange={(e) => setDraft({ ...draft, indexKey: e.target.value as "3M" | "6M" | "12M" })}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="3M">Euribor 3M</option>
              <option value="6M">Euribor 6M</option>
              <option value="12M">Euribor 12M</option>
            </select>
          </FieldS>
          <FieldS label={`${t("loans_spread")} (%)`}>
            <Input
              type="number"
              step="0.01"
              value={String(draft.spread)}
              onChange={(e) => setDraft({ ...draft, spread: Number(e.target.value.replace(",", ".")) || 0 })}
            />
          </FieldS>
          <FieldS label={t("loans_ltv")}>
            <select
              value={draft.ltvBand}
              onChange={(e) => setDraft({ ...draft, ltvBand: e.target.value as LtvBand })}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              <option value="≤70%">≤70%</option>
              <option value="≤80%">≤80%</option>
              <option value="≤90%">≤90%</option>
            </select>
          </FieldS>
          <FieldS label={`${t("loans_upfrontFees")} (€)`}>
            <Input
              type="number"
              value={String(draft.upfrontFees)}
              onChange={(e) => setDraft({ ...draft, upfrontFees: Number(e.target.value.replace(",", ".")) || 0 })}
            />
          </FieldS>
          <FieldS label={`${t("loans_monthlyFee")} (€)`}>
            <Input
              type="number"
              value={String(draft.monthlyFee)}
              onChange={(e) => setDraft({ ...draft, monthlyFee: Number(e.target.value.replace(",", ".")) || 0 })}
            />
          </FieldS>
          <div className="sm:col-span-3 flex justify-end">
            <Button onClick={add} disabled={!draft.bank.trim()}>
              <Plus className="h-4 w-4" />
              {t("loans_custom_add")}
            </Button>
          </div>
        </div>

        {offers.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("loans_custom_empty")}</p>
        ) : (
          <ul className="space-y-2">
            {offers.map((o) => (
              <li
                key={o.id}
                className="flex items-center justify-between gap-3 rounded-lg border bg-background/60 px-3 py-2 text-sm"
              >
                <div>
                  <div className="font-medium">{o.bank} · {o.product}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.index} · spread {o.spreadByLtv["≤80%"].toFixed(2)}% · {o.notes[locale]}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setOffers((arr) => arr.filter((x) => x.id !== o.id))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function FieldS({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

/* ============================================================ SIMULATOR ============================================================ */

function SimulatorTab({
  sim,
  setSim,
  offers,
}: {
  sim: SimState;
  setSim: React.Dispatch<React.SetStateAction<SimState>>;
  offers: MortgageOffer[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const num = (k: keyof SimState) => ({
    value: String(sim[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const n = Number(e.target.value.replace(",", "."));
      setSim((s) => ({ ...s, [k]: Number.isFinite(n) ? n : 0 }));
    },
  });

  const inputs: MortgageInputs = {
    principal: sim.principal,
    termYears: sim.termYears,
    indexRatePct: sim.indexRatePct,
    spreadPct: sim.spreadPct,
    insuranceAnnual: sim.insuranceAnnual,
    monthlyFee: sim.monthlyFee,
    upfrontFees: sim.upfrontFees,
  };

  const pmt = monthlyPayment(inputs);
  const totals = totalCost(inputs);
  const taeg = taegApprox(inputs);
  const ltv = sim.propertyValue > 0 ? sim.principal / sim.propertyValue : 0;
  const dsti = computeDsti(totals.effectiveMonthly, sim.monthlyIncome, sim.otherDebt);
  const amortRows = amortization(inputs, 12);

  const applyOffer = (id: string) => {
    const o = offers.find((x) => x.id === id);
    if (!o) return;
    const band: LtvBand = ltv <= 0.7 ? "≤70%" : ltv <= 0.8 ? "≤80%" : "≤90%";
    const indexKey =
      o.index === "Euribor 3M" ? "3M" : o.index === "Euribor 12M" ? "12M" : "6M";
    const indexRate = EURIBOR_REFERENCE[indexKey];
    setSim((s) => ({
      ...s,
      indexKey,
      indexRatePct: indexRate,
      spreadPct: o.spreadByLtv[band],
      upfrontFees: o.upfrontFees,
      monthlyFee: o.monthlyFee,
    }));
  };

  const useInRoi = () => {
    const downPaymentPct = sim.propertyValue > 0 ? Math.max(0, 1 - sim.principal / sim.propertyValue) * 100 : 0;
    const preload = {
      purchasePrice: sim.propertyValue || sim.principal,
      downPaymentPct: Number(downPaymentPct.toFixed(2)),
      mortgageRatePct: Number((sim.indexRatePct + sim.spreadPct).toFixed(2)),
      mortgageTermYears: sim.termYears,
    };
    try {
      window.sessionStorage.setItem("sp.calc.preload", JSON.stringify(preload));
    } catch {
      // ignore
    }
    router.push("/calculator");
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("loans_tab_simulator")}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FieldS label={t("loans_simulator_principal")}>
              <Input type="number" inputMode="decimal" {...num("principal")} />
            </FieldS>
            <FieldS label={t("loans_simulator_term")}>
              <Input type="number" inputMode="numeric" {...num("termYears")} />
            </FieldS>
            <FieldS label={t("loans_simulator_propertyValue")}>
              <Input type="number" inputMode="decimal" {...num("propertyValue")} />
            </FieldS>
            <FieldS label={t("loans_simulator_income")}>
              <Input type="number" inputMode="decimal" {...num("monthlyIncome")} />
            </FieldS>
            <FieldS label={t("loans_simulator_otherDebt")}>
              <Input type="number" inputMode="decimal" {...num("otherDebt")} />
            </FieldS>
            <FieldS label={t("loans_simulator_index")}>
              <select
                value={sim.indexKey}
                onChange={(e) => {
                  const k = e.target.value as "3M" | "6M" | "12M";
                  setSim((s) => ({ ...s, indexKey: k, indexRatePct: EURIBOR_REFERENCE[k] }));
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="3M">Euribor 3M ({EURIBOR_REFERENCE["3M"].toFixed(2)}%)</option>
                <option value="6M">Euribor 6M ({EURIBOR_REFERENCE["6M"].toFixed(2)}%)</option>
                <option value="12M">Euribor 12M ({EURIBOR_REFERENCE["12M"].toFixed(2)}%)</option>
              </select>
            </FieldS>
            <FieldS label={t("loans_simulator_indexRate")}>
              <Input type="number" step="0.01" inputMode="decimal" {...num("indexRatePct")} />
            </FieldS>
            <FieldS label={t("loans_simulator_spreadOverride")}>
              <Input type="number" step="0.01" inputMode="decimal" {...num("spreadPct")} />
            </FieldS>
            <FieldS label="Seguros (€/ano)">
              <Input type="number" inputMode="decimal" {...num("insuranceAnnual")} />
            </FieldS>
            <FieldS label={`${t("loans_monthlyFee")} (€)`}>
              <Input type="number" inputMode="decimal" {...num("monthlyFee")} />
            </FieldS>
            <FieldS label={`${t("loans_upfrontFees")} (€)`}>
              <Input type="number" inputMode="decimal" {...num("upfrontFees")} />
            </FieldS>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("loans_simulator_pickOffer")}</CardTitle>
            <CardDescription className="text-xs">
              {t("loans_simulator_index")}: aplica os parâmetros médios da oferta selecionada.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {offers.slice(0, 12).map((o) => (
                <Button key={o.id} size="sm" variant="outline" onClick={() => applyOffer(o.id)}>
                  {o.bank}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">{t("loans_simulator_amortPreview")}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="text-left p-2">{t("loans_amort_month")}</th>
                  <th className="text-right p-2">{t("loans_amort_payment")}</th>
                  <th className="text-right p-2">{t("loans_amort_interest")}</th>
                  <th className="text-right p-2">{t("loans_amort_principal")}</th>
                  <th className="text-right p-2">{t("loans_amort_balance")}</th>
                </tr>
              </thead>
              <tbody>
                {amortRows.map((r) => (
                  <tr key={r.month} className="border-t border-border/40">
                    <td className="p-2">{r.month}</td>
                    <td className="p-2 text-right tabular-nums">{formatEUR(r.payment, { maximumFractionDigits: 2 })}</td>
                    <td className="p-2 text-right tabular-nums">{formatEUR(r.interest, { maximumFractionDigits: 2 })}</td>
                    <td className="p-2 text-right tabular-nums">{formatEUR(r.principal, { maximumFractionDigits: 2 })}</td>
                    <td className="p-2 text-right tabular-nums">{formatEUR(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle>{t("summary")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Stat label={t("loans_effectiveRate")} value={`${(sim.indexRatePct + sim.spreadPct).toFixed(2)}%`} />
            <Stat label={t("loans_monthlyPayment")} value={formatEUR(pmt, { maximumFractionDigits: 2 })} emphasis="good" />
            <Stat label={t("loans_totalInterest")} value={formatEUR(totals.totalInterest)} />
            <Stat label={t("loans_totalCost")} value={formatEUR(totals.totalPaid + (sim.upfrontFees ?? 0))} />
            <Stat label={t("loans_taeg")} value={`${taeg.toFixed(2)}%`} emphasis="good" />
            <div className="border-t pt-2 mt-2 space-y-2">
              <Stat label={t("loans_simulator_ltvComputed")} value={formatPct(ltv)} />
              <Stat
                label={t("loans_simulator_dsti")}
                value={formatPct(dsti)}
                emphasis={dsti > 0.5 ? "bad" : dsti > 0.4 ? undefined : "good"}
              />
              {dsti > 0.5 && (
                <p className="text-xs text-destructive">{t("loans_simulator_dstiWarn")}</p>
              )}
            </div>
            <Button className="w-full mt-3" onClick={useInRoi}>
              <Wand2 className="h-4 w-4" />
              {t("loans_simulator_useToRoi")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: "good" | "bad";
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "font-semibold tabular-nums",
          emphasis === "good" && "text-success",
          emphasis === "bad" && "text-destructive",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/* ============================================================ COMPARE ============================================================ */

function CompareTab({
  offers,
  compareIds,
  sim,
  locale,
}: {
  offers: MortgageOffer[];
  compareIds: string[];
  sim: SimState;
  locale: Locale;
}) {
  const { t } = useI18n();
  const selected = offers.filter((o) => compareIds.includes(o.id));

  if (selected.length < 2) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          {t("loans_compare_empty")}
        </CardContent>
      </Card>
    );
  }

  const ltvBand: LtvBand =
    sim.principal / Math.max(1, sim.propertyValue) <= 0.7
      ? "≤70%"
      : sim.principal / Math.max(1, sim.propertyValue) <= 0.8
        ? "≤80%"
        : "≤90%";

  const rows = selected.map((o) => {
    const indexRate =
      o.index === "Euribor 3M" ? EURIBOR_REFERENCE["3M"] :
      o.index === "Euribor 6M" ? EURIBOR_REFERENCE["6M"] :
      o.index === "Euribor 12M" ? EURIBOR_REFERENCE["12M"] : 0;
    const spread = o.spreadByLtv[ltvBand];
    const inputs: MortgageInputs = {
      principal: sim.principal,
      termYears: sim.termYears,
      indexRatePct: indexRate,
      spreadPct: spread,
      insuranceAnnual: sim.insuranceAnnual,
      monthlyFee: o.monthlyFee,
      upfrontFees: o.upfrontFees,
    };
    const totals = totalCost(inputs);
    const taeg = taegApprox(inputs);
    return {
      o,
      spread,
      effectiveRate: indexRate + spread,
      monthly: totals.effectiveMonthly,
      totalInterest: totals.totalInterest,
      totalCost: totals.totalPaid + o.upfrontFees,
      taeg,
    };
  });
  rows.sort((a, b) => a.totalCost - b.totalCost);
  const winnerId = rows[0]?.o.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("loans_tab_compare")}</CardTitle>
        <CardDescription className="text-xs">
          {`${t("loans_simulator_principal")}: ${formatEUR(sim.principal)} · ${t("loans_simulator_term")}: ${sim.termYears} · ${t("loans_ltv")}: ${ltvBand}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="text-left p-2">{t("loans_bank")}</th>
              <th className="text-right p-2">{t("loans_effectiveRate")}</th>
              <th className="text-right p-2">{t("loans_monthlyPayment")}</th>
              <th className="text-right p-2">{t("loans_totalInterest")}</th>
              <th className="text-right p-2">{t("loans_totalCost")}</th>
              <th className="text-right p-2">{t("loans_taeg")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const isWinner = r.o.id === winnerId;
              return (
                <tr key={r.o.id} className={cn("border-t border-border/40", isWinner && "bg-success/10")}>
                  <td className="p-2">
                    <div className="font-medium">{r.o.bank}</div>
                    <div className="text-xs text-muted-foreground">{r.o.product}</div>
                    {isWinner && (
                      <div className="text-[10px] font-semibold text-success uppercase tracking-wide mt-0.5">
                        ★ {t("loans_compare_winner")}
                      </div>
                    )}
                  </td>
                  <td className="p-2 text-right tabular-nums">{r.effectiveRate.toFixed(2)}%</td>
                  <td className="p-2 text-right tabular-nums">{formatEUR(r.monthly, { maximumFractionDigits: 2 })}</td>
                  <td className="p-2 text-right tabular-nums">{formatEUR(r.totalInterest)}</td>
                  <td className="p-2 text-right tabular-nums">{formatEUR(r.totalCost)}</td>
                  <td className="p-2 text-right tabular-nums">{r.taeg.toFixed(2)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          {locale === "pt"
            ? "Comparação usa os valores atuais do simulador (montante, prazo, indexante e seguros). Spreads por LTV são extraídos de cada oferta."
            : "Comparison uses the current simulator values (amount, term, index and insurance). Spreads by LTV come from each offer."}
        </p>
      </CardContent>
    </Card>
  );
}
