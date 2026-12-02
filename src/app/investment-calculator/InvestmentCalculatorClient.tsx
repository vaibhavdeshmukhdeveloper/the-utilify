"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { 
  TrendingUp, 
  RefreshCw, 
  DollarSign, 
  Calendar, 
  Percent, 
  Settings2, 
  ArrowRight, 
  Download, 
  Share2, 
  Target, 
  Wallet, 
  Clock, 
  Coins
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import dynamic from "next/dynamic";
import { MathFormula } from "@/components/MathFormula";
import { triggerConfetti } from "@/lib/confetti";
import { copyShareUrl } from "@/lib/share-utils";
import { getUIStrings, Locale } from "@/lib/i18n/ui-strings";
import { useCurrency, formatCurrencyValue, formatNumberWithCurrency } from "@/lib/currency";
import { CurrencySelector } from "@/components/CurrencySelector";

const DonutChart = dynamic(() => import("@/components/CalculatorCharts").then((m) => m.DonutChart), {
  ssr: false,
  loading: () => <div className="h-64 w-full flex items-center justify-center bg-muted/20 animate-pulse rounded-2xl" />
});

const GrowthChart = dynamic(() => import("@/components/CalculatorCharts").then((m) => m.GrowthChart), {
  ssr: false,
  loading: () => <div className="h-64 w-full flex items-center justify-center bg-muted/20 animate-pulse rounded-2xl" />
});

export type CalculationTarget = "end_amount" | "contribution" | "starting_amount" | "return_rate" | "length";

export interface YearlyBreakdown {
  year: number;
  principal: number;
  interest: number;
  balance: number;
  label?: string;
}

export interface InvestmentCalculatorClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

function getPeriodicRate(annualRate: number, compoundFreq: string, contribFreq: string): number {
  const p = contribFreq === "annually" ? 1 : 12;
  let m = 1;
  if (compoundFreq === "daily") m = 365;
  else if (compoundFreq === "monthly") m = 12;
  else if (compoundFreq === "quarterly") m = 4;
  else if (compoundFreq === "semiannually") m = 2;
  else if (compoundFreq === "annually") m = 1;

  if (annualRate === 0) return 0;
  const base = Math.max(0.000001, 1 + annualRate / m);
  return Math.pow(base, m / p) - 1;
}

function calcEndAmount(
  P: number,
  PMT: number,
  t: number,
  annualRate: number,
  compoundFreq: string,
  contribTiming: string,
  contribFreq: string
): number {
  const p = contribFreq === "annually" ? 1 : 12;
  const N = t * p;
  const i = getPeriodicRate(annualRate, compoundFreq, contribFreq);
  const timingFactor = contribTiming === "beginning" ? 1 : 0;

  if (i === 0) {
    return P + PMT * N;
  }

  const F = Math.pow(1 + i, N);
  const S = ((F - 1) / i) * (1 + i * timingFactor);
  return P * F + PMT * S;
}

