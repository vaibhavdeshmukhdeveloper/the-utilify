"use client";

import { useState, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Ruler, Scale, Thermometer, Box, Layers, ArrowLeftRight, Share2 } from "lucide-react";
import { copyShareUrl } from "@/lib/share-utils";

type UnitType = "length" | "weight" | "temperature" | "area" | "volume";

interface Unit {
  value: string;
  label: string;
  factor: number; // reference multiplier (relative to base unit)
}

const unitsConfig: Record<UnitType, { base: string; list: Unit[] }> = {
  length: {
    base: "m",
    list: [
      { value: "mm", label: "Millimeters (mm)", factor: 0.001 },
      { value: "cm", label: "Centimeters (cm)", factor: 0.01 },
      { value: "m", label: "Meters (m)", factor: 1 },
      { value: "km", label: "Kilometers (km)", factor: 1000 },
      { value: "in", label: "Inches (in)", factor: 0.0254 },
      { value: "ft", label: "Feet (ft)", factor: 0.3048 },
      { value: "yd", label: "Yards (yd)", factor: 0.9144 },
      { value: "mi", label: "Miles (mi)", factor: 1609.344 },
    ],
  },
  weight: {
    base: "kg",
    list: [
      { value: "mg", label: "Milligrams (mg)", factor: 0.000001 },
      { value: "g", label: "Grams (g)", factor: 0.001 },
      { value: "kg", label: "Kilograms (kg)", factor: 1 },
      { value: "lbs", label: "Pounds (lbs)", factor: 0.45359237 },
      { value: "oz", label: "Ounces (oz)", factor: 0.028349523125 },
      { value: "ton", label: "Metric Tons (t)", factor: 1000 },
    ],
  },
  temperature: {
    base: "c",
    list: [
      { value: "c", label: "Celsius (°C)", factor: 1 },
      { value: "f", label: "Fahrenheit (°F)", factor: 1 },
      { value: "k", label: "Kelvin (K)", factor: 1 },
    ],
  },
  area: {
    base: "m2",
    list: [
      { value: "cm2", label: "Square Centimeters (cm²)", factor: 0.0001 },
      { value: "m2", label: "Square Meters (m²)", factor: 1 },
      { value: "km2", label: "Square Kilometers (km²)", factor: 1000000 },
      { value: "in2", label: "Square Inches (in²)", factor: 0.00064516 },
      { value: "ft2", label: "Square Feet (ft²)", factor: 0.09290304 },
      { value: "ac", label: "Acres (ac)", factor: 4046.8564224 },
      { value: "ha", label: "Hectares (ha)", factor: 10000 },
    ],
  },
  volume: {
    base: "l",
    list: [
      { value: "ml", label: "Milliliters (ml)", factor: 0.001 },
      { value: "l", label: "Liters (L)", factor: 1 },
      { value: "m3", label: "Cubic Meters (m³)", factor: 1000 },
      { value: "fl_oz", label: "Fluid Ounces (fl oz)", factor: 0.0295735295625 },
      { value: "cup", label: "Cups", factor: 0.2365882365 },
      { value: "pt", label: "Pints (pt)", factor: 0.473176473 },
      { value: "qt", label: "Quarts (qt)", factor: 0.946352946 },
      { value: "gal", label: "Gallons (gal)", factor: 3.785411784 },
    ],
  },
};

export interface UnitConverterClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function UnitConverterClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: UnitConverterClientProps = {}) {
  const [category, setCategory] = useState<UnitType>("length");
  const [inputValue, setInputValue] = useState("1");
  const [fromUnit, setFromUnit] = useState("m");
  const [toUnit, setToUnit] = useState("ft");
  const [resultValue, setResultValue] = useState("");
  const [allConversions, setAllConversions] = useState<{ label: string; value: string }[]>([]);

  // Parse deep link query parameters on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const cat = params.get("category") || params.get("cat");
        const val = params.get("value") || params.get("v") || params.get("amount");
        const from = params.get("from");
        const to = params.get("to");

        let resolvedCat: UnitType | null =
          cat && Object.keys(unitsConfig).includes(cat) ? (cat as UnitType) : null;

