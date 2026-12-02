"use client";

import React from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { Card } from "@/components/ui/card";
import { AdBanner } from "./AdBanner";
import { CrossPromo } from "./CrossPromo";
import { ToolWorkflowChaining } from "./ToolWorkflowChaining";
import { JsonLd } from "./JsonLd";
import { blogMetadata } from "@/lib/blog-meta";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ArrowRight, Sparkles } from "lucide-react";
import dynamic from "next/dynamic";
import { RatingWidget } from "./RatingWidget";
import { getLanguageFromPathname, getCanonicalToolSlug, toolTranslations } from "@/lib/i18n/translations";
import { getUIStrings } from "@/lib/i18n/ui-strings";

const EmbedModal = dynamic(() => import("./EmbedModal").then((m) => m.EmbedModal), {
  ssr: false,
});

interface ToolLayoutProps {
  children: React.ReactNode;
  title: string;
  description: string;
  summaryDefinition?: string;
  customSummaryDefinition?: string;
  howToUse: { step: string; description: string }[];
  faqs: { question: string; answer: string }[];
  relatedTools: { name: string; href: string }[];
  detailedContent?: React.ReactNode;
  customDetailedContent?: React.ReactNode;
}

export function ToolLayout({
  children,
  title,
  description,
  summaryDefinition,
  customSummaryDefinition,
  howToUse,
  faqs,
  relatedTools,
  detailedContent,
  customDetailedContent,
}: ToolLayoutProps) {
  const pathname = usePathname();
  const currentLang = getLanguageFromPathname(pathname);
  const t = getUIStrings(currentLang);
  const currentSlug = pathname ? pathname.replace(/^\//, "") : "";
  const canonicalSlug = getCanonicalToolSlug(currentSlug);

  const isBackendTool = [
    "background-remover",
    "pdf-to-image",
    "pdf-to-jpg",
    "split-pdf",
    "merge-pdf",
    "markdown-to-pdf",
    "make-signature-transparent",
    "white-background-product-photos",
  ].includes(canonicalSlug);

  const isEmbeddableTool = [
    "sip-calculator",
    "investment-calculator",
    "fire-calculator",
    "bmi-calculator",
    "password-generator",
    "qr-generator",
    "word-counter",
    "json-formatter",
    "unit-converter",
    "px-to-rem",
    "diff-checker",
    "base64",
    "text-converter",
    "color-palette",
    "lorem-ipsum",
    "date-calculator",
    "business-days-calculator",
    "age-calculator",
    "image-compressor",
    "compress-png",
    "compress-jpeg",
    "compress-webp",
  ].includes(canonicalSlug);

  // Automatically record visited tool in localStorage for Recently Used tray
  React.useEffect(() => {
    if (!pathname || pathname === "/" || pathname === "/es" || pathname === "/pt" || pathname.startsWith("/embed")) return;
    try {
      const stored = localStorage.getItem("utilify-recent-tools");
      const currentList: string[] = stored ? JSON.parse(stored) : [];
      const updatedList = [pathname, ...currentList.filter((x) => x !== pathname)].slice(0, 4);
      localStorage.setItem("utilify-recent-tools", JSON.stringify(updatedList));
    } catch {}
  }, [pathname]);

  // Dynamic automatic FAQPage Schema.org structured data
  const faqSchema = faqs && faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  } : null;

  // Dynamic automatic HowTo Schema.org structured data
  const howToSchema = howToUse && howToUse.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "name": `${t.toolLayout.howToUsePrefix} ${title}`,
    "description": description,
    "step": howToUse.map((item, index) => ({
      "@type": "HowToStep",
      "position": index + 1,
      "name": item.step,
      "text": item.description,
    }))
  } : null;

  // Dynamic automatic BreadcrumbList Schema.org structured data
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": t.toolLayout.breadcrumbHome,
        "item": currentLang === "en" ? "https://www.theutilify.com" : `https://www.theutilify.com/${currentLang}`
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": title,
        "item": `https://www.theutilify.com/${currentSlug}`
      }
    ]
  };

  const fallbackRelatedToolNames: Record<string, Record<string, string>> = {
    es: {
      "pdf-to-jpg": "PDF a JPG",
      "markdown-to-pdf": "Markdown a PDF",
      "compress-png": "Comprimir PNG",
      "compress-jpeg": "Comprimir JPEG",
      "compress-webp": "Comprimir WebP",
      "make-signature-transparent": "Firma Transparente",
      "white-background-product-photos": "Fotos con Fondo Blanco",
      "business-days-calculator": "Calculadora de Días Hábiles",
      "text-converter": "Conversor de Texto",
      "diff-checker": "Comparador de Texto",
      "lorem-ipsum": "Generador Lorem Ipsum",
    },
    pt: {
      "pdf-to-jpg": "PDF para JPG",
      "markdown-to-pdf": "Markdown para PDF",
      "compress-png": "Comprimir PNG",
      "compress-jpeg": "Comprimir JPEG",
      "compress-webp": "Comprimir WebP",
      "make-signature-transparent": "Assinatura Transparente",
      "white-background-product-photos": "Fotos com Fundo Branco",
      "business-days-calculator": "Calculadora de Dias Úteis",
      "text-converter": "Conversor de Texto",
      "diff-checker": "Comparador de Texto",
      "lorem-ipsum": "Gerador Lorem Ipsum",
    },
  };

  // Localize related tools: preserve language path prefix and translate name if available
  const localizedRelatedTools = relatedTools.map((tool) => {
    const rtSlug = getCanonicalToolSlug(tool.href);
    if (currentLang !== "en" && toolTranslations[currentLang]?.[rtSlug]) {
      return {
        name: toolTranslations[currentLang][rtSlug].name,
        href: `/${currentLang}/${rtSlug}`,
      };
    }
    if (currentLang !== "en" && fallbackRelatedToolNames[currentLang]?.[rtSlug]) {
      return {
        name: fallbackRelatedToolNames[currentLang][rtSlug],
        href: tool.href,
      };
    }
    return tool;
  });

  // Resolve summary definition: custom > translated tool definition > english definition > localized template
  const activeSummary =
    customSummaryDefinition ||
    (currentLang !== "en" && toolTranslations[currentLang]?.[canonicalSlug]?.summaryDefinition) ||
    (currentLang === "en" ? summaryDefinition : null) ||
    t.toolLayout.defaultSummaryTemplate(title, description);

  // Detailed guide: only show if localized or on English route
  const activeDetailedContent = customDetailedContent || (currentLang === "en" ? detailedContent : null);

  // Contextual related guides matching current tool category/topic
  const relatedGuides = blogMetadata.filter(post => {
    const postSlug = post.slug.toLowerCase();
    const tool = canonicalSlug.toLowerCase();
    if ((tool.includes("background") || tool.includes("signature") || tool.includes("white")) && (postSlug.includes("background") || postSlug.includes("signature") || postSlug.includes("product"))) return true;
    if ((tool.includes("image") || tool.includes("compress")) && (postSlug.includes("image") || postSlug.includes("compression") || postSlug.includes("png") || postSlug.includes("jpg") || postSlug.includes("webp"))) return true;
    if (tool.includes("palette") && (postSlug.includes("palette") || postSlug.includes("color") || postSlug.includes("contrast"))) return true;
    if (tool.includes("markdown") && postSlug.includes("markdown")) return true;
    if (tool.includes("pdf") && postSlug.includes("pdf")) return true;
    if (tool.includes("fire") && (postSlug.includes("fire") || postSlug.includes("retirement") || postSlug.includes("4-percent"))) return true;
    if ((tool.includes("sip") || tool.includes("investment")) && (postSlug.includes("investing") || postSlug.includes("compound") || postSlug.includes("sip") || postSlug.includes("72"))) return true;
    if (tool.includes("bmi") && (postSlug.includes("bmi") || postSlug.includes("bmr") || postSlug.includes("health") || postSlug.includes("metabolic"))) return true;
    if ((tool.includes("date") || tool.includes("age") || tool.includes("business-days")) && (postSlug.includes("date") || postSlug.includes("age") || postSlug.includes("calendar") || postSlug.includes("time") || postSlug.includes("business-days"))) return true;
    if (tool.includes("qr") && postSlug.includes("qr")) return true;
    if (tool.includes("password") && (postSlug.includes("password") || postSlug.includes("entropy") || postSlug.includes("security"))) return true;
    if (tool.includes("json") && (postSlug.includes("json") || postSlug.includes("payload"))) return true;
    if (tool.includes("diff") && (postSlug.includes("diff") || postSlug.includes("audit"))) return true;
    if (tool.includes("base64") && postSlug.includes("base64")) return true;
    if ((tool.includes("word") || tool.includes("text") || tool.includes("lorem")) && (postSlug.includes("word") || postSlug.includes("text") || postSlug.includes("lorem") || postSlug.includes("case") || postSlug.includes("typography"))) return true;
    if ((tool.includes("unit") || tool.includes("px") || tool.includes("rem")) && (postSlug.includes("unit") || postSlug.includes("conversion") || postSlug.includes("rem") || postSlug.includes("px") || postSlug.includes("clamp"))) return true;
    return false;
  }).slice(0, 3);

  // Fallback to latest posts if no direct keyword match
  const displayGuides = relatedGuides.length > 0 ? relatedGuides : blogMetadata.slice(0, 3);
  const isEmbed = pathname?.startsWith("/embed");
  const [isEmbedModalOpen, setIsEmbedModalOpen] = React.useState(false);

  if (isEmbed) {
    return (
      <div className="min-h-screen bg-background text-foreground p-3 sm:p-5 flex flex-col justify-between font-sans">
        <div className="w-full max-w-4xl mx-auto space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-primary to-violet-600 flex items-center justify-center text-white text-xs font-black shadow-sm">
                U
              </div>
              <span className="font-bold text-sm tracking-tight text-foreground">{title}</span>
            </div>
            <a
              href={`https://www.theutilify.com/${currentSlug.replace(/^embed\/?/, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              Open in Utilify ↗
            </a>
          </div>
          <div className="w-full">
            {children}
          </div>
        </div>
        <footer className="mt-4 pt-3 border-t text-center text-xs text-muted-foreground flex items-center justify-between max-w-4xl mx-auto w-full">
          <span className="text-[11px]">Free, Private &amp; Client-Side</span>
          <a
            href="https://www.theutilify.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-primary hover:underline text-[11px]"
          >
            Powered by The Utilify
          </a>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {faqSchema && <JsonLd data={faqSchema} />}
      {howToSchema && <JsonLd data={howToSchema} />}
      <JsonLd data={breadcrumbSchema} />
      <Navbar />

      <main className="flex-grow">
        {/* Tool Header */}
        <section className="py-12 bg-card border-b flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="container max-w-4xl flex flex-col items-center justify-center text-center mx-auto px-4 relative z-10">
            {isEmbeddableTool && (
              <div className="flex items-center gap-2 mb-3">
                <button
                  onClick={() => setIsEmbedModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-colors cursor-pointer"
                  title={t.toolLayout.embedWidget}
                >
                  <span>&lt;/&gt;</span> {t.toolLayout.embedWidget}
                </button>
              </div>
            )}
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl mb-4 text-foreground text-center">
              {title}
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground text-center max-w-2xl">
              {description}
            </p>

            {/* AI Answer & Key Definition Card for Generative Engine Optimization */}
            <div className="mt-8 w-full max-w-3xl rounded-2xl border border-primary/20 bg-background/80 backdrop-blur-md p-5 sm:p-6 text-left shadow-sm">
              <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider text-primary mb-2.5">
                <Sparkles className="h-4 w-4 text-primary" /> {t.toolLayout.keyTakeawayTitle}
              </div>
              <p className="text-sm sm:text-base text-foreground font-medium leading-relaxed mb-4">
                {activeSummary}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3.5 border-t border-border/60 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px] font-medium">{t.toolLayout.pricingLabel}</span>
                  <span className="font-bold text-foreground">{t.toolLayout.pricingValue}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px] font-medium">{t.toolLayout.privacyLabel}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 inline-block" />
                    {isBackendTool 
                      ? (currentLang === "es" ? "0s Retención (RAM)" : currentLang === "pt" ? "0s Retenção (RAM)" : "0s Retention (RAM)")
                      : (currentLang === "es" ? "Cero Cargas (100% Local)" : currentLang === "pt" ? "Zero Uploads (100% Local)" : "Zero Network Uploads")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px] font-medium">{t.toolLayout.accountLabel}</span>
                  <span className="font-bold text-foreground">{t.toolLayout.accountValue}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px] font-medium">{t.toolLayout.executionLabel}</span>
                  <span className="font-bold text-foreground">
                    {isBackendTool
                      ? (currentLang === "es" ? "RAM en Memoria" : currentLang === "pt" ? "RAM em Memória" : "In-Memory Stream")
                      : (currentLang === "es" ? "100% En Navegador" : currentLang === "pt" ? "100% No Navegador" : "100% In-Browser")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tool Area */}
        <section className="py-10 md:py-16 flex-grow flex items-center justify-center text-center">
          <div className="container flex flex-col items-center justify-center text-center mx-auto px-4">
            <Card className="w-full p-6 md:p-10 lg:p-14 border bg-card/60 backdrop-blur-md min-h-[480px] flex flex-col items-center justify-center shadow-xl shadow-primary/5 rounded-[2rem] text-center">
              {children}
            </Card>
            <RatingWidget toolSlug={canonicalSlug} toolTitle={title} />
            <ToolWorkflowChaining />
            <CrossPromo />
            <AdBanner />
          </div>
        </section>

        {isEmbeddableTool && (
          <EmbedModal
            isOpen={isEmbedModalOpen}
            onClose={() => setIsEmbedModalOpen(false)}
            toolSlug={canonicalSlug}
            toolTitle={title}
          />
        )}

        {/* Detailed Guide Content */}
        {activeDetailedContent && (
          <section className="py-16 bg-muted/10 border-t flex flex-col items-center justify-center text-left">
            <div className="container max-w-4xl px-6 mx-auto prose prose-zinc dark:prose-invert">
              {activeDetailedContent}
            </div>
          </section>
        )}

        {/* SEO Content: How to Use */}
        <section className="py-12 border-t flex flex-col items-center justify-center text-center">
          <div className="container max-w-4xl flex flex-col items-center justify-center text-center mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center text-foreground">
              {t.toolLayout.howToUsePrefix} {title}
            </h2>
            <div className="grid gap-6 md:grid-cols-3">
              {howToUse.map((item, index) => (
                <div key={index} className="flex flex-col items-center text-center p-6 rounded-xl bg-card border">
                  <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold mb-4">
                    {index + 1}
                  </div>
                  <h3 className="font-semibold mb-2 text-foreground">{item.step}</h3>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SEO Content: FAQ */}
        <section className="py-12 bg-card border-y flex flex-col items-center justify-center text-center">
          <div className="container max-w-4xl flex flex-col items-center justify-center text-center mx-auto">
            <h2 className="text-3xl font-bold mb-8 text-center text-foreground">
              {t.toolLayout.faqTitle}
            </h2>
            <div className="space-y-6 w-full">
              {faqs.map((faq, index) => (
                <div key={index} className="p-6 rounded-xl bg-background border shadow-sm text-center">
                  <h3 className="font-bold text-lg mb-2 text-foreground">{faq.question}</h3>
                  <p className="text-muted-foreground">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Contextual Hub-and-Spoke In-Depth Guides */}
        {currentLang === "en" && displayGuides.length > 0 && (
          <section className="py-16 bg-muted/5 border-b">
            <div className="container max-w-5xl mx-auto px-4">
              <div className="text-center mb-10">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-black uppercase tracking-wider mb-3">
                  <BookOpen className="h-3.5 w-3.5" /> {t.toolLayout.tutorialsBadge}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {t.toolLayout.tutorialsTitle}
                </h2>
                <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
                  {t.toolLayout.tutorialsSubtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {displayGuides.map((guide, idx) => (
                  <Link key={idx} href={`/blog/${guide.slug}`} className="group">
                    <div className="h-full p-6 rounded-2xl bg-card border border-zinc-200 dark:border-zinc-800 hover:border-primary/50 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-primary px-2.5 py-1 rounded-md bg-primary/10 inline-block mb-3">
                          {guide.category}
                        </span>
                        <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-2 leading-snug">
                          {guide.title}
                        </h3>
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
                          {guide.excerpt}
                        </p>
                      </div>
                      <div className="mt-4 pt-4 border-t flex items-center justify-between text-xs text-muted-foreground font-medium">
                        <span>{guide.readTime}</span>
                        <span className="flex items-center gap-1 font-bold text-primary group-hover:translate-x-1 transition-transform">
                          {t.toolLayout.readGuide} <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* SEO Content: Related Tools */}
        <section className="py-12 flex flex-col items-center justify-center text-center">
          <div className="container max-w-4xl flex flex-col items-center justify-center text-center mx-auto">
            <h2 className="text-2xl font-bold mb-6 text-center text-foreground">
              {t.toolLayout.relatedToolsTitle}
            </h2>
            <div className="flex flex-wrap justify-center gap-3">
              {localizedRelatedTools.map((tool, index) => (
                <Link
                  key={index}
                  href={tool.href}
                  className="px-4 py-2 rounded-full border bg-card hover:bg-primary hover:text-primary-foreground transition-colors text-sm font-medium"
                >
                  {tool.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
