"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { Hourglass, Calendar, Gift, Clock, Info, Share2, RotateCcw, AlertCircle, Sparkles } from "lucide-react";
import { copyShareUrl } from "@/lib/share-utils";
import { getUIStrings, Locale } from "@/lib/i18n/ui-strings";

function parseLocalDate(dateStr: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setFullYear(y);
  if (
    isNaN(date.getTime()) ||
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function getBirthdayInYear(dob: Date, year: number): Date {
  const isLeapDayDob = dob.getMonth() === 1 && dob.getDate() === 29;
  const targetDay = isLeapDayDob && !isLeapYear(year) ? 28 : dob.getDate();
  const d = new Date(year, dob.getMonth(), targetDay);
  d.setFullYear(year);
  return d;
}

function formatLocalDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Calendar-month addition with month-end day clamping.
 * Prevents Jan 31 + 1 month rolling over to March in JavaScript Date.
 */
function addCalendarMonths(date: Date, months: number): Date {
  const totalMonths = date.getFullYear() * 12 + date.getMonth() + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const originalDay = date.getDate();
  const maxDaysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(originalDay, maxDaysInTargetMonth);
  return new Date(targetYear, targetMonth, clampedDay);
}

export interface AgeCalculatorClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function AgeCalculatorClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: AgeCalculatorClientProps = {}) {
  const t = getUIStrings((lang as Locale) || "en");
  const [dob, setDob] = useState("1995-01-01");
  const [targetDate, setTargetDate] = useState(() => formatLocalDate(new Date()));
  const [validationError, setValidationError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    years: number;
    months: number;
    days: number;
    nextBirthday: { months: number; days: number; hours: number; minutes: number; seconds: number };
    totalMonths: number;
    totalWeeks: number;
    totalDays: number;
    totalHours: number;
    totalMinutes: number;
    totalSeconds: number;
    isBirthdayToday?: boolean;
    isLeapDayBaby?: boolean;
    dayOfWeekBorn?: string;
  } | null>(null);

  const [liveMode, setLiveMode] = useState(true);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Parse deep link parameters on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const dobParam = params.get("dob") || params.get("birth") || params.get("birthDate");
        const targetParam = params.get("target") || params.get("targetDate") || params.get("at");

        if (dobParam) setDob(dobParam);
        if (targetParam) setTargetDate(targetParam);
      }
    } catch (e) {
      console.error("Error parsing age params", e);
    }
  }, []);

  const calculateAge = useCallback(() => {
    const dobDate = parseLocalDate(dob);
    const endDate = parseLocalDate(targetDate);

    if (!dobDate || !endDate) {
      setValidationError(
        lang === "es"
          ? "Por favor selecciona fechas válidas para Fecha de Nacimiento y Fecha de Cálculo."
          : lang === "pt"
          ? "Por favor, selecione datas válidas para Data de Nascimento e Data de Cálculo."
          : "Please select valid dates for both Date of Birth and Calculation Date."
      );
      setResult(null);
      return;
    }

    // If targetDate matches today's date, we use actual current time to enable live ticking
    const now = new Date();
    const isToday = targetDate === formatLocalDate(now);
    const comparisonDate = isToday ? now : endDate;

    if (dobDate > comparisonDate) {
      setValidationError(
        lang === "es"
          ? "La fecha de nacimiento no puede ser posterior a la fecha objetivo."
          : lang === "pt"
          ? "A data de nascimento não pode ser posterior à data alvo."
          : "Date of birth cannot be in the future of the target date. Please select a birth date on or before the calculation date."
      );
      setResult(null);
      return;
    }
    setValidationError(null);

    // Exact Age calculation via anchored calendar-stepping:
    let years = 0;
    while (addCalendarMonths(dobDate, (years + 1) * 12) <= comparisonDate) {
      years++;
    }

    let months = 0;
    while (addCalendarMonths(dobDate, years * 12 + months + 1) <= comparisonDate) {
      months++;
    }

    const monthAnchor = addCalendarMonths(dobDate, years * 12 + months);
    const utcAnchor = Date.UTC(monthAnchor.getFullYear(), monthAnchor.getMonth(), monthAnchor.getDate());
    const utcCompDay = Date.UTC(comparisonDate.getFullYear(), comparisonDate.getMonth(), comparisonDate.getDate());
    const days = Math.max(0, Math.round((utcCompDay - utcAnchor) / (24 * 60 * 60 * 1000)));

    // Cumulative stats
    // Use UTC timestamps for calendar day calculation to eliminate Daylight Saving Time (DST) 23/25 hour skew
    const utcDcb = Date.UTC(dobDate.getFullYear(), dobDate.getMonth(), dobDate.getDate());
    const utcComp = Date.UTC(comparisonDate.getFullYear(), comparisonDate.getMonth(), comparisonDate.getDate());
    const calendarDays = Math.max(0, Math.round((utcComp - utcDcb) / (24 * 60 * 60 * 1000)));

    const intraDaySec = isToday 
      ? comparisonDate.getHours() * 3600 + comparisonDate.getMinutes() * 60 + comparisonDate.getSeconds()
      : 0;

    const totalDays = calendarDays;
    const totalHours = totalDays * 24 + Math.floor(intraDaySec / 3600);
    const totalMinutes = totalHours * 60 + (isToday ? comparisonDate.getMinutes() : 0);
    const totalSeconds = totalDays * 86400 + intraDaySec;
    const totalWeeks = parseFloat((totalDays / 7).toFixed(1));
    
    const totalMonths = years * 12 + months;

    const isLeapDayDob = dobDate.getMonth() === 1 && dobDate.getDate() === 29;
    const compYearBday = getBirthdayInYear(dobDate, comparisonDate.getFullYear());
    const isBirthdayToday =
      comparisonDate.getFullYear() === compYearBday.getFullYear() &&
      comparisonDate.getMonth() === compYearBday.getMonth() &&
      comparisonDate.getDate() === compYearBday.getDate();

    let bdayMonths = 0;
    let bdayDays = 0;
    let bdayHrs = 0;
    let bdayMin = 0;
    let bdaySec = 0;

    if (!isBirthdayToday) {
      let nextBdayYear = comparisonDate.getFullYear();
      let nextBday = getBirthdayInYear(dobDate, nextBdayYear);
      const compMidnight = new Date(comparisonDate.getFullYear(), comparisonDate.getMonth(), comparisonDate.getDate());
      if (nextBday.getTime() <= compMidnight.getTime()) {
        nextBdayYear += 1;
        nextBday = getBirthdayInYear(dobDate, nextBdayYear);
      }

      const elapsedTodaySec = isToday
        ? comparisonDate.getHours() * 3600 + comparisonDate.getMinutes() * 60 + comparisonDate.getSeconds()
        : 0;

      let compDateStart: Date;
      if (isToday && elapsedTodaySec > 0) {
        const remainingTodaySec = 86400 - elapsedTodaySec;
        bdayHrs = Math.floor(remainingTodaySec / 3600);
        bdayMin = Math.floor((remainingTodaySec % 3600) / 60);
        bdaySec = remainingTodaySec % 60;
        compDateStart = new Date(comparisonDate.getFullYear(), comparisonDate.getMonth(), comparisonDate.getDate() + 1);
      } else {
        bdayHrs = 0;
        bdayMin = 0;
        bdaySec = 0;
        compDateStart = compMidnight;
      }

      bdayMonths = 0;
      while (addCalendarMonths(compDateStart, bdayMonths + 1) <= nextBday) {
        bdayMonths++;
      }
      const bdayMonthAnchor = addCalendarMonths(compDateStart, bdayMonths);
      const utcBdayAnchor = Date.UTC(bdayMonthAnchor.getFullYear(), bdayMonthAnchor.getMonth(), bdayMonthAnchor.getDate());
      const utcBdayTarget = Date.UTC(nextBday.getFullYear(), nextBday.getMonth(), nextBday.getDate());
      bdayDays = Math.max(0, Math.round((utcBdayTarget - utcBdayAnchor) / (24 * 60 * 60 * 1000)));
    }

    const dateLocale = lang === "es" ? "es-ES" : lang === "pt" ? "pt-BR" : "en-US";
    const dayOfWeekBorn = dobDate.toLocaleDateString(dateLocale, { weekday: "long" });

    setResult({
      years,
      months,
      days,
      nextBirthday: {
        months: bdayMonths,
        days: bdayDays,
        hours: bdayHrs,
        minutes: bdayMin,
        seconds: bdaySec,
      },
      totalMonths,
      totalWeeks,
      totalDays,
      totalHours,
      totalMinutes,
      totalSeconds,
      isBirthdayToday,
      isLeapDayBaby: isLeapDayDob,
      dayOfWeekBorn,
    });
  }, [dob, targetDate, lang]);

  const handleReset = () => {
    setDob("1995-01-01");
    setTargetDate(formatLocalDate(new Date()));
    setValidationError(null);
    toast.info(
      lang === "es"
        ? "Restablecido a la fecha predeterminada (1 ene 1995)"
        : lang === "pt"
        ? "Redefinido para a data padrão (1 jan 1995)"
        : "Reset to default birth date (Jan 1, 1995)"
    );
  };

  const setDobForAge = (targetYears: number) => {
    const now = new Date();
    const targetBirthYear = now.getFullYear() - targetYears;
    setDob(`${targetBirthYear}-01-01`);
  };

  const setTargetToEndOfYear = () => {
    const base = parseLocalDate(targetDate) || new Date();
    const end = new Date(base.getFullYear(), 11, 31);
    setTargetDate(formatLocalDate(end));
  };

  const setTargetYearOffset = (offsetYears: number) => {
    const base = parseLocalDate(targetDate) || new Date();
    const target = addCalendarMonths(base, offsetYears * 12);
    setTargetDate(formatLocalDate(target));
  };

  // Set up live interval or single calculation
  useEffect(() => {
    const todayStr = formatLocalDate(new Date());
    const isToday = targetDate === todayStr;
    setLiveMode(isToday);

    if (isToday) {
      calculateAge();
      timerRef.current = setInterval(() => {
        calculateAge();
      }, 1000);
    } else {
      calculateAge();
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [dob, targetDate, calculateAge]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    calculateAge();
    toast.success(
      lang === "es" ? "Edad calculada correctamente" : lang === "pt" ? "Idade calculada com sucesso" : "Age calculated successfully"
    );
  };

  const howToUse = [
    { step: "Enter Date of Birth", description: "Select your exact birth date using the calendar input field." },
    { step: "Adjust Target Date", description: "Set the target date (defaults to today). Compare your age at any historical or future date." },
    { step: "View Live Timeline", description: "Observe your age in years, next birthday countdown, and total seconds lived ticker." },
  ];

  const faqs = [
    {
      question: "How does the live seconds ticker work?",
      answer: "When calculating age relative to 'Today', the calculator sets a browser timer that updates the millisecond difference every second. This displays a real-time count of your total lived seconds."
    },
    {
      question: "Are leap years accounted for in the cumulative days?",
      answer: "Yes. The calculations count the absolute elapsed milliseconds between the two calendar dates, which includes the extra day added for every leap year occurred (e.g. 2000, 2004, etc.)."
    },
    {
      question: "Is this calculator suitable for infants?",
      answer: "Yes, perfectly. If an infant is less than a year old, it will display '0 Years' and report the exact count in Months and Days, as well as total lived weeks."
    }
  ];

  const relatedTools = [
    { name: "Date Calculator", href: "/date-calculator" },
    { name: "BMI Calculator", href: "/bmi-calculator" },
    { name: "SIP Calculator", href: "/sip-calculator" },
  ];

  const detailedContent = (
    <article className="space-y-6">
      <h3>Detailed Guide: The Anatomy of Chronological Age</h3>
      <p>
        Chronological age measures the absolute passage of time from birth to a target date. While simple in concept, accounting for variable month lengths (28 to 31 days) and leap cycle shifts requires active offset mathematics.
      </p>
      <h4>Next Birthday Countdown:</h4>
      <p>
        To compute the remaining duration until your next birthday, the system temporarily projects your birth month and day onto the current year. If that date has already passed in the current year, the target shifts to the following year, calculating the precise difference down to the second.
      </p>
      <h4>Intriguing Time Milestones:</h4>
      <ul>
        <li><strong>1 Billion Seconds:</strong> A human reaches 1 billion seconds of age at approximately 31.7 years.</li>
        <li><strong>10,000 Days:</strong> Celebrated around age 27.4 years.</li>
        <li><strong>20,000 Days:</strong> Reached at approximately 54.8 years.</li>
      </ul>
    </article>
  );

  return (
    <ToolLayout
      title={customTitle || "Age Calculator"}
      description={customDescription || "Find your exact age in years, months, weeks, and days. Track your next birthday countdown in real-time."}
      summaryDefinition={customSummaryDefinition}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left">
        {/* Left Column: Form & Inputs */}
        <div className="lg:col-span-5 space-y-4">
          <Card className="p-4 sm:p-5 rounded-2xl border-2 shadow-xs space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" /> {t.ageCalculator.dateOfBirth}
                </label>
                <Input
                  type="date"
                  className="h-11 text-base font-bold rounded-xl border-2 focus:border-primary"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
                <div className="flex flex-wrap gap-1 pt-1 items-center">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase mr-1">
                    {lang === "es" ? "Edades:" : lang === "pt" ? "Idades:" : "Milestones:"}
                  </span>
                  {[
                    { label: lang === "es" || lang === "pt" ? "18A" : "18Y", years: 18 },
                    { label: lang === "es" || lang === "pt" ? "25A" : "25Y", years: 25 },
                    { label: lang === "es" || lang === "pt" ? "30A" : "30Y", years: 30 },
                    { label: lang === "es" || lang === "pt" ? "40A" : "40Y", years: 40 },
                    { label: lang === "es" || lang === "pt" ? "50A" : "50Y", years: 50 },
                    { label: lang === "es" || lang === "pt" ? "65A" : "65Y", years: 65 },
                  ].map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => setDobForAge(m.years)}
                      className="px-2 py-0.5 text-[11px] rounded-md font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> {t.ageCalculator.targetDate}
                  </label>
                  <button
                    type="button"
                    onClick={() => setTargetDate(formatLocalDate(new Date()))}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    {t.ageCalculator.today}
                  </button>
                </div>
                <Input
                  type="date"
                  className="h-11 text-base font-bold rounded-xl border-2 focus:border-primary"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
                <div className="flex flex-wrap gap-1 pt-1 items-center">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase mr-1">
                    {lang === "es" ? "Objetivo:" : lang === "pt" ? "Alvo:" : "Target:"}
                  </span>
                  <button
                    type="button"
                    onClick={setTargetToEndOfYear}
                    className="px-2 py-0.5 text-[11px] rounded-md font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    {lang === "es" ? "31 Dic" : lang === "pt" ? "31 Dez" : "Dec 31"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetYearOffset(5)}
                    className="px-2 py-0.5 text-[11px] rounded-md font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    {lang === "es" ? "+5 Años" : lang === "pt" ? "+5 Anos" : "+5 Yrs"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetYearOffset(10)}
                    className="px-2 py-0.5 text-[11px] rounded-md font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                  >
                    {lang === "es" ? "+10 Años" : lang === "pt" ? "+10 Anos" : "+10 Yrs"}
                  </button>
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <Button type="submit" className="flex-1 h-11 text-sm font-black shadow-md hover:shadow-lg transition-all rounded-xl cursor-pointer">
                  {lang === "es" ? "Calcular Edad" : lang === "pt" ? "Calcular Idade" : "Calculate Age"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleReset}
                  className="h-11 px-3.5 rounded-xl border-2 font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  title={lang === "es" ? "Restablecer fechas" : lang === "pt" ? "Redefinir datas" : "Reset to default dates"}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </Card>

          {validationError && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 rounded-xl flex items-center gap-2.5 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
              <p className="font-semibold">{validationError}</p>
            </div>
          )}

          {/* Privacy Notice Pill - Placed in the left column for proper layout alignment */}
          <div className="p-3.5 sm:p-4 bg-blue-500/5 rounded-2xl border border-blue-500/10 flex items-start gap-3 shadow-2xs">
            <Info className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500 shrink-0 mt-0.5" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t.ageCalculator.privacyNote || "Your privacy is fully protected. All age calculation math, birthdays, and timers run locally on your browser. No details are transmitted."}
            </p>
          </div>
        </div>

        {/* Right Column: Live Results */}
        <div className="lg:col-span-7 lg:sticky lg:top-4 space-y-4 scroll-mt-24">
          {result && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {result.isLeapDayBaby && (
                <div className="p-2.5 bg-purple-500/10 border border-purple-500/20 text-purple-700 dark:text-purple-300 rounded-xl text-xs flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-purple-500" />
                  <span>{t.ageCalculator.leapDayNote}</span>
                </div>
              )}

              {/* Exact Age & Birthday Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-stretch">
                {/* Exact Age Card */}
                <Card className="p-5 border-2 rounded-2xl text-center flex flex-col justify-center space-y-2 shadow-xs">
                  <div className="text-xs text-muted-foreground font-black uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <Hourglass className="h-3.5 w-3.5 text-primary" /> {t.ageCalculator.exactAge}
                  </div>
                  <div className="text-4xl sm:text-5xl font-black text-primary tracking-tight font-mono tabular-nums">
                    {result.years} <span className="text-base text-muted-foreground font-normal">{t.ageCalculator.years}</span>
                  </div>
                  <div className="text-sm font-bold text-muted-foreground">
                    {result.months} {t.ageCalculator.months}, {result.days} {t.ageCalculator.days}
                  </div>
                  {liveMode && (
                    <span className="text-[10px] text-emerald-500 font-bold tracking-wider uppercase flex items-center justify-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" /> {t.ageCalculator.liveTicking}
                    </span>
                  )}
                </Card>

                {/* Next Birthday Card */}
                <Card className="p-5 border-2 rounded-2xl text-center flex flex-col justify-center space-y-2.5 shadow-xs">
                  <div className="text-xs text-muted-foreground font-black uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <Gift className="h-3.5 w-3.5 text-primary" /> {t.ageCalculator.nextBirthday}
                  </div>
                  <div className="flex justify-center items-center gap-1.5 sm:gap-2.5">
                    <div className="text-center min-w-[28px] sm:min-w-[32px]">
                      <div className="text-xl font-black text-primary font-mono tabular-nums">{result.nextBirthday.months}</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">{t.ageCalculator.shortUnits.mths}</div>
                    </div>
                    <div className="text-muted-foreground font-bold tabular-nums">:</div>
                    <div className="text-center min-w-[28px] sm:min-w-[32px]">
                      <div className="text-xl font-black text-primary font-mono tabular-nums">{result.nextBirthday.days}</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">{t.ageCalculator.shortUnits.days}</div>
                    </div>
                    <div className="text-muted-foreground font-bold tabular-nums">:</div>
                    <div className="text-center min-w-[28px] sm:min-w-[32px]">
                      <div className="text-xl font-black text-primary font-mono tabular-nums">{result.nextBirthday.hours.toString().padStart(2, "0")}</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">{t.ageCalculator.shortUnits.hrs}</div>
                    </div>
                    <div className="text-muted-foreground font-bold tabular-nums">:</div>
                    <div className="text-center min-w-[28px] sm:min-w-[32px]">
                      <div className="text-xl font-black text-primary font-mono tabular-nums">{result.nextBirthday.minutes.toString().padStart(2, "0")}</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">{t.ageCalculator.shortUnits.mins}</div>
                    </div>
                    <div className="text-muted-foreground font-bold tabular-nums">:</div>
                    <div className="text-center min-w-[28px] sm:min-w-[32px]">
                      <div className="text-xl font-black text-primary font-mono tabular-nums">{result.nextBirthday.seconds.toString().padStart(2, "0")}</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">{t.ageCalculator.shortUnits.secs}</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-tight font-medium">
                    {result.isBirthdayToday
                      ? t.ageCalculator.happyBirthday
                      : t.ageCalculator.birthdayIn(result.nextBirthday.months, result.nextBirthday.days)}
                  </p>
                </Card>
              </div>

              {/* Cumulative stats - 2x3 Grid to guarantee zero truncation for large numbers */}
              <Card className="p-4 sm:p-5 border-2 rounded-2xl space-y-3.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-muted-foreground uppercase tracking-wider">{t.ageCalculator.milestones}</h3>
                  <Button
                    type="button"
                    onClick={() => copyShareUrl({
                      dob,
                      target: targetDate,
                    }, "Age Calculation")}
                    variant="outline"
                    size="sm"
                    className="rounded-lg border font-bold h-8 text-xs text-primary border-primary/30 hover:bg-primary/5 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5 mr-1.5" /> {t.common.share}
                  </Button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalMonths.toLocaleString()} ${t.ageCalculator.units?.months || "Months"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalMonths.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.months || "Months"}
                    </div>
                  </div>
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalWeeks.toLocaleString()} ${t.ageCalculator.units?.weeks || "Weeks"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalWeeks.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.weeks || "Weeks"}
                    </div>
                  </div>
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalDays.toLocaleString()} ${t.ageCalculator.units?.days || "Days"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalDays.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.days || "Days"}
                    </div>
                  </div>
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalHours.toLocaleString()} ${t.ageCalculator.units?.hours || "Hours"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalHours.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.hours || "Hours"}
                    </div>
                  </div>
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalMinutes.toLocaleString()} ${t.ageCalculator.units?.minutes || "Minutes"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalMinutes.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.minutes || "Minutes"}
                    </div>
                  </div>
                  <div className="p-3 text-center bg-zinc-50 dark:bg-zinc-800/50 rounded-xl border border-zinc-200/50 dark:border-zinc-700/50 hover:border-primary/30 transition-colors" title={`${result.totalSeconds.toLocaleString()} ${t.ageCalculator.units?.seconds || "Seconds"}`}>
                    <div className="text-sm sm:text-base md:text-lg font-black text-primary font-mono tabular-nums tracking-tight">
                      {result.totalSeconds.toLocaleString()}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-muted-foreground mt-0.5 tracking-wider">
                      {t.ageCalculator.units?.seconds || "Seconds"}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </ToolLayout>
  );
}