        if (!resolvedCat && (from || to)) {
          for (const [key, cfg] of Object.entries(unitsConfig) as [UnitType, (typeof unitsConfig)[UnitType]][]) {
            const hasFrom = from ? cfg.list.some((u) => u.value === from) : true;
            const hasTo = to ? cfg.list.some((u) => u.value === to) : true;
            if (hasFrom && hasTo) {
              resolvedCat = key;
              break;
            }
          }
          if (!resolvedCat && from) {
            for (const [key, cfg] of Object.entries(unitsConfig) as [UnitType, (typeof unitsConfig)[UnitType]][]) {
              if (cfg.list.some((u) => u.value === from)) {
                resolvedCat = key;
                break;
              }
            }
          }
        }

        const activeCat: UnitType = resolvedCat || "length";
        if (resolvedCat) {
          setCategory(resolvedCat);
        }
        if (val && !isNaN(Number(val))) {
          setInputValue(val);
        }
        const catUnits = unitsConfig[activeCat].list;
        if (from && catUnits.some((u) => u.value === from)) {
          setFromUnit(from);
        }
        if (to && catUnits.some((u) => u.value === to)) {
          setToUnit(to);
        }
      }
    } catch (e) {
      console.error("Error parsing unit params", e);
    }
  }, []);

  // Sensible default unit pairs per category
  const defaultUnits: Record<UnitType, { from: string; to: string }> = {
    length: { from: "m", to: "ft" },
    weight: { from: "kg", to: "lbs" },
    temperature: { from: "c", to: "f" },
    area: { from: "m2", to: "ft2" },
    volume: { from: "l", to: "gal" },
  };

  // Update default units on category change
  useEffect(() => {
    const config = unitsConfig[category];
    const hasFrom = config.list.some(u => u.value === fromUnit);
    const hasTo = config.list.some(u => u.value === toUnit);
    if (!hasFrom || !hasTo) {
      const def = defaultUnits[category];
      setFromUnit(def.from);
      setToUnit(def.to);
    }
  }, [category]);

  const performConversion = (valStr: string, from: string, to: string, cat: UnitType) => {
    const val = parseFloat(valStr);
    if (isNaN(val)) {
      setResultValue("");
      setAllConversions([]);
      return;
    }

    const config = unitsConfig[cat];
    let result = 0;

    if (cat === "temperature") {
      // Special offset math for temp
      if (from === to) {
        result = val;
      } else if (from === "c" && to === "f") {
        result = val * 1.8 + 32;
      } else if (from === "c" && to === "k") {
        result = val + 273.15;
      } else if (from === "f" && to === "c") {
        result = (val - 32) / 1.8;
      } else if (from === "f" && to === "k") {
        result = (val - 32) / 1.8 + 273.15;
      } else if (from === "k" && to === "c") {
        result = val - 273.15;
      } else if (from === "k" && to === "f") {
        result = (val - 273.15) * 1.8 + 32;
      }
    } else {
      // General multiplicative factor conversion
      const fromObj = config.list.find((u) => u.value === from);
      const toObj = config.list.find((u) => u.value === to);
      if (fromObj && toObj) {
        const valInBase = val * fromObj.factor;
        result = valInBase / toObj.factor;
      }
    }

    const formatNumber = (num: number): string => {
      if (num === 0) return "0";
      // Snap floating point epsilon noise around non-zero integers (e.g., 0.9999999999999998 -> 1)
      // without erasing valid tiny conversions (e.g., 1e-12).
      if (Math.abs(num) < 1e-15) return "0";
      const rounded = Math.round(num);
      if (rounded !== 0 && Math.abs(num - rounded) < 1e-11) return rounded.toString();
      if (num % 1 === 0) return num.toString();
      if (Math.abs(num) < 0.000001 || Math.abs(num) >= 1e10) {
        return Number(num.toPrecision(6)).toString();
      }
      return parseFloat(num.toFixed(6)).toString();
    };

    // Format output cleanly
    setResultValue(formatNumber(result));

    // Calculate full breakdown conversions for the input
    const breakdown = config.list.map((unit) => {
      let unitRes = 0;
      if (cat === "temperature") {
        if (from === unit.value) {
          unitRes = val;
        } else if (from === "c" && unit.value === "f") {
          unitRes = val * 1.8 + 32;
        } else if (from === "c" && unit.value === "k") {
          unitRes = val + 273.15;
        } else if (from === "f" && unit.value === "c") {
          unitRes = (val - 32) / 1.8;
        } else if (from === "f" && unit.value === "k") {
          unitRes = (val - 32) / 1.8 + 273.15;
        } else if (from === "k" && unit.value === "c") {
          unitRes = val - 273.15;
        } else if (from === "k" && unit.value === "f") {
          unitRes = (val - 273.15) * 1.8 + 32;
        }
      } else {
        const fromObj = config.list.find((u) => u.value === from);
        if (fromObj) {
          unitRes = (val * fromObj.factor) / unit.factor;
        }
      }

      return {
        label: unit.label,
        value: formatNumber(unitRes),
      };
    });

    setAllConversions(breakdown);
  };

  useEffect(() => {
    performConversion(inputValue, fromUnit, toUnit, category);
  }, [inputValue, fromUnit, toUnit, category]);

  const swapUnits = () => {
    const temp = fromUnit;
    setFromUnit(toUnit);
    setToUnit(temp);
    toast.success("Units swapped");
  };

  const howToUse = [
    { step: "Choose Measurement Category", description: "Select the metric category you wish to convert (Length, Weight, Temp, Area, Volume)." },
    { step: "Select Units & Value", description: "Select the source and destination units and input the value you want to translate." },
    { step: "Inspect Conversion Grid", description: "View the converted result instantly. Explore the full unit breakdown table below." },
  ];

  const faqs = [
    {
      question: "Are these conversions exact?",
      answer: "We use standard scientific multipliers. Temperature mappings use absolute standard scale algorithms, and length/weight use conversion standards defined by international weight and measurement bureaus."
    },
    {
      question: "Why does temperature not use multiplication factors?",
      answer: "Unlike length or weight, temperature scales do not share a common zero point. Celsius, Fahrenheit, and Kelvin have different offsets, which require add/subtract calculations combined with multiplication ratios."
    },
    {
      question: "Does this require internet connectivity?",
      answer: "No. All conversion computations run entirely client-side using JavaScript. It is offline-first, secure, and fast."
    }
  ];

  const relatedTools = [
    { name: "BMI Calculator", href: "/bmi-calculator" },
    { name: "Date Calculator", href: "/date-calculator" },
    { name: "SIP Calculator", href: "/sip-calculator" },
  ];

  const detailedContent = (
    <article className="space-y-6">
      <h3>Detailed Guide: Understanding Measurement Systems</h3>
      <p>
        For centuries, different societies developed localized units for trade, construction, and navigation. Modern global operations are governed by two major frameworks: the Imperial System (primarily used in the United States) and the Metric System (formalized as the International System of Units or SI).
      </p>
      <h4>The SI (Metric) Standard:</h4>
      <p>
        Formalized in France during the 1790s, the metric system is decimal-based, using base-10 modifiers (milli-, centi-, kilo-) to shift values. This simplifies calculations.
      </p>
      <h4>The US Customary (Imperial) System:</h4>
      <p>
        Inherited from British standards, custom units rely on historical definitions (e.g., a foot was traditionally associated with human dimensions). Mappings are highly irregular, requiring memory-bound conversions (e.g., 12 inches to a foot, 5,280 feet to a mile).
      </p>
    </article>
  );

  return (
    <ToolLayout
      title={customTitle || "Unit Converter"}
      description={customDescription || "Convert length, weight, temperature, area, and volume measurements instantly with detailed breakdown analysis."}
      summaryDefinition={customSummaryDefinition}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left">
        {/* Left Column: Controls & Converter */}
        <div className="lg:col-span-5 space-y-4">
          {/* Category Switcher */}
          <Tabs defaultValue="length" value={category} className="w-full" onValueChange={(val) => setCategory(val as UnitType)}>
            <TabsList className="grid w-full grid-cols-5 h-11 rounded-xl p-1 bg-zinc-100 dark:bg-zinc-900 border">
              <TabsTrigger value="length" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1"><Ruler className="h-3.5 w-3.5" /><span className="hidden sm:inline">Length</span></TabsTrigger>
              <TabsTrigger value="weight" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1"><Scale className="h-3.5 w-3.5" /><span className="hidden sm:inline">Weight</span></TabsTrigger>
              <TabsTrigger value="temperature" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1"><Thermometer className="h-3.5 w-3.5" /><span className="hidden sm:inline">Temp</span></TabsTrigger>
              <TabsTrigger value="area" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1"><Layers className="h-3.5 w-3.5" /><span className="hidden sm:inline">Area</span></TabsTrigger>
              <TabsTrigger value="volume" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1"><Box className="h-3.5 w-3.5" /><span className="hidden sm:inline">Vol</span></TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Converter Card */}
          <Card className="p-4 sm:p-5 rounded-2xl border-2 shadow-xs space-y-4 bg-card">
            {/* From Unit */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">From Value & Unit</label>
              <Input
                type="number"
                className="h-11 text-xl font-black rounded-xl border-2 focus:border-primary font-mono"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="1"
              />
              <select
                className="flex h-10 w-full rounded-xl border bg-background px-3 py-1 text-xs font-bold shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
              >
                {unitsConfig[category].list.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div className="flex justify-center -my-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={swapUnits}
                className="w-9 h-9 rounded-full border shadow-xs hover:bg-zinc-100 dark:hover:bg-zinc-800"
                title="Swap units"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Button>
            </div>

            {/* To Unit */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">To Converted Result</label>
              <Input
                type="text"
                readOnly
                className="h-11 text-xl font-black rounded-xl border bg-muted/40 font-mono text-foreground"
                value={resultValue}
                placeholder="Output value..."
              />
              <select
                className="flex h-10 w-full rounded-xl border bg-background px-3 py-1 text-xs font-bold shadow-xs focus:outline-none focus:ring-1 focus:ring-ring"
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
              >
                {unitsConfig[category].list.map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Share Conversion */}
            <Button
              onClick={() => copyShareUrl({
                category,
                value: inputValue,
                from: fromUnit,
                to: toUnit,
              }, `${fromUnit.toUpperCase()} to ${toUnit.toUpperCase()} Conversion`)}
              variant="outline"
              size="sm"
              className="w-full rounded-xl border-2 font-bold h-10 text-primary border-primary/30 hover:bg-primary/5"
            >
              <Share2 className="h-4 w-4 mr-2" />{" "}
              {lang === "es" ? "Compartir enlace de conversión" : lang === "pt" ? "Compartilhar link de conversão" : "Share Conversion Link"}
            </Button>
          </Card>
        </div>

        {/* Right Column: All Conversion Mappings (Sticky) */}
        <div className="lg:col-span-7 lg:sticky lg:top-4 space-y-3 scroll-mt-24">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-wider">
              {lang === "es"
                ? `Todas las conversiones de ${category} para ${inputValue || "1"} ${fromUnit}`
                : lang === "pt"
                ? `Todas as conversões de ${category} para ${inputValue || "1"} ${fromUnit}`
                : `All ${category} Conversions for ${inputValue || "1"} ${fromUnit}`}
            </h3>
            <span className="text-[11px] font-mono text-muted-foreground">
              {allConversions.length} {lang === "es" ? "unidades" : lang === "pt" ? "unidades" : "units"}
            </span>
          </div>

          <Card className="overflow-hidden border-2 rounded-2xl shadow-xs bg-card">
            <div className="max-h-[520px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-xs">
                  <tr className="border-b">
                    <th className="py-2.5 px-4 text-xs font-black uppercase text-muted-foreground tracking-wider">
                      {lang === "es" ? "Unidad Destino" : lang === "pt" ? "Unidade Destino" : "Target Unit"}
                    </th>
                    <th className="py-2.5 px-4 text-xs font-black uppercase text-muted-foreground tracking-wider text-right">
                      {lang === "es" ? "Valor" : lang === "pt" ? "Valor" : "Value"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allConversions.map((conv, idx) => {
                    const isTarget = toUnit === unitsConfig[category].list[idx]?.value;
                    return (
                      <tr
                        key={idx}
                        className={`hover:bg-muted/50 transition-colors ${
                          isTarget ? "bg-primary/10 font-black text-primary" : ""
                        }`}
                      >
                        <td className="py-2.5 px-4 font-bold text-xs sm:text-sm flex items-center gap-2">
                          {isTarget && <span className="w-2 h-2 rounded-full bg-primary inline-block shrink-0" />}
                          {conv.label}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs sm:text-sm font-semibold">{conv.value}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </ToolLayout>
  );
}
