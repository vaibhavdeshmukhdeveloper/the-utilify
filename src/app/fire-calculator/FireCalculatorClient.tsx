"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Card } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MathFormula } from "@/components/MathFormula";
import { triggerConfetti } from "@/lib/confetti";
import { 
  Flame, 
  Target, 
  Copy, 
  CheckCircle2
} from "lucide-react";
import { toast } from "sonner";
import { useCurrency, formatCurrencyValue, formatNumberWithCurrency } from "@/lib/currency";
import { CurrencySelector } from "@/components/CurrencySelector";
import { getUIStrings, Locale } from "@/lib/i18n/ui-strings";

export interface FireCalculatorClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function FireCalculatorClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: FireCalculatorClientProps = {}) {
  const { currency, setCurrency, info: currencyInfo, format: formatCurrency } = useCurrency();
  const ui = getUIStrings((lang as Locale) || "en");
  const strings = ui.fireCalculator;
  const isEs = lang === "es";
  const isPt = lang === "pt";

  const [annualExpensesStr, setAnnualExpensesStr] = useState<string>("48,000");
  const [currentNetWorthStr, setCurrentNetWorthStr] = useState<string>("100,000");
  const [monthlySavingsStr, setMonthlySavingsStr] = useState<string>("2,000");
  const [expectedReturn, setExpectedReturn] = useState<number>(10);
  const [expectedInflation, setExpectedInflation] = useState<number>(3.5);
  const [swr, setSwr] = useState<number>(4.0);
  const [copied, setCopied] = useState<boolean>(false);

  // Re-format currency inputs when currency switches (e.g., INR Lakhs vs Western thousands)
  useEffect(() => {
    const cleanNum = (s: string) => {
      const isNeg = s.startsWith("-");
      const raw = s.replace(/[^0-9.]/g, "");
      return (isNeg ? "-" : "") + formatNumberWithCurrency(raw, currency);
    };
    setAnnualExpensesStr((prev) => cleanNum(prev));
    setCurrentNetWorthStr((prev) => cleanNum(prev));
    setMonthlySavingsStr((prev) => cleanNum(prev));
  }, [currency]);

  const annualExpenses = useMemo(() => {
    return Math.max(0, parseFloat(annualExpensesStr.replace(/,/g, "")) || 0);
  }, [annualExpensesStr]);

  const currentNetWorth = useMemo(() => {
    return Math.max(0, parseFloat(currentNetWorthStr.replace(/,/g, "")) || 0);
  }, [currentNetWorthStr]);

  const monthlySavings = useMemo(() => {
    return parseFloat(monthlySavingsStr.replace(/,/g, "")) || 0;
  }, [monthlySavingsStr]);