export default function InvestmentCalculatorClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: InvestmentCalculatorClientProps = {}) {
  const currentLocale = (lang as Locale) || "en";
  const ui = getUIStrings(currentLocale);
  const strings = ui.investmentCalculator;
  const { currency, setCurrency, info: currencyInfo, format: formatCurrency } = useCurrency();

  // Calculation target tab
  const [calculationTarget, setCalculationTarget] = useState<CalculationTarget>("end_amount");

  // Input states
  const [targetAmount, setTargetAmount] = useState("200,000");
  const [initialAmount, setInitialAmount] = useState("20,000");
  const [additionalContribution, setAdditionalContribution] = useState("1,000");
  const [years, setYears] = useState("10");
  const [interestRate, setInterestRate] = useState("6");
  const [compoundFrequency, setCompoundFrequency] = useState("annually");
  const [contributionTiming, setContributionTiming] = useState("end");
  const [contributionFrequency, setContributionFrequency] = useState("monthly");

  const [result, setResult] = useState<{
    targetMode: CalculationTarget;
    mainTitle: string;
    mainValue: string;
    subNote?: string;
    targetBalance: string;
    startingAmount: string;
    totalContributions: string;
    totalInterest: string;
    rawStartingAmount: number;
    rawTotalContributions: number;
    rawTotalInterest: number;
    isLoss: boolean;
    breakdown: YearlyBreakdown[];
    displayYears: string;
  } | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);

  const formatNumber = (val: string) => {
    return formatNumberWithCurrency(val, currency);
  };

  const parseNumber = (val: string) => {
    return val.replace(/,/g, "");
  };

  // Re-format inputs whenever active currency / numbering system changes (e.g. INR Lakhs vs US Thousands)
  useEffect(() => {
    setTargetAmount((prev) => formatNumberWithCurrency(parseNumber(prev), currency));
    setInitialAmount((prev) => formatNumberWithCurrency(parseNumber(prev), currency));
    setAdditionalContribution((prev) => {
      const isNeg = prev.startsWith("-");
      const clean = parseNumber(prev.replace(/[^0-9.]/g, ""));
      const formatted = formatNumberWithCurrency(clean, currency);
      return (isNeg ? "-" : "") + formatted;
    });
  }, [currency]);

  const handleInputChange = (setter: (v: string) => void, allowNegative: boolean = false) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    const pattern = allowNegative ? /^-?[0-9,.]*$/ : /^[0-9,.]*$/;
    if (pattern.test(value)) {
      const rawValue = parseNumber(value);
      if (rawValue === "" || (allowNegative && rawValue === "-") || !isNaN(Number(rawValue)) || rawValue === "." || (allowNegative && rawValue === "-.")) {
        setter(formatNumber(rawValue));
      }
    }
  };

  // Parse deep link query parameters on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const currParam = params.get("currency") || params.get("curr");
        if (currParam) {
          setCurrency(currParam.toUpperCase());
        }

        const targetParam = params.get("target") || params.get("mode") || params.get("calc");
        const goal = params.get("targetAmount") || params.get("goal");
        const init = params.get("initial") || params.get("principal") || params.get("lumpSum");
        const contrib = params.get("contribution") || params.get("monthly") || params.get("pmt");
        const y = params.get("years") || params.get("duration") || params.get("term");
        const r = params.get("rate") || params.get("interest") || params.get("return");
        const compound = params.get("compound") || params.get("freq") || params.get("frequency");
        const timing = params.get("timing");
        const contribFreq = params.get("contribFreq") || params.get("interval");

        if (targetParam && ["end_amount", "contribution", "starting_amount", "return_rate", "length"].includes(targetParam)) {
          setCalculationTarget(targetParam as CalculationTarget);
        }
        if (goal && !isNaN(Number(goal.replace(/,/g, "")))) {
          setTargetAmount(formatNumberWithCurrency(goal.replace(/,/g, ""), currency));
        }
        if (init && !isNaN(Number(init.replace(/,/g, "")))) {
          setInitialAmount(formatNumberWithCurrency(init.replace(/,/g, ""), currency));
        }
        if (contrib && !isNaN(Number(contrib.replace(/,/g, "")))) {
          setAdditionalContribution(formatNumberWithCurrency(contrib.replace(/,/g, ""), currency));
        }
        if (y && !isNaN(Number(y))) {
          setYears(y);
        }
        if (r && !isNaN(Number(r))) {
          setInterestRate(r);
        }
        if (compound && ["annually", "semiannually", "quarterly", "monthly", "daily"].includes(compound)) {
          setCompoundFrequency(compound);
        }
        if (timing && (timing === "beginning" || timing === "end")) {
          setContributionTiming(timing);
        }
        if (contribFreq && (contribFreq === "monthly" || contribFreq === "annually")) {
          setContributionFrequency(contribFreq);
        }
      }
    } catch (e) {
      console.error("Error parsing investment parameters", e);
    }
  }, []);

  // Reactive Multi-Target Calculation Engine
  useEffect(() => {
    const rawTargetAmount = parseFloat(parseNumber(targetAmount));
    const rawInitialAmount = Math.max(0, parseFloat(parseNumber(initialAmount)) || 0);
    const rawContribution = parseFloat(parseNumber(additionalContribution)) || 0;
    const parsedYears = parseFloat(parseNumber(years)) || 0;
    const rawYears = parsedYears > 0 ? Math.min(100, Math.max(0.1, parsedYears)) : 0;
    const rawRate = Math.max(-0.9999, (parseFloat(parseNumber(interestRate)) || 0) / 100);

    const p = contributionFrequency === "annually" ? 1 : 12;
    const timingFactor = contributionTiming === "beginning" ? 1 : 0;

    let effP = rawInitialAmount;
    let effPMT = rawContribution;
    let effT = rawYears;
    let effRate = rawRate;
    let effFV = 0;

    let mainTitle = "";
    let mainValue = "";
    let subNote = "";

    const isEs = currentLocale === "es";
    const isPt = currentLocale === "pt";
    const yearUnit = strings.results.yearsOnly(2).replace(/^\d+\s*/, "").trim();
    const monthWord = isEs || isPt ? "Meses" : "Months";
    const unreachableLabel = isEs ? "Inalcanzable" : isPt ? "Inalcançável" : "Unreachable";
    const perpetualLabel = isEs ? "Fondo Perpetuo" : isPt ? "Fundo Perpétuo" : "Perpetual Fund";

    const formatHorizon = (t: number) => {
      if (t > 100) {
        return {
          val: `100+ ${yearUnit}`,
          note: isEs ? "El plazo requerido supera los 100 años al ritmo actual." : isPt ? "O prazo necessário ultrapassa 100 anos no ritmo atual." : "Target horizon exceeds 100 years at current parameters.",
        };
      }
      const totalMonths = Math.round(t * 12);
      const wholeY = Math.floor(totalMonths / 12);
      const remM = totalMonths % 12;
      if (remM === 0) {
        return {
          val: strings.results.yearsOnly(wholeY),
          note: "",
        };
      }
      const decimalYears = t.toFixed(3);
      const val = strings.results.yearsAndMonths(wholeY, remM);
      const note = `≈ ${decimalYears} ${yearUnit} (${(t * 12).toFixed(1)} ${monthWord})`;
      return { val, note };
    };

    let overrideTotalContributions: number | null = null;
    let depletedBreakdown: YearlyBreakdown[] | null = null;

    // Calculation by Target Mode
    if (calculationTarget === "end_amount") {
      if (rawYears <= 0 || (rawInitialAmount === 0 && rawContribution === 0)) {
        setResult(null);
        return;
      }
      effFV = calcEndAmount(effP, effPMT, effT, effRate, compoundFrequency, contributionTiming, contributionFrequency);
      mainTitle = strings.results.totalFutureWealth;
      if (effFV < 0 && effPMT < 0) {
        // Simulate period-by-period with $0 depletion floor so withdrawals stop at zero
        const i = getPeriodicRate(effRate, compoundFrequency, contributionFrequency);
        const totalPeriods = Math.max(1, Math.round(effT * p));
        let bal = effP;
        let actualContrib = 0;
        const rows: YearlyBreakdown[] = [];
        for (let period = 1; period <= totalPeriods; period++) {
          if (contributionTiming === "beginning") {
            const withdrawal = Math.min(bal, Math.abs(effPMT));
            bal = Math.max(0, bal - withdrawal);
            actualContrib -= withdrawal;
            bal = bal * (1 + i);
          } else {
            bal = bal * (1 + i);
            const withdrawal = Math.min(bal, Math.abs(effPMT));
            bal = Math.max(0, bal - withdrawal);
            actualContrib -= withdrawal;
          }
          if (period % p === 0) {
            const yr = period / p;
            const prinAtYr = effP + actualContrib;
            rows.push({
              year: yr,
              principal: prinAtYr,
              interest: bal - prinAtYr,
              balance: bal,
              label: isEs ? `Año ${yr}` : isPt ? `Ano ${yr}` : `Year ${yr}`,
            });
          }
        }
        if (totalPeriods % p !== 0) {
          const totalMonths = Math.round(effT * 12);
          const wholeY = Math.floor(totalMonths / 12);
          const remM = totalMonths % 12;
          const prinFinal = effP + actualContrib;
          rows.push({
            year: Number(effT.toFixed(2)),
            principal: prinFinal,
            interest: bal - prinFinal,
            balance: bal,
            label: remM > 0 ? (isEs ? `Año ${wholeY} (Mes ${remM})` : isPt ? `Ano ${wholeY} (Mês ${remM})` : `Yr ${wholeY} (Mo ${remM})`) : (isEs ? `Año ${wholeY}` : isPt ? `Ano ${wholeY}` : `Year ${wholeY}`),
          });
        }
        effFV = bal;
        overrideTotalContributions = actualContrib;
        depletedBreakdown = rows;
        subNote = isEs ? "Tu cartera se agota a cero antes de finalizar el plazo debido a que los retiros superan el crecimiento." : isPt ? "Sua carteira se esgotará antes de terminar o prazo porque os resgates superam o rendimento." : "Your portfolio depletes to zero before the end of the duration due to withdrawals exceeding growth.";
      }
      mainValue = formatCurrency(effFV);
    } else if (calculationTarget === "contribution") {
      if (rawYears <= 0 || isNaN(rawTargetAmount) || rawTargetAmount < 0) {
        setResult(null);
        return;
      }
      effFV = rawTargetAmount;
      const N = effT * p;
      const i = getPeriodicRate(effRate, compoundFrequency, contributionFrequency);
      if (i === 0) {
        effPMT = (effFV - effP) / N;
      } else {
        const F = Math.pow(1 + i, N);
        const S = ((F - 1) / i) * (1 + i * timingFactor);
        effPMT = S !== 0 ? (effFV - effP * F) / S : 0;
      }
      mainTitle = strings.results.neededContribution;
      const freqSuffix = contributionFrequency === "annually" ? ` / ${strings.labels.year}` : ` / ${strings.labels.month}`;
      mainValue = formatCurrency(effPMT) + freqSuffix;
      if (effPMT < 0) {
        subNote = isEs ? `Tu capital inicial ya supera el objetivo. Puedes retirar ${formatCurrency(Math.abs(Math.round(effPMT)))}${freqSuffix} y aun así alcanzar tu meta.` : isPt ? `Seu investimento inicial já supera o objetivo. Você pode resgatar ${formatCurrency(Math.abs(Math.round(effPMT)))}${freqSuffix} e ainda assim atingir sua meta.` : `Your starting deposit exceeds your target. You can withdraw ${formatCurrency(Math.abs(Math.round(effPMT)))}${freqSuffix} while still meeting your target.`;
      }
    } else if (calculationTarget === "starting_amount") {
      if (rawYears <= 0 || isNaN(rawTargetAmount) || rawTargetAmount < 0) {
        setResult(null);
        return;
      }
      effFV = rawTargetAmount;
      const N = effT * p;
      const i = getPeriodicRate(effRate, compoundFrequency, contributionFrequency);
      if (i === 0) {
        effP = effFV - effPMT * N;
      } else {
        const F = Math.pow(1 + i, N);
        const S = ((F - 1) / i) * (1 + i * timingFactor);
        effP = F !== 0 ? (effFV - effPMT * S) / F : 0;
      }
      mainTitle = strings.results.neededStartingAmount;
      if (effP <= 0) {
        const excessFV = calcEndAmount(0, effPMT, effT, effRate, compoundFrequency, contributionTiming, contributionFrequency) - effFV;
        effP = 0;
        effFV = calcEndAmount(0, effPMT, effT, effRate, compoundFrequency, contributionTiming, contributionFrequency);
        mainValue = formatCurrency(0);
        subNote = isEs ? `¡No se requiere capital inicial! Solo tus aportes periódicos superan el objetivo por ${formatCurrency(Math.abs(Math.round(excessFV)))}.` : isPt ? `Nenhum investimento inicial necessário! Apenas seus aportes periódicos já superam o objetivo por ${formatCurrency(Math.abs(Math.round(excessFV)))}.` : `No initial capital required! Your regular contributions alone exceed the target by ${formatCurrency(Math.abs(Math.round(excessFV)))}.`;
      } else {
        mainValue = formatCurrency(effP);
      }
    } else if (calculationTarget === "return_rate") {
      if (rawYears <= 0 || isNaN(rawTargetAmount) || rawTargetAmount < 0 || (rawInitialAmount === 0 && rawContribution === 0)) {
        setResult(null);
        return;
      }
      effFV = rawTargetAmount;
      if (effP <= 0 && effPMT <= 0 && effFV > 0) {
        mainTitle = strings.results.neededReturnRate;
        mainValue = unreachableLabel;
        subNote = isEs ? "No es posible alcanzar un objetivo positivo sin capital inicial ni depósitos." : isPt ? "Não é possível atingir uma meta positiva sem capital inicial nem depósitos." : "Cannot reach a positive target without starting capital or deposits.";
        effRate = 0;
        effFV = calcEndAmount(effP, effPMT, effT, effRate, compoundFrequency, contributionTiming, contributionFrequency);
      } else {
        // Bisection numerical solver for annual return rate with overflow guard & coarse grid for withdrawals
        const lowBound = -0.99;
        let highBound = 10.0;
        while (highBound > 0.05 && !Number.isFinite(calcEndAmount(effP, effPMT, effT, highBound, compoundFrequency, contributionTiming, contributionFrequency))) {
          highBound /= 2;
        }

        const evalFV = (r: number) => calcEndAmount(effP, effPMT, effT, r, compoundFrequency, contributionTiming, contributionFrequency);
        let bracketLow = lowBound;
        let bracketHigh = highBound;
        let foundBracket = false;

        if (effPMT < 0) {
          const steps = 120;
          let prevR = lowBound;
          let prevVal = evalFV(prevR) - effFV;
          for (let k = 1; k <= steps; k++) {
            const curR = lowBound + ((highBound - lowBound) * k) / steps;
            const curVal = evalFV(curR) - effFV;
            if (Number.isFinite(prevVal) && Number.isFinite(curVal) && (prevVal === 0 || curVal === 0 || (prevVal < 0) !== (curVal < 0))) {
              bracketLow = prevR;
              bracketHigh = curR;
              foundBracket = true;
              break;
            }
            prevR = curR;
            prevVal = curVal;
          }
        } else {
          const fvLow = evalFV(lowBound);
          const fvHigh = evalFV(highBound);
          if (Number.isFinite(fvLow) && Number.isFinite(fvHigh) && effFV >= Math.min(fvLow, fvHigh) && effFV <= Math.max(fvLow, fvHigh)) {
            foundBracket = true;
          }
        }

        if (!foundBracket) {
          const fvLow = evalFV(lowBound);
          const fvHigh = evalFV(highBound);
          mainTitle = strings.results.neededReturnRate;
          if (Number.isFinite(fvLow) && effFV < Math.min(fvLow, Number.isFinite(fvHigh) ? fvHigh : fvLow)) {
            mainValue = "<-99%";
            subNote = isEs ? "El objetivo requiere una pérdida de capital superior al 99%." : isPt ? "A meta requer uma perda de capital superior a 99%." : "Target requires a capital loss exceeding 99%.";
            effRate = lowBound;
          } else {
            mainValue = highBound >= 10 ? ">1000%" : `>${Math.round(highBound * 100)}%`;
            subNote = isEs ? "El objetivo requiere una rentabilidad anualizada superior al límite máximo." : isPt ? "A meta requer uma rentabilidade anualizada superior ao limite máximo." : "Target requires an annualized return exceeding the maximum solver bound.";
            effRate = highBound;
          }
          const clampedFV = evalFV(effRate);
          if (Number.isFinite(clampedFV)) effFV = clampedFV;
        } else {
          let low = bracketLow;
          let high = bracketHigh;
          const isIncreasing = evalFV(high) >= evalFV(low);
          for (let iter = 0; iter < 100; iter++) {
            const mid = (low + high) / 2;
            const testFV = evalFV(mid);
            if (isIncreasing ? testFV < effFV : testFV > effFV) {
              low = mid;
            } else {
              high = mid;
            }
          }
          effRate = (low + high) / 2;
          mainTitle = strings.results.neededReturnRate;
          mainValue = (effRate * 100).toFixed(2) + "%";
          if (effRate < 0) {
            subNote = isEs ? "Se requiere una rentabilidad negativa (reducción de capital) porque tus depósitos totales superan el objetivo." : isPt ? "É necessário um retorno negativo (redução de capital) porque seus depósitos totais superam a meta." : "A negative return (capital drawdown) is required because total deposits exceed your target.";
          }
        }
      }
    } else if (calculationTarget === "length") {
      if (isNaN(rawTargetAmount) || rawTargetAmount < 0 || (rawInitialAmount === 0 && rawContribution === 0)) {
        setResult(null);
        return;
      }
      effFV = rawTargetAmount;
      const i = getPeriodicRate(effRate, compoundFrequency, contributionFrequency);

      // Scenario 1: Target already met and not withdrawing / losing value
      if (effP >= effFV && effPMT >= 0 && (effP === effFV || effRate >= 0)) {
        effT = 0;
        mainTitle = strings.results.neededLength;
        mainValue = strings.results.yearsOnly(0);
        subNote = isEs ? "Tu capital inicial ya cumple o supera el monto objetivo." : isPt ? "Seu investimento inicial já atinge ou ultrapassa a meta estipulada." : "Your starting capital already meets or exceeds your target amount.";
      } 
      // Scenario 2: Zero interest rate
      else if (effRate === 0 || i === 0) {
        if (effPMT === 0) {
          mainTitle = strings.results.neededLength;
          mainValue = unreachableLabel;
          subNote = isEs ? "Sin rentabilidad ni aportes, no es posible alcanzar el objetivo." : isPt ? "Sem rentabilidade nem aportes, a meta não pode ser alcançada." : "Without growth or contributions, the target cannot be reached.";
          effT = 0;
        } else {
          const N = (effFV - effP) / effPMT;
          if (N < 0) {
            mainTitle = strings.results.neededLength;
            mainValue = unreachableLabel;
            subNote = isEs
              ? (effPMT < 0 ? "No se puede alcanzar el objetivo porque los retiros agotan el saldo." : "No se puede alcanzar el objetivo con los parámetros actuales.")
              : isPt
              ? (effPMT < 0 ? "O objetivo não pode ser alcançado porque os resgates esgotam o saldo." : "O objetivo não pode ser alcançado com os parâmetros atuais.")
              : (effPMT < 0 ? "Target cannot be reached because withdrawals are depleting the balance." : "Target cannot be reached with the current parameters.");
            effT = 0;
          } else {
            effT = N / p;
            mainTitle = strings.results.neededLength;
            const { val, note } = formatHorizon(effT);
            mainValue = val;
            subNote = note;
            if (effT > 100) effT = 100;
          }
        }
      } 
      // Scenario 3: Lump sum only (no periodic additions/withdrawals)
      else if (effPMT === 0) {
        if (effFV > effP) {
          if (i <= 0 || effP <= 0) {
            mainTitle = strings.results.neededLength;
            mainValue = "N/A";
            subNote = isEs ? "Con rentabilidad negativa y sin aportes, el saldo disminuye y no puede alcanzar un objetivo mayor." : isPt ? "Com retorno negativo e sem aportes, o saldo diminui e não pode atingir uma meta maior." : "With negative returns and no contributions, the balance decreases and cannot reach a higher target.";
            effT = 0;
          } else {
            const N = Math.log(effFV / effP) / Math.log(1 + i);
            effT = N / p;
            mainTitle = strings.results.neededLength;
            if (effT > 100) {
              mainValue = `100+ ${yearUnit}`;
              subNote = isEs ? "El plazo requerido supera los 100 años con el rendimiento actual." : isPt ? "O prazo necessário ultrapassa 100 anos com o retorno atual." : "Target horizon exceeds 100 years at the current return rate.";
              effT = 100;
            } else {
              const { val, note } = formatHorizon(effT);
              mainValue = val;
              subNote = note;
            }
          }
        } else {
          if (i < 0 && effFV > 0 && effP > 0) {
            const N = Math.log(effFV / effP) / Math.log(1 + i);
            effT = N / p;
            mainTitle = strings.results.neededLength;
            if (effT > 100) {
              mainValue = `100+ ${yearUnit}`;
              subNote = isEs ? "El plazo requerido supera los 100 años con el rendimiento actual." : isPt ? "O prazo necessário ultrapassa 100 anos com o retorno atual." : "Target horizon exceeds 100 years at the current return rate.";
              effT = 100;
            } else {
              const { val, note } = formatHorizon(effT);
              mainValue = val;
              subNote = note;
            }
          } else {
            mainTitle = strings.results.neededLength;
            mainValue = "N/A";
            subNote = isEs ? "Con rentabilidad positiva y sin retiros, el saldo solo aumenta." : isPt ? "Com retornos positivos e sem resgates, o saldo só aumenta." : "With positive returns and no withdrawals, the balance only increases.";
            effT = 0;
          }
        }
      } 
      // Scenario 4: Periodic contribution or withdrawal with compounding
      else {
        const A = (effPMT * (1 + i * timingFactor)) / i;

        // Subcase 4A: Depletion / Drawdown (effFV < effP and effPMT < 0)
        if (effFV < effP && effPMT < 0) {
          // If principal growth exceeds or equals withdrawal rate, fund is perpetual
          if (i > 0 && effP + A >= 0) {
            mainTitle = strings.results.neededLength;
            mainValue = perpetualLabel;
            subNote = isEs ? "Tu cartera genera más rendimientos que los retiros periódicos, por lo que el saldo nunca se agotará hasta el objetivo." : isPt ? "Sua carteira gera mais rendimentos do que os resgates periódicos, portanto o saldo nunca se esgotará até a meta." : "Your portfolio generates more in investment returns than you withdraw, so the balance will never deplete to your target.";
            effT = 0;
          } else {
            // Withdrawals exceed growth; balance steadily draws down to effFV
            const ratio = effP + A !== 0 ? (effFV + A) / (effP + A) : -1;
            const N = ratio > 0 && 1 + i > 0 ? Math.log(ratio) / Math.log(1 + i) : -1;
            if (ratio <= 0 || N <= 0) {
              mainTitle = strings.results.neededLength;
              mainValue = unreachableLabel;
              subNote = isEs ? "El objetivo no se puede alcanzar con los parámetros actuales de retiros y rentabilidad." : isPt ? "O objetivo não pode ser alcançado com os parâmetros atuais de resgate e retorno." : "Target cannot be reached under the current withdrawal and return parameters.";
              effT = 0;
            } else {
              effT = N / p;
              mainTitle = strings.results.neededLength;
              if (effT > 100) {
                mainValue = `100+ ${yearUnit}`;
                subNote = isEs ? "El plazo requerido supera los 100 años con los parámetros actuales de retiro y rentabilidad." : isPt ? "O prazo necessário ultrapassa 100 anos com os parâmetros atuais de resgate e retorno." : "Target horizon exceeds 100 years at current withdrawal and return rate.";
                effT = 100;
              } else {
                const { val, note } = formatHorizon(effT);
                mainValue = val;
                subNote = note;
              }
            }
          }
        } 
        // Subcase 4B: Attempting to grow with withdrawals (effFV > effP and effPMT < 0)
        else if (effFV > effP && effPMT < 0) {
          if (i <= 0 || effP + A <= 0) {
            mainTitle = strings.results.neededLength;
            mainValue = unreachableLabel;
            subNote = isEs ? "El objetivo no se puede alcanzar porque los retiros periódicos superan el crecimiento de la cartera." : isPt ? "O objetivo não pode ser alcançado porque os resgates periódicos superam o crescimento da carteira." : "Target cannot be reached because periodic withdrawals exceed portfolio investment growth.";
            effT = 0;
          } else {
            const ratio = (effFV + A) / (effP + A);
            const N = ratio > 0 && 1 + i > 0 ? Math.log(ratio) / Math.log(1 + i) : -1;
            if (ratio <= 0 || N <= 0) {
              mainTitle = strings.results.neededLength;
              mainValue = unreachableLabel;
              subNote = isEs ? "El objetivo no se puede alcanzar con los parámetros actuales." : isPt ? "O objetivo não pode ser alcançado com os parâmetros atuais." : "Target cannot be reached under current parameters.";
              effT = 0;
            } else {
              effT = N / p;
              mainTitle = strings.results.neededLength;
              if (effT > 100) {
                mainValue = `100+ ${yearUnit}`;
                subNote = isEs ? "El plazo requerido supera los 100 años." : isPt ? "O prazo necessário ultrapassa 100 anos." : "Target horizon exceeds 100 years.";
                effT = 100;
              } else {
                const { val, note } = formatHorizon(effT);
                mainValue = val;
                subNote = note;
              }
            }
          }
        }
        // Subcase 4C: Standard accumulation or negative-rate drawdown with positive contributions
        else {
          const ratio = effP + A !== 0 ? (effFV + A) / (effP + A) : -1;
          const N = ratio > 0 && 1 + i > 0 ? Math.log(ratio) / Math.log(1 + i) : -1;
          mainTitle = strings.results.neededLength;
          if (ratio <= 0 || 1 + i <= 0 || N <= 0) {
            mainValue = "N/A";
            subNote = isEs
              ? "El objetivo no se puede alcanzar porque las pérdidas por rentabilidad negativa superan tus aportes periódicos."
              : isPt
              ? "O objetivo não pode ser alcançado porque as perdas por rentabilidade negativa superam seus aportes periódicos."
              : "Target cannot be reached because negative investment returns outweigh your periodic contributions.";
            effT = 0;
          } else {
            effT = N / p;
            if (effT > 100) {
              mainValue = `100+ ${yearUnit}`;
              subNote = isEs ? "El plazo requerido supera los 100 años al ritmo actual de aportes y rentabilidad." : isPt ? "O prazo necessário ultrapassa 100 anos no ritmo atual de aportes e rentabilidade." : "Target horizon exceeds 100 years at the current contribution and return rate.";
              effT = 100;
            } else {
              const { val, note } = formatHorizon(effT);
              mainValue = val;
              subNote = note;
            }
          }
        }
      }
    }

    // Build accumulation schedule and breakdown
    if (calculationTarget === "length" && (effT === 0 || effT === 100)) {
      const simulatedFV = calcEndAmount(effP, effPMT, effT, effRate, compoundFrequency, contributionTiming, contributionFrequency);
      if (Number.isFinite(simulatedFV)) {
        effFV = simulatedFV;
      }
    }

    const breakdown: YearlyBreakdown[] = depletedBreakdown ? [...depletedBreakdown] : [];
    const formatYearRowLabel = (y: number) => (isEs ? `Año ${y}` : isPt ? `Ano ${y}` : `Year ${y}`);

    if (!depletedBreakdown && effT <= 0) {
      breakdown.push({
        year: 0,
        principal: effP,
        interest: 0,
        balance: effP,
        label: isEs ? "Capital Inicial" : isPt ? "Capital Inicial" : "Starting Capital",
      });
    } else if (!depletedBreakdown) {
      for (let year = 1; year <= Math.floor(effT); year++) {
        const balanceAtYear = calcEndAmount(effP, effPMT, year, effRate, compoundFrequency, contributionTiming, contributionFrequency);
        const principalAtYear = effP + effPMT * (year * p);
        breakdown.push({
          year,
          principal: principalAtYear,
          interest: balanceAtYear - principalAtYear,
          balance: balanceAtYear,
          label: formatYearRowLabel(year),
        });
      }

      // If fractional year exists in length mode or custom duration
      const hasFractionalYear = effT > Math.floor(effT) && effT <= 100;
      if (hasFractionalYear) {
        const totalMonths = Math.round(effT * 12);
        const wholeY = Math.floor(totalMonths / 12);
        const remM = totalMonths % 12;
        if (remM > 0 || wholeY > Math.floor(effT)) {
          const finalLabel =
            remM > 0
              ? isEs
                ? `Año ${wholeY} (Mes ${remM})`
                : isPt
                ? `Ano ${wholeY} (Mês ${remM})`
                : `Yr ${wholeY} (Mo ${remM})`
              : formatYearRowLabel(wholeY);
          const finalPrincipal = effP + effPMT * (effT * p);
          breakdown.push({
            year: Number(effT.toFixed(2)),
            principal: finalPrincipal,
            interest: effFV - finalPrincipal,
            balance: effFV,
            label: finalLabel,
          });
        }
      }
    }

    const rawTotalContributions = overrideTotalContributions !== null ? overrideTotalContributions : effPMT * (effT * p);
    const totalPrincipalDeposited = effP + rawTotalContributions;
    const totalInterestEarned = effFV - totalPrincipalDeposited;

    setResult({
      targetMode: calculationTarget,
      mainTitle,
      mainValue,
      subNote,
      targetBalance: formatCurrencyValue(effFV, currency, { showSymbol: false }),
      startingAmount: formatCurrencyValue(effP, currency, { showSymbol: false }),
      totalContributions: formatCurrencyValue(rawTotalContributions, currency, { showSymbol: false }),
      totalInterest: formatCurrencyValue(totalInterestEarned, currency, { showSymbol: false }),
      rawStartingAmount: effP,
      rawTotalContributions,
      rawTotalInterest: totalInterestEarned,
      isLoss: totalInterestEarned < 0,
      breakdown,
      displayYears: effT.toFixed(1),
    });
  }, [
    calculationTarget,
    targetAmount,
    initialAmount,
    additionalContribution,
    years,
    interestRate,
    compoundFrequency,
    contributionTiming,
    contributionFrequency,
    currency,
    formatCurrency,
    strings,
    currentLocale,
  ]);

  const calculateInvestment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    triggerConfetti();

    if (resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    toast.success(
      currentLocale === "es"
        ? "¡Plan de inversión proyectado!"
        : currentLocale === "pt"
        ? "Plano de investimento projetado!"
        : "Investment Plan Projected!"
    );
  };

  const reset = () => {
    setTargetAmount(formatNumberWithCurrency("200000", currency));
    setInitialAmount(formatNumberWithCurrency("20000", currency));
    setAdditionalContribution(formatNumberWithCurrency("1000", currency));
    setYears("10");
    setInterestRate("6");
    setCompoundFrequency("annually");
    setContributionTiming("end");
    setContributionFrequency("monthly");
  };

  const exportToCsv = () => {
    if (!result || result.breakdown.length === 0) return;
    const sym = currencyInfo.symbol;
    const headers = [
      strings.results.periodHeader,
      `${strings.results.investedPrincipalCsv} (${sym})`,
      `${strings.results.interestEarnedCsv} (${sym})`,
      `${strings.results.totalBalanceCsv} (${sym})`
    ];
    const rows = result.breakdown.map((row) => [
      row.label || `Year ${row.year}`,
      Math.round(row.principal),
      Math.round(row.interest),
      Math.round(row.balance)
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `investment_${calculationTarget}_projection.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(
      currentLocale === "es"
        ? "¡Tabla de acumulación exportada a CSV!"
        : currentLocale === "pt"
        ? "Tabela de acumulação exportada para CSV!"
        : "Exported accumulation schedule to CSV!"
    );
  };

  const currentMathFormula = useMemo(() => {
    switch (calculationTarget) {
      case "contribution":
        return "\\text{PMT} = \\frac{\\text{FV} - P \\left(1 + \\frac{r}{m}\\right)^{mt}}{\\left[ \\frac{\\left(1 + \\frac{r}{m}\\right)^{mt} - 1}{\\left(1 + \\frac{r}{m}\\right)^{m/p} - 1} \\right] \\times (1 + i \\cdot \\text{timingFactor})}";
      case "starting_amount":
        return "P = \\frac{\\text{FV} - \\text{PMT} \\times \\left[ \\frac{\\left(1 + \\frac{r}{m}\\right)^{mt} - 1}{\\left(1 + \\frac{r}{m}\\right)^{m/p} - 1} \\right] \\times (1 + i \\cdot \\text{timingFactor})}{\\left(1 + \\frac{r}{m}\\right)^{mt}}";
      case "return_rate":
        return "\\text{Find } r \\text{ such that: } \\text{FV}(r) = P \\left(1 + \\frac{r}{m}\\right)^{mt} + \\text{PMT} \\times \\text{FVIFA}(r, m, p, t) = \\text{Target FV}";
      case "length":
        return "t = \\frac{\\ln\\left( \\frac{\\text{FV} + A}{P + A} \\right)}{p \\cdot \\ln(1 + i)}, \\quad \\text{where } A = \\frac{\\text{PMT} \\times (1 + i \\cdot \\text{timingFactor})}{i}";
      case "end_amount":
      default:
        return "A = P \\left(1 + \\frac{r}{m}\\right)^{mt} + \\text{PMT} \\times \\left[ \\frac{\\left(1 + \\frac{r}{m}\\right)^{mt} - 1}{\\left(1 + \\frac{r}{m}\\right)^{m/p} - 1} \\right] \\times (1 + i \\cdot \\text{timingFactor})";
    }
  }, [calculationTarget]);

  const howToUse = [
    { 
      step: "Select Calculation Goal", 
      description: "Choose whether you want to solve for End Wealth, Required Contribution, Initial Capital, Return Rate, or Investment Length." 
    },
    { 
      step: "Set Portfolio Values", 
      description: "Input your target financial metrics such as starting lump sum, duration in years, periodic additions, or target goal." 
    },
    { 
      step: "Fine-Tune Compounding", 
      description: "Select daily, monthly, quarterly, semiannual, or annual compounding frequencies and contribution timing (beginning or end)." 
    },
    { 
      step: "Analyze Trajectory", 
      description: "Explore interactive growth curves, donut asset breakdowns, annual schedules, and export high-resolution CSVs." 
    }
  ];

  const faqs = [
    { 
      question: "What calculation modes are supported in this Investment Calculator?", 
      answer: "The calculator supports 5 versatile targets matching professional financial planners: 1) End Amount (future value), 2) Additional Contribution (savings needed per month/year), 3) Starting Amount (initial deposit needed), 4) Return Rate (required annualized CAGR), and 5) Invest Length (time required to hit your target)."
    },
    { 
      question: "What is the difference between this and the SIP Calculator?", 
      answer: "The Investment Calculator is a comprehensive multi-variable suite. It models scenarios starting with substantial upfront lump sums compounded alongside recurring additions across custom compounding frequencies (daily, monthly, quarterly, semiannually, annually), whereas a standard SIP calculator models recurring monthly savings starting from zero."
    },
    { 
      question: "How does compounding frequency affect investment returns?", 
      answer: "The more frequently interest compounds within a year, the higher the effective annual return. Daily compounding produces slightly higher growth than monthly, which in turn outperforms quarterly and annual compounding due to interest earning interest sooner."
    },
    { 
      question: "What is the difference between Beginning and End contribution timing?", 
      answer: "Contributing at the beginning of each period (annuity due) gives each deposit an extra interval of compound growth, resulting in a higher ending balance compared to contributing at the end of the period (ordinary annuity)."
    }
  ];

  const relatedTools = [
    { name: "SIP Calculator", href: "/sip-calculator" },
    { name: "FIRE Calculator", href: "/fire-calculator" },
    { name: "Date Calculator", href: "/date-calculator" }
  ];

  const detailedContent = (
    <article className="space-y-6">
      <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200">
        <h4 className="font-bold text-base mb-2 text-amber-800 dark:text-amber-300">Important Financial Disclaimer</h4>
        <p className="text-sm leading-relaxed m-0">
          This Investment Growth Calculator is designed strictly for informational, educational, and financial simulation purposes. Projections represent idealized mathematical compounding and do not account for taxes, management fees, inflation, or market volatility. It does not constitute certified investment advice or personalized portfolio recommendations.
        </p>
      </div>

      <h3>Universal Multi-Mode Investment Modeling</h3>
      <p>
        Real-world investment planning requires flexibility: sometimes you know your final wealth goal and need to discover how much to save monthly, what initial principal is required, or what annualized rate of return is necessary to reach financial freedom. This tool solves all five key financial variables algebraically and through high-precision numerical algorithms.
      </p>

      <h4>Active Mode Mathematical Formula</h4>
      <p>
        Based on your currently selected calculation target (<strong>{strings.tabs[calculationTarget === "end_amount" ? "endAmount" : calculationTarget === "contribution" ? "contribution" : calculationTarget === "starting_amount" ? "startingAmount" : calculationTarget === "return_rate" ? "returnRate" : "length"]}</strong>), the model computes:
      </p>
      <div className="my-4 p-5 rounded-2xl bg-zinc-950 text-white border border-zinc-800 shadow-inner flex flex-col items-center justify-center overflow-x-auto">
        <MathFormula formula={currentMathFormula} />
      </div>

      <p>Where:</p>
      <ul>
        <li><strong>FV:</strong> Total accumulated future wealth balance.</li>
        <li><strong>P:</strong> Initial starting deposit (Principal).</li>
        <li><strong>PMT:</strong> Periodic recurring contribution per interval (monthly or annual).</li>
        <li><strong>r:</strong> Nominal annual interest rate (in decimal form).</li>
        <li><strong>m:</strong> Compounding frequency per year (365 for daily, 12 for monthly, 4 for quarterly, 2 for semiannual, 1 for annual).</li>
        <li><strong>p:</strong> Deposit frequency per year (12 for monthly, 1 for annual).</li>
        <li><strong>t:</strong> Total investment duration in years.</li>
        <li><strong>i:</strong> Effective interest rate per deposit interval: <MathFormula formula="i = \left(1 + \frac{r}{m}\right)^{m/p} - 1" displayMode={false} className="inline-block" /></li>
        <li><strong>timingFactor:</strong> 1 when contributing at the beginning of the period, or 0 when contributing at the end.</li>
      </ul>
    </article>
  );

  return (
    <ToolLayout
      title={customTitle || "Investment Calculator"}
      description={customDescription || "Universal compound interest planner: calculate end amount, required contribution, starting capital, return rate, or time horizon."}
      summaryDefinition={customSummaryDefinition || "An investment growth calculator determines any key parameter of an investment plan—end wealth, necessary periodic contribution, initial lump-sum capital, required annual return rate, or time horizon—with customizable compounding frequencies and timing."}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-6xl mx-auto space-y-5 sm:space-y-6">
        {/* Top Control Bar: Segmented Mode Switcher + Currency Selector */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="p-1 bg-zinc-100 dark:bg-zinc-900 rounded-xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1 shadow-xs flex-1">
            {[
              { id: "end_amount" as CalculationTarget, label: strings.tabs.endAmount, icon: TrendingUp },
              { id: "contribution" as CalculationTarget, label: strings.tabs.contribution, icon: DollarSign },
              { id: "starting_amount" as CalculationTarget, label: strings.tabs.startingAmount, icon: Wallet },
              { id: "return_rate" as CalculationTarget, label: strings.tabs.returnRate, icon: Percent },
              { id: "length" as CalculationTarget, label: strings.tabs.length, icon: Calendar },
            ].map((tab) => {
              const isActive = calculationTarget === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCalculationTarget(tab.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg sm:rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-white dark:bg-zinc-800 text-primary shadow-xs font-black border border-zinc-200 dark:border-zinc-700"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between md:justify-end shrink-0 gap-2">
            <span className="text-xs text-muted-foreground font-bold">{ui.common.currency}</span>
            <CurrencySelector value={currency} onChange={setCurrency} size="default" />
          </div>
        </div>

        {/* Main Grid: Inputs vs Results */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Inputs */}
          <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
            <form onSubmit={calculateInvestment} className="space-y-4">
              <Card className="p-4 sm:p-5 space-y-3.5 border-2 shadow-xs rounded-2xl">
                {/* Field 1: Target Amount (Shown when NOT solving for end_amount) */}
                {calculationTarget !== "end_amount" && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5" /> {strings.labels.targetAmount}
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
                        {currencyInfo.symbol}
                      </span>
                      <Input 
                        type="text" 
                        inputMode="numeric"
                        className="h-11 pl-7 pr-3 text-lg font-bold rounded-xl border-2 focus:border-primary transition-all bg-primary/5 dark:bg-primary/10 border-primary/30"
                        value={targetAmount} 
                        onChange={handleInputChange(setTargetAmount)} 
                      />
                    </div>
                  </div>
                )}

                {/* Field 2: Starting Capital (Shown when NOT solving for starting_amount) */}
                {calculationTarget !== "starting_amount" && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5" /> {strings.labels.startingAmount}
                    </Label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
                        {currencyInfo.symbol}
                      </span>
                      <Input 
                        type="text" 
                        inputMode="numeric"
                        className="h-11 pl-7 pr-3 text-lg font-bold rounded-xl border-2 focus:border-primary transition-all bg-zinc-50/50 dark:bg-zinc-900/50"
                        value={initialAmount} 
                        onChange={handleInputChange(setInitialAmount)} 
                      />
                    </div>
                  </div>
                )}

                {/* Field 3: Additional Contribution (Shown when NOT solving for contribution) */}
                {calculationTarget !== "contribution" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <DollarSign className="h-3.5 w-3.5" /> {strings.labels.additionalContribution}
                      </Label>
                      <div className="flex items-center p-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            const num = Math.abs(parseFloat(parseNumber(additionalContribution)) || 0);
                            setAdditionalContribution(formatNumber(String(num)));
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer ${
                            !additionalContribution.startsWith("-")
                              ? "bg-white dark:bg-zinc-700 text-emerald-600 dark:text-emerald-400 shadow-xs font-bold"
                              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                          }`}
                        >
                          {strings.labels.deposit}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const num = Math.abs(parseFloat(parseNumber(additionalContribution)) || 0);
                            if (num > 0) {
                              setAdditionalContribution("-" + formatNumber(String(num)));
                            } else {
                              setAdditionalContribution("-");
                            }
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] transition-all cursor-pointer ${
                            additionalContribution.startsWith("-")
                              ? "bg-white dark:bg-zinc-700 text-red-600 dark:text-red-400 shadow-xs font-bold"
                              : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                          }`}
                        >
                          {strings.labels.withdraw}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
                        {currencyInfo.symbol}
                      </span>
                      <Input 
                        type="text" 
                        inputMode="numeric"
                        className="h-11 pl-7 pr-3 text-lg font-bold rounded-xl border-2 focus:border-primary transition-all bg-zinc-50/50 dark:bg-zinc-900/50"
                        value={additionalContribution} 
                        onChange={handleInputChange(setAdditionalContribution, true)} 
                      />
                    </div>
                  </div>
                )}

                {/* Field 4 & 5: Duration and Rate (Side-by-side in grid for high density) */}
                <div className={`grid ${calculationTarget === "length" || calculationTarget === "return_rate" ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"} gap-3`}>
                  {calculationTarget !== "length" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5" /> {strings.labels.durationYears}
                      </Label>
                      <Input 
                        type="text" 
                        inputMode="numeric"
                        className="h-11 text-lg font-bold rounded-xl border-2 focus:border-primary transition-all bg-zinc-50/50 dark:bg-zinc-900/50"
                        value={years} 
                        onChange={handleInputChange(setYears)} 
                      />
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {[
                          { label: currentLocale === "es" || currentLocale === "pt" ? "5A" : "5Y", val: "5" },
                          { label: currentLocale === "es" || currentLocale === "pt" ? "10A" : "10Y", val: "10" },
                          { label: currentLocale === "es" || currentLocale === "pt" ? "15A" : "15Y", val: "15" },
                          { label: currentLocale === "es" || currentLocale === "pt" ? "20A" : "20Y", val: "20" },
                          { label: currentLocale === "es" || currentLocale === "pt" ? "30A" : "30Y", val: "30" },
                        ].map((chip) => (
                          <button
                            key={chip.val}
                            type="button"
                            onClick={() => setYears(chip.val)}
                            className={`text-[10px] px-1.5 py-0.5 rounded-md border transition-all cursor-pointer ${
                              years === chip.val
                                ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                                : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/50"
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {calculationTarget !== "return_rate" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Percent className="h-3.5 w-3.5" /> {strings.labels.returnRate}
                      </Label>
                      <Input 
                        type="text" 
                        inputMode="decimal"
                        className="h-11 text-lg font-bold rounded-xl border-2 focus:border-primary transition-all bg-zinc-50/50 dark:bg-zinc-900/50"
                        value={interestRate} 
                        onChange={handleInputChange(setInterestRate, true)} 
                      />
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {[
                          { label: "4%", val: "4" },
                          { label: "7%", val: "7" },
                          { label: "10%", val: "10" },
                          { label: "12%", val: "12" },
                        ].map((chip) => (
                          <button
                            key={chip.val}
                            type="button"
                            onClick={() => setInterestRate(chip.val)}
                            className={`text-[10px] px-1.5 py-0.5 rounded-md border transition-all cursor-pointer ${
                              interestRate === chip.val
                                ? "bg-primary text-primary-foreground border-primary font-bold shadow-xs"
                                : "bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground border-border/50"
                            }`}
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Advanced Compounding & Timing Settings */}
                <div className="pt-3 border-t space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-primary">
                    <Settings2 className="h-3.5 w-3.5" /> {strings.labels.advancedSettings}
                  </div>
                  
                  {/* Compounding Interval Select */}
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-bold uppercase text-muted-foreground">{strings.labels.compoundInterval}</Label>
                    <Select value={compoundFrequency} onValueChange={(val) => val && setCompoundFrequency(val)}>
                      <SelectTrigger className="h-10 rounded-xl border-2 font-medium text-xs sm:text-sm">
                        <SelectValue placeholder={currentLocale === "es" ? "Seleccionar frecuencia" : currentLocale === "pt" ? "Selecionar frequência" : "Select frequency"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="annually">{strings.labels.frequencies.annually}</SelectItem>
                        <SelectItem value="semiannually">{strings.labels.frequencies.semiannually}</SelectItem>
                        <SelectItem value="quarterly">{strings.labels.frequencies.quarterly}</SelectItem>
                        <SelectItem value="monthly">{strings.labels.frequencies.monthly}</SelectItem>
                        <SelectItem value="daily">{strings.labels.frequencies.daily}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Contribution Timing & Period */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold uppercase text-muted-foreground">{strings.labels.contributionTiming}</Label>
                      <RadioGroup value={contributionTiming} onValueChange={setContributionTiming} className="flex gap-4">
                        <div className="flex items-center space-x-1.5">
                          <RadioGroupItem value="beginning" id="beginning" />
                          <Label htmlFor="beginning" className="text-xs font-medium cursor-pointer capitalize">{strings.labels.beginning}</Label>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <RadioGroupItem value="end" id="end" />
                          <Label htmlFor="end" className="text-xs font-medium cursor-pointer capitalize">{strings.labels.end}</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-[11px] font-bold uppercase text-muted-foreground">{strings.labels.ofEach}</Label>
                      <RadioGroup value={contributionFrequency} onValueChange={setContributionFrequency} className="flex gap-4">
                        <div className="flex items-center space-x-1.5">
                          <RadioGroupItem value="monthly" id="monthly" />
                          <Label htmlFor="monthly" className="text-xs font-medium cursor-pointer capitalize">{strings.labels.month}</Label>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <RadioGroupItem value="annually" id="annually" />
                          <Label htmlFor="annually" className="text-xs font-medium cursor-pointer capitalize">{strings.labels.year}</Label>
                        </div>
                      </RadioGroup>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Submit & Reset CTAs */}
              <div className="flex gap-3">
                <Button type="submit" className="flex-1 h-12 text-base font-black shadow-md hover:shadow-lg transition-all rounded-xl">
                  <TrendingUp className="mr-2 h-5 w-5" /> {strings.labels.projectWealthButton}
                </Button>
                <Button type="button" onClick={reset} variant="outline" className="h-12 px-4 rounded-xl border-2" title={strings.labels.resetButton}>
                  <RefreshCw className="h-5 w-5" />
                </Button>
              </div>
            </form>
          </div>

          {/* Right Column: Results, Charts & Accumulation Schedule */}
          <div ref={resultsRef} className="lg:col-span-7 space-y-5 scroll-mt-24">
            {result ? (
              <div className="space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-300">
                {/* Main Hero Result Card */}
                <Card className="p-6 sm:p-7 bg-zinc-950 text-zinc-50 border-none shadow-xl rounded-2xl sm:rounded-3xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-6 opacity-10">
                    <TrendingUp className="h-28 w-28" />
                  </div>
                  <div className="relative z-10">
                    <div className="text-[11px] font-black uppercase tracking-[0.25em] text-zinc-400 mb-2">
                      {result.mainTitle}
                    </div>
                    <div className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white mb-3">
                      {result.mainValue}
                    </div>
                    {result.subNote && (
                      <p className="text-xs sm:text-sm text-amber-400 font-medium mb-4">
                        {result.subNote}
                      </p>
                    )}
                    
                    {/* Secondary Metrics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-5 border-t border-zinc-800/80">
                      {calculationTarget !== "end_amount" && (
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-0.5">
                            {strings.results.targetBalance}
                          </div>
                          <div className="text-base sm:text-lg font-bold text-white">
                            {formatCurrency(Math.round(parseFloat(parseNumber(targetAmount)) || 0))}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-0.5">
                          {strings.results.startingPrincipal}
                        </div>
                        <div className="text-base sm:text-lg font-bold text-white">
                          {formatCurrency(result.rawStartingAmount)}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-0.5">
                          {result.rawTotalContributions < 0 ? strings.results.withdrawals : strings.results.totalContributions}
                        </div>
                        <div className="text-base sm:text-lg font-bold text-white">
                          {formatCurrency(Math.abs(result.rawTotalContributions))}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-black uppercase tracking-wider text-zinc-500 mb-0.5">
                          {result.isLoss ? strings.results.totalLoss : strings.results.totalInterest}
                        </div>
                        <div className={`text-base sm:text-lg font-bold ${result.isLoss ? "text-red-400" : "text-emerald-400"}`}>
                          {(result.rawTotalInterest >= 0 ? "+" : "") + formatCurrency(result.rawTotalInterest)}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>

                {/* Visual Charts Stack */}
                <div className="flex flex-col gap-4 w-full">
                  <DonutChart 
                    currencyCode={currency}
                    lang={lang}
                    invested={result.rawStartingAmount + result.rawTotalContributions} 
                    returns={result.rawTotalInterest} 
                  />
                  <GrowthChart currencyCode={currency} lang={lang} breakdown={result.breakdown} />
                </div>

                {/* Yearly Breakdown Table */}
                <Card className="overflow-hidden border shadow-sm rounded-2xl">
                  <div className="p-4 sm:p-5 bg-zinc-50 dark:bg-zinc-900 border-b flex flex-wrap gap-3 items-center justify-between">
                    <div>
                      <h3 className="text-lg sm:text-xl font-black tracking-tight">{strings.results.yearlyBreakdownTitle}</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {strings.results.projectionFor(result.displayYears)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button 
                        onClick={() => copyShareUrl({
                          target: calculationTarget,
                          targetAmount: parseNumber(targetAmount),
                          initial: parseNumber(initialAmount),
                          contribution: parseNumber(additionalContribution),
                          years: parseNumber(years),
                          rate: parseNumber(interestRate),
                          compound: compoundFrequency !== "annually" ? compoundFrequency : undefined,
                          timing: contributionTiming !== "end" ? contributionTiming : undefined,
                          contribFreq: contributionFrequency !== "monthly" ? contributionFrequency : undefined,
                          currency: currency !== "USD" ? currency : undefined,
                        }, "Investment Calculation")} 
                        variant="outline" 
                        size="sm"
                        className="rounded-xl border font-bold h-9 shrink-0 text-primary border-primary/30 hover:bg-primary/5 text-xs"
                      >
                        <Share2 className="h-3.5 w-3.5 mr-1.5" /> {strings.results.shareLink}
                      </Button>
                      <Button 
                        onClick={exportToCsv} 
                        variant="outline" 
                        size="sm"
                        className="rounded-xl border font-bold h-9 shrink-0 text-xs"
                      >
                        <Download className="h-3.5 w-3.5 mr-1.5" /> {strings.results.exportCsv}
                      </Button>
                    </div>
                  </div>

                  <div className="overflow-auto max-h-[420px]">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-background/95 backdrop-blur z-20">
                        <tr className="bg-zinc-100/50 dark:bg-zinc-800/50">
                          <th className="p-3.5 text-xs font-black uppercase tracking-wider text-muted-foreground border-b">{strings.results.periodHeader}</th>
                          <th className="p-3.5 text-xs font-black uppercase tracking-wider text-muted-foreground border-b">{strings.results.principalHeader}</th>
                          <th className="p-3.5 text-xs font-black uppercase tracking-wider text-muted-foreground border-b">{strings.results.interestHeader}</th>
                          <th className="p-3.5 text-xs font-black uppercase tracking-wider text-muted-foreground border-b text-right">{strings.results.balanceHeader}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {result.breakdown.map((row, idx) => {
                          const isIntNeg = row.interest < 0;
                          const prinStr = formatCurrencyValue(row.principal, currency);
                          const intStr = (row.interest >= 0 ? "+" : "") + formatCurrencyValue(row.interest, currency);
                          const balStr = formatCurrencyValue(row.balance, currency);
                          return (
                            <tr key={idx} className="group hover:bg-zinc-50/50 dark:hover:bg-zinc-900/50 transition-colors">
                              <td className="p-3.5 font-bold text-xs sm:text-sm text-primary">{row.label || `Year ${row.year}`}</td>
                              <td className="p-3.5 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400">{prinStr}</td>
                              <td className={`p-3.5 text-xs sm:text-sm font-bold ${isIntNeg ? "text-red-500" : "text-emerald-600 dark:text-emerald-400"}`}>{intStr}</td>
                              <td className="p-3.5 text-right font-black tracking-tight text-xs sm:text-sm">{balStr}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            ) : (
              <Card className="h-full min-h-[360px] flex flex-col items-center justify-center p-8 text-center border-dashed border-2 bg-card rounded-2xl sm:rounded-3xl">
                <div className="w-16 h-16 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mb-4">
                  <TrendingUp className="h-8 w-8 text-muted-foreground/40" />
                </div>
                <h3 className="text-xl font-black tracking-tight mb-1.5">{strings.results.readyToPlanTitle}</h3>
                <p className="text-muted-foreground max-w-xs mx-auto text-xs sm:text-sm leading-relaxed">
                  {strings.results.readyToPlanDesc}
                </p>
                <div className="mt-6 flex items-center gap-2 text-xs font-bold text-primary">
                  <ArrowRight className="h-4 w-4" /> {strings.results.startPrompt}
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </ToolLayout>
  );
}