  const handleStringInput = (setter: (v: string) => void, allowNegative = false) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const pattern = allowNegative ? /^-?[0-9,.]*$/ : /^[0-9,.]*$/;
    if (pattern.test(val)) {
      setter(val);
    }
  };

  const handleInputBlur = (value: string, setter: (v: string) => void) => () => {
    const raw = value.replace(/,/g, "").trim();
    if (raw === "" || isNaN(Number(raw))) {
      setter("0");
    } else {
      setter(formatNumberWithCurrency(raw, currency));
    }
  };

  // Computations
  const calculations = useMemo(() => {
    const swrDecimal = swr / 100;
    const fireNumber = swrDecimal > 0 ? Math.round(annualExpenses / swrDecimal) : 0;
    const leanFireNumber = Math.round(fireNumber * 0.75);
    const fatFireNumber = Math.round(fireNumber * 1.25);
    const baristaFireNumber = Math.round(fireNumber * 0.5);

    // Real CAGR (adjusted for inflation) compounded monthly
    const inflationFactor = Math.max(0.01, 1 + (expectedInflation || 0) / 100);
    const realReturnRate = (1 + (expectedReturn || 0) / 100) / inflationFactor - 1;
    const monthlyRealRate = Math.pow(Math.max(0, 1 + realReturnRate), 1 / 12) - 1;

    // Simulation of compounding growth to target
    let months = 0;
    let balance = currentNetWorth;
    const maxMonths = 1200; // 100 years max

    if (annualExpenses <= 0) {
      months = 0;
    } else if (balance >= fireNumber) {
      months = 0;
    } else {
      while (balance < fireNumber && months < maxMonths) {
        balance = balance * (1 + monthlyRealRate) + monthlySavings;
        months++;
      }
    }

    const yearsToFire = annualExpenses <= 0 ? "--" : months >= maxMonths ? "100+" : (months / 12).toFixed(1);
    const currentProgress = fireNumber > 0 ? Math.min(100, Math.round((currentNetWorth / fireNumber) * 100)) : 0;
    const annualPassiveIncome = Math.round(fireNumber * swrDecimal);
    const targetDate = new Date();
    targetDate.setDate(1);
    targetDate.setMonth(targetDate.getMonth() + months);
    const dateLocale = lang === "es" ? "es-ES" : lang === "pt" ? "pt-BR" : "en-US";
    const targetDateFormatted = annualExpenses <= 0
      ? ""
      : months >= maxMonths
      ? strings.horizonExceeds100
      : targetDate.toLocaleDateString(dateLocale, { month: "short", year: "numeric" });

    let statusMessage = "";
    if (annualExpenses <= 0) {
      statusMessage = strings.statusInvalidExpenses;
    } else if (currentNetWorth >= fireNumber) {
      statusMessage = strings.statusAlreadyMet;
    } else if (monthlySavings < 0 && (currentNetWorth * monthlyRealRate + monthlySavings <= 0)) {
      statusMessage = strings.statusNegativeSavings;
    } else if (months >= maxMonths) {
      statusMessage = strings.statusExceeds100;
    }

    return {
      fireNumber,
      leanFireNumber,
      fatFireNumber,
      baristaFireNumber,
      months,
      yearsToFire,
      currentProgress,
      annualPassiveIncome,
      targetDateFormatted,
      statusMessage,
      realReturnRate: (realReturnRate * 100).toFixed(1)
    };
  }, [annualExpenses, currentNetWorth, monthlySavings, expectedReturn, expectedInflation, swr, strings, lang]);

  const reset = () => {
    if (currency === "INR") {
      setAnnualExpensesStr(formatNumberWithCurrency("1200000", currency));
      setCurrentNetWorthStr(formatNumberWithCurrency("2500000", currency));
      setMonthlySavingsStr(formatNumberWithCurrency("50000", currency));
    } else {
      setAnnualExpensesStr(formatNumberWithCurrency("48000", currency));
      setCurrentNetWorthStr(formatNumberWithCurrency("100000", currency));
      setMonthlySavingsStr(formatNumberWithCurrency("2000", currency));
    }
    setExpectedReturn(10);
    setExpectedInflation(3.5);
    setSwr(4.0);
  };

  const handleCopySummary = () => {
    const fireUrl = isEs ? "https://www.theutilify.com/es/fire-calculator" : isPt ? "https://www.theutilify.com/pt/fire-calculator" : "https://www.theutilify.com/fire-calculator";
    const text = isEs
      ? `🔥 Mi Plan FIRE (The Utilify)
• Número FIRE Objetivo: ${formatCurrencyValue(calculations.fireNumber, currency)}
• Tasa de Retiro Seguro: ${swr.toFixed(1)}%
• Tiempo Estimado para FIRE: ${calculations.yearsToFire} ${strings.years}${calculations.targetDateFormatted ? ` (${calculations.targetDateFormatted})` : ""}
• Lean FIRE (75%): ${formatCurrencyValue(calculations.leanFireNumber, currency)}
• Fat FIRE (125%): ${formatCurrencyValue(calculations.fatFireNumber, currency)}
Calcula el tuyo: ${fireUrl}`
      : isPt
      ? `🔥 Meu Plano FIRE (The Utilify)
• Número FIRE Alvo: ${formatCurrencyValue(calculations.fireNumber, currency)}
• Taxa de Retirada Segura: ${swr.toFixed(1)}%
• Tempo Estimado para FIRE: ${calculations.yearsToFire} ${strings.years}${calculations.targetDateFormatted ? ` (${calculations.targetDateFormatted})` : ""}
• Lean FIRE (75%): ${formatCurrencyValue(calculations.leanFireNumber, currency)}
• Fat FIRE (125%): ${formatCurrencyValue(calculations.fatFireNumber, currency)}
Calcule o seu: ${fireUrl}`
      : `🔥 My FIRE Plan (The Utilify)
• Target FIRE Number: ${formatCurrencyValue(calculations.fireNumber, currency)}
• Safe Withdrawal Rate: ${swr.toFixed(1)}%
• Estimated Time to FIRE: ${calculations.yearsToFire} Years${calculations.targetDateFormatted ? ` (${calculations.targetDateFormatted})` : ""}
• Lean FIRE (75%): ${formatCurrencyValue(calculations.leanFireNumber, currency)}
• Fat FIRE (125%): ${formatCurrencyValue(calculations.fatFireNumber, currency)}
Calculate yours: ${fireUrl}`;

    navigator.clipboard?.writeText(text);
    setCopied(true);
    triggerConfetti();
    toast.success(strings.copied);
    setTimeout(() => setCopied(false), 2500);
  };

  const howToUse = [
    { step: "Enter Annual Spending", description: "Input your estimated annual household living expenses in retirement." },
    { step: "Set Growth & Savings", description: "Adjust your current savings, monthly contributions, and expected investment CAGR." },
    { step: "Analyze FIRE Tiers", description: "Review your target Lean, Standard, and Fat FIRE milestones and retirement timeline." },
  ];

  const faqs = [
    {
      question: "What is the 4% Rule in FIRE planning?",
      answer: "Based on the landmark Trinity Study, the 4% Rule states that an investor can safely withdraw 4% of their initial portfolio value in the first year of retirement, adjusting for inflation annually, with a 95%+ probability of never running out of money over a 30-year horizon."
    },
    {
      question: "How is the FIRE Number calculated?",
      answer: "Your FIRE Number is calculated by dividing your annual expenses by your Safe Withdrawal Rate (SWR). At a standard 4% SWR, this is equivalent to multiplying your annual living expenses by 25 (FIRE Number = Annual Expenses × 25)."
    },
    {
      question: "What is the difference between Lean FIRE, Standard FIRE, and Fat FIRE?",
      answer: "Lean FIRE targets a minimalist lifestyle (~75% of baseline spending), Standard FIRE covers your current lifestyle (100%), and Fat FIRE provides an abundant budget with luxury travel and higher discretionary spending (~125%+ of baseline)."
    },
    {
      question: "How does inflation affect my FIRE calculations?",
      answer: "Our calculator computes your real return using the Fisher equation: Real Return = (1 + Nominal Return) / (1 + Inflation) - 1. This ensures your target reflects true purchasing power in future dollars."
    }
  ];

  const relatedTools = [
    { name: "SIP Calculator", href: "/sip-calculator" },
    { name: "Investment Calculator", href: "/investment-calculator" },
    { name: "Date Calculator", href: "/date-calculator" },
    { name: "Age Calculator", href: "/age-calculator" },
  ];

  const yearSuffix = isEs ? "año" : isPt ? "ano" : "yr";
  const monthSuffix = isEs ? "mes" : isPt ? "mês" : "mo";
  const presets = currency === "INR" ? [
    { label: `Lean FIRE (₹6L/${yearSuffix})`, exp: 600000, pmt: 25000 },
    { label: `Standard FIRE (₹12L/${yearSuffix})`, exp: 1200000, pmt: 50000 },
    { label: `Fat FIRE (₹25L/${yearSuffix})`, exp: 2500000, pmt: 100000 },
  ] : [
    { label: `Lean (${currencyInfo.symbol}36k/${yearSuffix})`, exp: 36000, pmt: 1500 },
    { label: `Standard (${currencyInfo.symbol}60k/${yearSuffix})`, exp: 60000, pmt: 2500 },
    { label: `Fat (${currencyInfo.symbol}120k/${yearSuffix})`, exp: 120000, pmt: 5000 },
  ];

  const mult = swr > 0 ? 100 / swr : 25;
  const swrMultiplier = Number.isInteger(mult) ? String(mult) : mult.toFixed(1);

  return (
    <ToolLayout
      title={customTitle || "FIRE Calculator"}
      description={customDescription || "Calculate your Financial Independence Retire Early (FIRE) number, annual spending targets, and milestone years using the 4% safe withdrawal rule."}
      summaryDefinition={customSummaryDefinition || "A FIRE calculator computes the total investment corpus required to achieve Financial Independence and Retire Early. By applying safe withdrawal rates (3.5%–4%) and inflation-adjusted compound growth, it models the exact timeline until passive portfolio withdrawals cover all living expenses."}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
    >
      <div className="w-full max-w-5xl mx-auto space-y-5 sm:space-y-6">
        {/* Top Summary Header Banner */}
        <div className="bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-primary/10 border border-orange-500/20 rounded-2xl sm:rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1.5 text-center md:text-left">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[11px] font-black uppercase tracking-wider">
              <Flame className="w-3.5 h-3.5" /> {isEs ? `Regla del ${swr.toFixed(1)}% de Retiro Seguro` : isPt ? `Regra dos ${swr.toFixed(1)}% de Retirada Segura` : `${swr.toFixed(1)}% Safe Withdrawal Rule`}
            </div>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
              {formatCurrencyValue(calculations.fireNumber, currency)}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {strings.targetPortfolioDesc(formatCurrencyValue(annualExpenses, currency))}
            </p>
            {calculations.statusMessage && (
              <p className="text-xs text-amber-500 dark:text-amber-400 font-bold mt-1">
                {calculations.statusMessage}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full md:w-auto">
            <div className="text-center bg-card/80 backdrop-blur border rounded-xl px-4 py-2.5 w-full sm:w-auto">
              <span className="text-[10px] text-muted-foreground uppercase font-bold block">{strings.estimatedTimeToFire}</span>
              <span className="text-xl sm:text-2xl font-black text-primary">{calculations.yearsToFire} {strings.years}</span>
              <span className="text-[10px] text-muted-foreground block">{calculations.targetDateFormatted}</span>
            </div>
            <Button
              onClick={handleCopySummary}
              className="rounded-xl h-11 px-4 text-xs sm:text-sm font-bold gap-1.5 w-full sm:w-auto bg-orange-600 hover:bg-orange-700 text-white shadow-md shadow-orange-500/20"
            >
              {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? strings.copied : strings.copyPlan}
            </Button>
          </div>
        </div>

        {/* Quick Strategy Presets + Currency Selector */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2.5 bg-muted/30 border rounded-xl sm:rounded-2xl">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-muted-foreground px-1.5">{ui.common.presets}</span>
            {presets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setAnnualExpensesStr(formatNumberWithCurrency(String(preset.exp), currency));
                  setMonthlySavingsStr(formatNumberWithCurrency(String(preset.pmt), currency));
                }}
                className={`text-xs px-2.5 py-1 rounded-lg border font-bold transition-all cursor-pointer ${
                  annualExpenses === preset.exp
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-card hover:bg-muted text-foreground border-border/60"
                }`}
              >
                {preset.label}
              </button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={reset}
              className="text-xs font-bold rounded-lg text-muted-foreground hover:text-foreground h-7 px-2"
            >
              {strings.resetButton}
            </Button>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <span className="text-xs text-muted-foreground font-semibold hidden sm:inline">{ui.common.currency}</span>
            <CurrencySelector value={currency} onChange={setCurrency} size="sm" />
          </div>
        </div>

        {/* Main Grid: Inputs vs Tiers */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Inputs */}
          <div className="lg:col-span-7 space-y-4">
            <Card className="p-4 sm:p-5 rounded-2xl border bg-card space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="font-black text-base text-foreground flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-primary" /> {strings.financialAssumptions}
                </h3>
                <span className="text-xs text-muted-foreground font-mono">{strings.realReturnRate}: ~{calculations.realReturnRate}%</span>
              </div>

              {/* Annual Expenses */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold">
                  <label className="text-foreground">{strings.annualExpenses}</label>
                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                      {currencyInfo.symbol}
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={annualExpensesStr}
                      onChange={handleStringInput(setAnnualExpensesStr)}
                      onBlur={handleInputBlur(annualExpensesStr, setAnnualExpensesStr)}
                      className="h-8 pl-6 pr-2 font-mono font-bold text-right rounded-lg text-xs bg-background border"
                    />
                  </div>
                </div>
                <Slider
                  value={[Math.min(currency === "INR" ? 10000000 : 250000, Math.max(currency === "INR" ? 100000 : 12000, annualExpenses))]}
                  onValueChange={(val) => {
                    const num = Array.isArray(val) ? val[0] : val;
                    setAnnualExpensesStr(formatNumberWithCurrency(String(num), currency));
                  }}
                  min={currency === "INR" ? 100000 : 12000}
                  max={currency === "INR" ? 10000000 : 250000}
                  step={currency === "INR" ? 25000 : 1000}
                  className="py-1"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{formatCurrencyValue(currency === "INR" ? 100000 : 12000, currency)}/{yearSuffix}</span>
                  <span>{formatCurrencyValue(currency === "INR" ? 10000000 : 250000, currency)}/{yearSuffix}</span>
                </div>
              </div>

              {/* Current Net Worth */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold">
                  <label className="text-foreground">{strings.currentNetWorth}</label>
                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                      {currencyInfo.symbol}
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={currentNetWorthStr}
                      onChange={handleStringInput(setCurrentNetWorthStr)}
                      onBlur={handleInputBlur(currentNetWorthStr, setCurrentNetWorthStr)}
                      className="h-8 pl-6 pr-2 font-mono font-bold text-right rounded-lg text-xs bg-background border"
                    />
                  </div>
                </div>
                <Slider
                  value={[Math.min(currency === "INR" ? 50000000 : 1000000, Math.max(0, currentNetWorth))]}
                  onValueChange={(val) => {
                    const num = Array.isArray(val) ? val[0] : val;
                    setCurrentNetWorthStr(formatNumberWithCurrency(String(num), currency));
                  }}
                  min={0}
                  max={currency === "INR" ? 50000000 : 1000000}
                  step={currency === "INR" ? 100000 : 5000}
                  className="py-1"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{formatCurrencyValue(0, currency)}</span>
                  <span>{formatCurrencyValue(currency === "INR" ? 50000000 : 1000000, currency)}+</span>
                </div>
              </div>

              {/* Monthly Savings */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold">
                  <label className="text-foreground">{strings.monthlySavings}</label>
                  <div className="relative w-36">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                      {currencyInfo.symbol}
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={monthlySavingsStr}
                      onChange={handleStringInput(setMonthlySavingsStr, true)}
                      onBlur={handleInputBlur(monthlySavingsStr, setMonthlySavingsStr)}
                      className="h-8 pl-6 pr-2 font-mono font-bold text-right rounded-lg text-xs bg-background border"
                    />
                  </div>
                </div>
                <Slider
                  value={[Math.min(currency === "INR" ? 500000 : 20000, Math.max(currency === "INR" ? -100000 : -5000, monthlySavings))]}
                  onValueChange={(val) => {
                    const num = Array.isArray(val) ? val[0] : val;
                    setMonthlySavingsStr(formatNumberWithCurrency(String(num), currency));
                  }}
                  min={currency === "INR" ? -100000 : -5000}
                  max={currency === "INR" ? 500000 : 20000}
                  step={currency === "INR" ? 1000 : 100}
                  className="py-1"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>{formatCurrencyValue(currency === "INR" ? -100000 : -5000, currency)}/{monthSuffix}</span>
                  <span>{formatCurrencyValue(currency === "INR" ? 500000 : 20000, currency)}/{monthSuffix}</span>
                </div>
              </div>

              {/* Expected Return & Inflation (Side-by-Side) */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase">{strings.expectedReturn}</label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      value={expectedReturn}
                      onChange={(e) => setExpectedReturn(parseFloat(e.target.value) || 0)}
                      className="rounded-xl font-bold font-mono h-9 text-xs sm:text-sm"
                    />
                    <span className="text-xs font-bold text-muted-foreground">%</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase">{strings.expectedInflation}</label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      value={expectedInflation}
                      onChange={(e) => setExpectedInflation(parseFloat(e.target.value) || 0)}
                      className="rounded-xl font-bold font-mono h-9 text-xs sm:text-sm"
                    />
                    <span className="text-xs font-bold text-muted-foreground">%</span>
                  </div>
                </div>
              </div>

              {/* Safe Withdrawal Rate */}
              <div className="space-y-1.5 pt-2 border-t">
                <div className="flex justify-between items-center text-xs font-bold">
                  <label className="text-foreground">{strings.swr}</label>
                  <span className="text-orange-500 font-mono font-black">{swr.toFixed(1)}% ({swr > 0 ? (100 / swr).toFixed(1) : 0}x)</span>
                </div>
                <Slider
                  value={[swr]}
                  onValueChange={(val) => setSwr(Array.isArray(val) ? val[0] : val)}
                  min={2.5}
                  max={5.0}
                  step={0.1}
                  className="py-1"
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>2.5% ({isEs ? "Ultra Seguro" : isPt ? "Ultraseguro" : "Ultra-Safe"})</span>
                  <span>4.0% ({isEs ? "Regla Trinity" : isPt ? "Regra Trinity" : "Trinity Rule"})</span>
                  <span>5.0% ({isEs ? "Agresivo" : isPt ? "Agressivo" : "Aggressive"})</span>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column: FIRE Tiers & Progress */}
          <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
            {/* Progress Card */}
            <Card className="p-4 sm:p-5 rounded-2xl border bg-card space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs text-foreground uppercase tracking-wider">{strings.currentProgress}</h4>
                <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {calculations.currentProgress}% {strings.funded}
                </span>
              </div>
              <div className="w-full bg-muted/60 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-orange-500 to-amber-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, calculations.currentProgress)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-muted-foreground font-medium">
                <span>{strings.currentLabel}: {formatCurrencyValue(currentNetWorth, currency)}</span>
                <span>{strings.targetLabel}: {formatCurrencyValue(calculations.fireNumber, currency)}</span>
              </div>
            </Card>

            {/* FIRE Milestone Tiers */}
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-muted-foreground px-1">
                {strings.milestoneTiers}
              </h4>

              {/* Lean FIRE */}
              <Card className="p-3.5 sm:p-4 rounded-xl border bg-card/60 hover:bg-card transition-all flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="font-black text-xs sm:text-sm text-foreground">{strings.leanFire}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{strings.tierSubtitles.lean}</p>
                </div>
                <div className="text-right">
                  <span className="font-black font-mono text-sm sm:text-base text-foreground">
                    {formatCurrencyValue(calculations.leanFireNumber, currency)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {formatCurrencyValue(Math.round(annualExpenses * 0.75), currency)}/{yearSuffix}
                  </span>
                </div>
              </Card>

              {/* Standard FIRE */}
              <Card className="p-3.5 sm:p-4 rounded-xl border-2 border-orange-500/30 bg-orange-500/5 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-orange-500" />
                    <span className="font-black text-xs sm:text-sm text-foreground">{strings.standardFire}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{strings.tierSubtitles.standard}</p>
                </div>
                <div className="text-right">
                  <span className="font-black font-mono text-base sm:text-lg text-orange-600 dark:text-orange-400">
                    {formatCurrencyValue(calculations.fireNumber, currency)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {formatCurrencyValue(annualExpenses, currency)}/{yearSuffix}
                  </span>
                </div>
              </Card>

              {/* Fat FIRE */}
              <Card className="p-3.5 sm:p-4 rounded-xl border bg-card/60 hover:bg-card transition-all flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-violet-500" />
                    <span className="font-black text-xs sm:text-sm text-foreground">{strings.fatFire}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{strings.tierSubtitles.fat}</p>
                </div>
                <div className="text-right">
                  <span className="font-black font-mono text-sm sm:text-base text-foreground">
                    {formatCurrencyValue(calculations.fatFireNumber, currency)}
                  </span>
                  <span className="text-[10px] text-muted-foreground block">
                    {formatCurrencyValue(Math.round(annualExpenses * 1.25), currency)}/{yearSuffix}
                  </span>
                </div>
              </Card>
            </div>
          </div>
        </div>

        {/* Mathematical Formulas Card */}
        <Card className="p-6 sm:p-8 rounded-3xl border bg-card space-y-6 shadow-sm">
          <div className="flex items-center gap-3 border-b pb-4">
            <div className="p-2.5 rounded-xl bg-orange-500/10 text-orange-500">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-black text-lg text-foreground">
                {isEs ? "Demostración Matemática y Fórmulas de FIRE" : isPt ? "Demonstração Matemática e Fórmulas FIRE" : "FIRE Mathematical Proof & Formula Breakdown"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isEs ? "Gobernado por la Regla de Retiro Seguro y Crecimiento Compuesto" : isPt ? "Regido pela Regra de Retirada Segura e Crescimento Composto" : "Governed by the Safe Withdrawal Rule and Compound Annuity Growth"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-muted/40 border space-y-3">
              <h4 className="font-bold text-sm text-foreground">
                {isEs ? "1. Ecuación del Objetivo Estándar FIRE" : isPt ? "1. Equação do Objetivo Padrão FIRE" : "1. The Standard FIRE Target Equation"}
              </h4>
              <MathFormula formula={`\\text{FIRE Number} = \\frac{\\text{Annual Expenses}}{\\text{SWR}} = \\text{Annual Expenses} \\times ${swrMultiplier}`} />
              <p className="text-xs text-muted-foreground">
                {isEs
                  ? `Con una Tasa de Retiro Seguro (SWR) del ${swr.toFixed(1)}%, tu patrimonio objetivo equivale exactamente a ${swrMultiplier} veces tus gastos anuales de vida.`
                  : isPt
                  ? `Com uma Taxa de Retirada Segura (SWR) de ${swr.toFixed(1)}%, seu patrimônio objetivo equivale exatamente a ${swrMultiplier} vezes seus gastos anuais de vida.`
                  : `With a ${swr.toFixed(1)}% Safe Withdrawal Rate (SWR), your target corpus is exactly ${swrMultiplier} times your annual living expenses.`}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-muted/40 border space-y-3">
              <h4 className="font-bold text-sm text-foreground">
                {isEs ? "2. Ecuación de Fisher (Crecimiento Real Compuesto)" : isPt ? "2. Equação de Fisher (Crescimento Real Composto)" : "2. Fisher Equation (Real Compound Growth)"}
              </h4>
              <MathFormula formula="r_{\text{real}} = \frac{1 + r_{\text{nominal}}}{1 + i_{\text{inflation}}} - 1" />
              <p className="text-xs text-muted-foreground">
                {isEs
                  ? "Descuenta con precisión las ganancias nominales de la inversión frente a la inflación para mantener el poder adquisitivo."
                  : isPt
                  ? "Desconta com precisão os ganhos nominais dos investimentos contra a inflação para manter o poder de compra."
                  : "Accurately discounts nominal investment gains against consumer price inflation to maintain purchasing power."}
              </p>
            </div>
          </div>
        </Card>
      </div>
    </ToolLayout>
  );
}
