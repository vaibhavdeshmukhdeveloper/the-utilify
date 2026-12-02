---
name: theutilify-dev
description: Developer runbooks and architectural guide for The Utilify web application (Next.js 16 App Router, FastAPI backend, Schema.org SEO, AdSense compliance, OpenGraph generator, category pillar hubs, competitor comparisons, programmatic long-tail pages, IndexNow search engine indexing, multilingual i18n, GEO llms.txt, embeddable widgets, and deployment).
---

# The Utilify Developer & Engineering Runbooks

This skill provides step-by-step procedures for building, maintaining, and scaling tools, programmatic landing pages, category pillar hubs, competitor comparison pages, multilingual routes, blog articles, and backend microservices on **The Utilify** (`https://www.theutilify.com`).

---

## Architecture Quick Reference

- **Architecture Source of Truth:** See [AGENTS.md](../../../AGENTS.md) for full repository-wide standards and [backend/AGENTS.md](../../../backend/AGENTS.md) for FastAPI backend contracts, SSRF protection, memory/threading constraints, Firestore persistence, and Cloud Run operations.
- **Frontend:** Next.js 16 (App Router, Turbopack) + React 19 + TypeScript + Tailwind CSS v4 CSS-first architecture (`@import "tailwindcss";` in `src/app/globals.css`, no `tailwind.config.js`). UI primitives configured via `components.json` (`base-nova`, `@base-ui/react`; no Radix UI packages are installed).
- **Client Execution & Math:** Client-side formatters, encoders, calculators, QR generation (`qrcode`), KaTeX (`katex` + `MathFormula.tsx` normalizing `\x0c`, `\t(?=[a-zA-Z])`, and `\\\\([a-zA-Z]+)`), server-side KaTeX rendering in blog guides (`src/app/blog/[slug]/page.tsx` via `sanitizeMath()` normalizing `\x0c`, `\x08`, `\r(?=[a-zA-Z])`, `\t(?=[a-zA-Z])`), PX to REM fluid generators, and batch image compression (`jszip` + Canvas API).
- **Privacy-First Multi-Currency Engine:** `src/lib/currency.ts` providing **38 popular world currencies** (`POPULAR_CURRENCIES`), client-side timezone/locale auto-detection, Indian Lakh/Crore vs. Western numbering, `localStorage` persistence (`theutilify_preferred_currency`) with same-window custom event sync (`theutilify:currency-change`), `formatCurrencyValue`, `formatCompactCurrency`, `formatNumberWithCurrency`, `useCurrency()`, and `<CurrencySelector />`.
- **High-Density 2-Column Responsive Layout Architecture:** All 30 tools implement a space-effective 2-column layout (`grid grid-cols-1 lg:grid-cols-12 gap-6`) positioning inputs on the left and sticky live preview/results on the right (`lg:sticky lg:top-24`).
- **Recently Visited Tools Tray:** `ToolLayout.tsx` automatically logs visited tools to `localStorage` (`utilify-recent-tools`, maximum 4 items).
- **Dynamic OG Engine:** `/api/og` (`src/app/api/og/route.tsx`) and `src/app/opengraph-image.tsx` use Next.js `next/og` (`ImageResponse`, `runtime = "edge"`). Blog OG cards (`src/app/blog/[slug]/opengraph-image.tsx`) run on `runtime = "nodejs"` reading lightweight metadata from `src/lib/blog-meta.ts` to avoid Vercel's 1MB Edge limit.
- **Dynamic RSS Feed:** `/feed.xml` route delivering automated RSS 2.0 channel updates for all blog publications (currently 141 in `src/lib/blog-data.ts`).
- **Embed Engine:** `/embed/[tool]` route rendering responsive iframe widgets with canonical backlinks for **22 embeddable routes** in `EMBEDDABLE_TOOLS` (`src/app/embed/[tool]/page.tsx`, mirrored by `isEmbeddableTool` in `ToolLayout.tsx`), accompanied by `EmbedModal.tsx`.
- **Internal API Proxies & Utilities:** `/api/ratings` and `/api/markdown-to-pdf` proxy requests to the FastAPI backend (with local fallback caching on `/api/ratings`), while `/api/image-compressor` (Sharp) and `/api/indexnow` provide Node.js compression fallback and on-demand IndexNow submission.
- **Multilingual (i18n):** Spanish (`/es`) and Portuguese (`/pt`) category hubs and dynamic localized routes `src/app/[lang]/[tool]/page.tsx` with 38 pre-rendered static routes (19 Spanish + 19 Portuguese) and bidirectional `hreflang` tags (`translations.ts` + `ui-strings.ts`).
- **Generative Engine Optimization (GEO):** App Router route handlers `src/app/llms.txt/route.ts` and `src/app/llms-full.txt/route.ts` (`dynamic = "force-static"`), discovery `<link>` tags in `src/app/layout.tsx`, and AI crawler permissions in `src/app/robots.ts`.
- **Search Engine Automation:** `postbuild` script in `package.json` triggers `scripts/ping-search-engines.mjs` to dispatch all platform URLs (currently 230) to 3 IndexNow endpoints (`api.indexnow.org`, `www.bing.com/indexnow`, `yandex.com/indexnow`) plus Google and Bing XML sitemap pings.
- **Interactive UI Stack:** Global Command Palette (`Ctrl+K` / `Cmd+K` across the 30 tools), Tool Workflow Chaining (`ToolWorkflowChaining.tsx`, auto-rendered by `ToolLayout`), Before/After Comparison Slider (`BeforeAfterSlider.tsx`), `FileUploader.tsx` (with `uploaderKey` reset pattern), Homepage Micro-Playground (`HeroPlayground.tsx`), Language Switcher (`LanguageSwitcher.tsx`), and Firestore-backed Rating Widget (`RatingWidget.tsx`).
- **Monetization & Apps:** Google AdSense (`ca-pub-6366007730203648`) and Google Ads tag (`AW-936767269`) scripts load in `src/app/layout.tsx`, `<AdBanner />` slot rendering is gated by `NEXT_PUBLIC_ADS_ENABLED === "true"`, and `CrossPromo.tsx` promotes developer Android apps on Google Play.
- **Backend & Deployments:** FastAPI (Python 3.11) with PyMuPDF (`fitz`), Playwright Chromium Headless (with SSRF route blocking), `rembg[cpu]` ONNX runtime, Google Cloud Firestore ratings, and RFC 5987 Unicode downloads; auto-deployed to Vercel (frontend) and Google Cloud Run (backend) on push to `main`.

---

## Platform Catalog (30 Tools & Programmatic Pages Across 4 Categories)

| Category | Tools & Slugs |
| :--- | :--- |
| **PDF Operations (5)** | `/pdf-to-image`, `/pdf-to-jpg`, `/split-pdf` (extract ranges or split all to ZIP), `/merge-pdf`, `/markdown-to-pdf` |
| **Image Processing (8)** | `/background-remover`, `/image-compressor`, `/color-palette`, `/compress-png`, `/compress-jpeg`, `/compress-webp`, `/make-signature-transparent`, `/white-background-product-photos` |
| **Calculators & Math (7)** | `/sip-calculator`, `/investment-calculator`, `/fire-calculator`, `/bmi-calculator`, `/date-calculator`, `/business-days-calculator`, `/age-calculator` |
| **Developer & Text (10)** | `/json-formatter`, `/password-generator`, `/qr-generator`, `/word-counter`, `/text-converter`, `/base64`, `/diff-checker`, `/lorem-ipsum`, `/unit-converter`, `/px-to-rem` |

---

## Competitor Comparisons (6 Pages)

| Route | Competitor Target | Key Search Intent |
| :--- | :--- | :--- |
| `/vs/ilovepdf` | iLovePDF | Free privacy-first alternative without daily file limits |
| `/vs/removebg` | Remove.bg | Free high-resolution cutout downloads without credit subscriptions |
| `/vs/tinypng` | TinyPNG | Local client-side browser compression with zero cloud uploads |
| `/vs/smallpdf` | Smallpdf | Unlimited PDF operations without 2-task daily lockouts or $108/yr paywalls |
| `/vs/ezgif` | Ezgif | Modern, ad-free WebAssembly image optimization with dark mode |
| `/vs/iloveimg` | iLoveIMG | 100% private in-browser batch processing with 1-click ZIP export |

---

## Runbook 1: Adding a New Utility Tool

Follow this procedure when creating a new primary tool:

### 1. Create the Route Directory
Create `src/app/<tool-slug>/`:

- **`page.tsx`** (Server Component):
  ```tsx
  import { Metadata } from "next";
  import ToolClient from "./ToolClient";
  import { JsonLd } from "@/components/JsonLd";
  import { getSoftwareAppSchema } from "@/lib/seo-helpers";

  const ogUrl = "https://www.theutilify.com/api/og?title=Tool%20Name&category=Category&badge=100%25%20Free";

  export const metadata: Metadata = {
    title: "Tool Name - Free Online Utility | Utilify",
    description: "Perform tool action fast, free, and securely in your browser.",
    alternates: { canonical: "/<tool-slug>" },
    openGraph: {
      title: "Tool Name - Free Online Utility | Utilify",
      description: "Perform tool action fast, free, and securely in your browser.",
      url: "https://www.theutilify.com/<tool-slug>",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: "Tool Name" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Tool Name | Utilify",
      description: "Perform tool action fast, free, and securely in your browser.",
      images: [ogUrl],
    },
  };

  export default function Page() {
    const schema = getSoftwareAppSchema({
      name: "Tool Name",
      description: "Perform tool action fast, free, and securely in your browser.",
      slug: "<tool-slug>",
      applicationCategory: "UtilityApplication",
    });

    return (
      <>
        <JsonLd data={schema} />
        <ToolClient />
      </>
    );
  }
  ```

- **`<ToolSlug>Client.tsx`** (Client Component):
  Implement the standard **High-Density 2-Column Responsive Layout** inside `<ToolLayout>`:
  ```tsx
  "use client";

  import { useState } from "react";
  import { ToolLayout } from "@/components/ToolLayout";
  import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
  import { triggerConfetti } from "@/lib/confetti";
  import { Language } from "@/lib/i18n/translations";
  // If financial tool:
  // import { useCurrency } from "@/lib/currency";
  // import { CurrencySelector } from "@/components/CurrencySelector";

  export interface ToolClientProps {
    lang?: Language;
    customTitle?: string;
    customDescription?: string;
    customSummaryDefinition?: string;
    customHowToUse?: { step: string; description: string }[];
    customFaqs?: { question: string; answer: string }[];
    initialTab?: string;
    defaultFormat?: string;
    initialFormat?: string;
  }

  export default function ToolClient({
    lang = "en",
    customTitle,
    customDescription,
    customSummaryDefinition,
    customHowToUse,
    customFaqs,
  }: ToolClientProps = {}) {
    return (
      <ToolLayout
        title={customTitle || "Tool Name"}
        description={customDescription || "Short, compelling description of what the tool accomplishes."}
        summaryDefinition={customSummaryDefinition || "Authoritative, concise 1-2 sentence definition for Generative Engine Optimization (GEO)."}
        howToUse={[
          { step: "Step 1", description: "First action user takes." },
          { step: "Step 2", description: "Second action user takes." },
          { step: "Step 3", description: "Download or copy the output." }
        ]}
        faqs={[
          { question: "Is this tool free?", answer: "Yes, 100% free with no limits." },
          { question: "Are my files stored?", answer: "Never. Files are processed in RAM and wiped immediately." }
        ]}
        relatedTools={[
          { name: "Related Tool 1", href: "/related-tool-1" },
          { name: "Related Tool 2", href: "/related-tool-2" }
        ]}
        detailedContent={(
          <article className="space-y-4">
            <h3>How It Works</h3>
            <p>Detailed technical guide and mathematical/algorithmic explanation.</p>
          </article>
        )}
      >
        {/* High-Density 2-Column Responsive Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Inputs & Configuration */}
          <div className="lg:col-span-5 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Inputs, Sliders, Preset Buttons */}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Live Output, Visualizer & Summary Cards */}
          <div className="lg:col-span-7 space-y-6 lg:sticky lg:top-24 self-start">
            <Card>
              <CardHeader>
                <CardTitle>Results & Output</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Results, Charts, Preview, Action Buttons */}
              </CardContent>
            </Card>
          </div>
        </div>
      </ToolLayout>
    );
  }
  ```
  *(Note: `<ToolLayout>` automatically renders `<ToolWorkflowChaining />` below the tool card; do not render it inside `children`. For file-upload tools using `<FileUploader>`, pass a changing `key={uploaderKey}` state and increment it when resetting via "Convert Another".)*

### 2. Register in Navigation, Grids, and Sitemap
1. **Sitemap:** Add `"/<tool-slug>"` to `tools` array in `src/app/sitemap.ts`.
2. **Home Grid:** Add tool entry to `src/components/ToolsGrid.tsx`.
3. **Footer:** Add link in appropriate category column in `src/components/Footer.tsx`.
4. **Search Ping Engine:** Add to `src/lib/indexnow.ts` and `scripts/ping-search-engines.mjs`.
5. **Command Palette:** Add tool entry to `toolsList` in `src/components/CommandPalette.tsx`.
6. **Workflow Chaining & Layout Flags:** Add next-step workflow recommendation in `src/components/ToolWorkflowChaining.tsx`, and update `isBackendTool` / `isEmbeddableTool` in `src/components/ToolLayout.tsx`.
7. **Embed Engine:** If client-side embeddable, add slug to `EMBEDDABLE_TOOLS` in `src/app/embed/[tool]/page.tsx` (matching `isEmbeddableTool` in `ToolLayout.tsx`).
8. **GEO Manifests:** Add tool summary to `src/app/llms.txt/route.ts` and `src/app/llms-full.txt/route.ts`.
9. **UI Strings & Canonical Slugs:** If adding custom tool controls, selects, or tables, define a typed sub-dictionary in `src/lib/i18n/ui-strings.ts` across `en`, `es`, and `pt` (following patterns in `investmentCalculator`, `sipCalculator`, `ageCalculator`, etc.). When reading or storing tool state, normalize with `getCanonicalToolSlug(slug)`.

---

## Runbook 2: Creating a Programmatic Long-Tail Landing Page

When targeting high-volume specific search intent (e.g. `/pdf-to-jpg`, `/compress-png`, `/compress-jpeg`, `/compress-webp`, `/business-days-calculator`, `/make-signature-transparent`, `/white-background-product-photos`):

1. **Single File Server Component Architecture:** Do **NOT** create a separate `*Client.tsx` wrapper file. Programmatic pages are implemented purely via a single Server Component: `src/app/<slug>/page.tsx`.
2. **Direct Client Component Reuse:** Directly import and render the parent tool's existing client component, passing specialized override props:
   - Example (`src/app/pdf-to-jpg/page.tsx`):
     ```tsx
     import { Metadata } from "next";
     import PdfToImageClient from "../pdf-to-image/PdfToImageClient";
     import { JsonLd } from "@/components/JsonLd";

     export const metadata: Metadata = {
       title: "PDF to JPG Online - Free PDF to JPEG Converter | Utilify",
       description: "Convert PDF documents to high-resolution JPG images online for free...",
       alternates: { canonical: "/pdf-to-jpg" },
     };

     export default function PdfToJpgPage() {
       return (
         <>
           <JsonLd data={schema} />
           <PdfToImageClient
             defaultFormat="jpg"
             customTitle="PDF to JPG Converter"
             customDescription="Convert every page of your PDF into high-quality JPG images instantly..."
             customHowToUse={customHowToUse}
             customFaqs={customFaqs}
           />
         </>
       );
     }
     ```
   - Example (`src/app/business-days-calculator/page.tsx`): Directly renders `<DateCalculatorClient initialTab="diff" customTitle="Business Days Calculator" ... />`.
   - Example (`src/app/compress-png/page.tsx`): Directly renders `<ImageCompressorClient initialFormat="png" customTitle="Compress PNG Online" ... />`.
3. **Dedicated Metadata & Schema:** Define keyword-optimized title, description, OpenGraph tags, and `SoftwareApplication` JSON-LD schema focused on the specific keyword.
4. **Registration:**
   - Add slug to `tools` in `src/app/sitemap.ts`.
   - Add route to `scripts/ping-search-engines.mjs` and `src/lib/indexnow.ts`.
   - Add entry to `src/app/llms.txt/route.ts` and `src/app/llms-full.txt/route.ts`.

---

## Runbook 3: Adding / Extending Multilingual Localization (i18n)

When localizing tools for global audiences (Spanish & Portuguese):

1. **Update Tool Translation Dictionary:**
   - Open `src/lib/i18n/translations.ts`.
   - Add tool slug to `toolTranslations.es` and `toolTranslations.pt` with:
     - `name`: Localized short tool name.
     - `title`: High-CTR localized `<title>` tag.
     - `description`: Localized meta description.
     - `features`: Array of localized highlights.
     - `howToUse`: Array of step objects (`{ step, description }`).
     - `faqs`: Array of localized FAQ objects (`{ question, answer }`).
2. **Ensure Zero English UI String Leakage:**
   - Open `src/lib/i18n/ui-strings.ts`.
   - Verify all shared UI elements (navigation, footer, tool layout headers, file uploader drag-and-drop texts, rating widget labels, cross-promotion banners, currency labels) are localized for `es` and `pt`.
   - For interactive tools with dynamic inputs, selects, table projections, status banners, or result cards (e.g. `sipCalculator`, `fireCalculator`, `investmentCalculator`, `bmiCalculator`), define typed sub-dictionaries in `UIStrings` across `en`, `es`, and `pt`.
   - In components, always bind user-facing strings using `const t = getUIStrings(currentLang);`.
3. **Register in Localized Route:**
   - Open `src/app/[lang]/[tool]/page.tsx`.
   - Add dynamic import: `const NewToolClient = dynamic(() => import("@/app/new-tool/NewToolClient"));`
   - Map slug in `TOOL_COMPONENTS`: `"new-tool": NewToolClient`.
4. **Canonical Slug Resolution:**
   - Use `getCanonicalToolSlug(slug)` and `getLanguageFromPathname(pathname)` whenever resolving tool IDs for ratings, localStorage, or cross-linking to ensure language prefixes (`/es/`, `/pt/`) do not cause fragmented keys.
5. **Update Pings:**
   - Add `"/es/<tool-slug>"` and `"/pt/<tool-slug>"` to `scripts/ping-search-engines.mjs` and `src/lib/indexnow.ts`.
6. **Verification:**
   - Run `npm run build` to confirm static pre-rendering passes for all localized paths.

---

## Runbook 4: Generative Engine Optimization (GEO) & LLM Indexing

When adding new capabilities or tools:

1. **Update `src/app/llms.txt/route.ts`:**
   - Add new tool bullet with URL and 1-sentence capability description.
2. **Update `src/app/llms-full.txt/route.ts`:**
   - Add detailed section documenting endpoints, KaTeX formulas, supported formats, and privacy guarantees.
3. **Verify AI Crawler Access:**
   - Check `src/app/robots.ts` to ensure new routes are not inadvertently blocked for `OAI-SearchBot`, `GPTBot`, `ClaudeBot`, `PerplexityBot`, etc. Keep `/api/` disallowed.

---

## Runbook 5: Mathematical, Timezone & Core Logic Standards

1. **Investment Growth Math & 5-Target Solvers:**
   - Convert annual rate to effective periodic rate per contribution via `getPeriodicRate()`: $\left(1 + \frac{r}{m}\right)^{m/p} - 1$, supporting both monthly ($p = 12$) and annual ($p = 1$) contribution frequencies (`contribFreq`) across compounding frequencies $m \in \{365, 12, 4, 2, 1\}$ and beginning/end-of-period timing.
   - Enforce monotonic ordering for positive rates: $Daily > Monthly > Quarterly > Semi-Annually > Annually$.
   - **5-Target Solving:** When calculating financial parameters (End Balance, Starting Amount, Regular Contribution, Return Rate, Investment Horizon) in `InvestmentCalculatorClient.tsx`, employ iterative numerical solvers (binary search) with verified bounds.
   - **Drawdown / Negative Contributions:** Safely support negative deposits (e.g. retirement withdrawals) without crashing or infinite loops when drawdown rate exceeds return rate.

2. **Dynamic Comma Grouping & Input Normalization:**
   - Clean on focus: display plain numeric string for smooth typing without cursor jumping.
   - Format on blur: format with localized thousands separators (e.g. `10,000` or Indian Lakhs/Crores for `INR`).
   - Strip on parse: `Number(val.replace(/,/g, ""))`. Guard against `NaN` with fallback to `0` or default state.

3. **Timezone-Safe Date Arithmetic:**
   - Never use `new Date("YYYY-MM-DD")` directly for date calculations because ISO date-only strings parse to UTC midnight and roll back 1 day in negative UTC offsets (Americas).
   - Use `parseLocalDate(str)` and `formatLocalDate(date)` for local midnight dates, and `addCalendarMonths(date, months)` with month-end day clamping (`Math.min(originalDay, maxDaysInTargetMonth)`) in `AgeCalculatorClient.tsx` and `DateCalculatorClient.tsx`.
   - Use `Date.UTC(y, m, d)` for day duration math to be 100% immune to 23h/25h Daylight Saving Time (DST) shifts:
     ```ts
     const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
     const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
     const calendarDays = Math.max(0, Math.round((utcB - utcA) / (24 * 60 * 60 * 1000)));
     ```

4. **Measurement Precision:**
   - In `UnitConverterClient.tsx`, snap floating-point epsilon noise (`Math.abs(num - Math.round(num)) < 1e-11`) and use `formatNumber()` with `toPrecision(6)` fallback for small values ($< 10^{-6}$) and large values ($\ge 10^{10}$) to avoid rounding non-zero numbers to `"0"`.

5. **Division-by-Zero Safety & Horizon Modeling:**
   - In `PxToRemClient.tsx`, clamp `baseSize > 0` and equal viewport bounds (`clampMaxVw <= clampMinVw`).
   - In `FireCalculatorClient.tsx`, compute real return via the Fisher equation `(1 + return/100) / (1 + inflation/100) - 1` without artificial lower clamping (`Math.max(0.001, ...)`), clamp inflation denominator `Math.max(0.01, 1 + inflation/100)`, and cap horizons $\ge 100$ years as `"100+ Yrs"` via loop guards (`maxMonths = 1200`). Derive target dates dynamically from `lang` (`es-ES`, `pt-BR`, `en-US`).

6. **LaTeX Template Literal Escaping & Control Character Safety:**
   - In JavaScript/TypeScript template literals (`src/lib/blog-data.ts`), **ALWAYS** use double backslashes for LaTeX commands: `\\frac`, `\\text`, `\\times`, `\\log`, `\\approx`, `\\sqrt`, `\\le`, `\\ge`, `\\pm`, `\\cdot`, etc.
   - **Critical Pitfall:** In JS template literals, `\f` evaluates to Form Feed (`\x0c`) and `\t` evaluates to Tab (`\x09`). If written with single backslashes (`\frac`, `\text`), the runtime string receives `\x0crac` and `\x09ext`, breaking KaTeX parsing.
   - `src/app/blog/[slug]/page.tsx` (`sanitizeMath()`) normalizes `.replace(/\x0c/g, "\\f").replace(/\x08/g, "\\b").replace(/\r(?=[a-zA-Z])/g, "\\r").replace(/\t(?=[a-zA-Z])/g, "\\t")` before KaTeX compilation, and `<MathFormula formula="..." />` (`src/components/MathFormula.tsx`) normalizes `\x0c`, `\t(?=[a-zA-Z])`, and double backslashes `.replace(/\\\\([a-zA-Z]+)/g, "\\$1")` so formulas render correctly whether passed with single or double backslashes.
   - **Markdown Inline Code in Template Literals:** When writing backtick snippets inside template literals, format carefully (e.g. `(\`\` \`\`\` \`\`)`) to prevent premature termination of template literals.

7. **Unicode Character Safety in String Tools:**
   - In string manipulation and text analysis tools (e.g. Word Counter, Text Converter), never use ASCII-only ranges `/[^a-z0-9]/g`.
   - Always use Unicode property escapes `/[^\p{L}\p{N}]/gu` (or `/[^\p{L}\p{N}\s_-]/gu` when allowing whitespace and punctuation) with the `u` flag to preserve accented letters (`á`, `é`, `í`, `ó`, `ú`, `ñ`, `ç`, etc.).
   - When specifying hyphens in character classes under the `u` flag, place the hyphen at the end (`[\s_-]`) or escape it (`[\s\-_]`) to avoid syntax error TS1516 ("A character class range must not be bounded by another character class").

8. **Calculator Boundary Handling, Presets & 1-Click Resets:**
   - Every financial and health calculator must provide quick scenario presets (e.g., "College Fund", "Retirement Nest Egg", "Down Payment") and a 1-click Reset button restoring verified defaults.

9. **Cryptographic Randomness (No Modulo Bias):**
   - Security generators (`PasswordGeneratorClient.tsx`) must use `window.crypto.getRandomValues` with rejection sampling (`max = Math.floor(0x100000000 / len) * len`) and unbiased Fisher-Yates shuffling rather than `Math.random()` or biased `% len`.

---

## Runbook 6: Category Pillar Hub Pages

1. Create `src/app/category/<category-slug>/page.tsx`.
2. Use `CategoryHubLayout.tsx`.
3. Register `"/category/<category-slug>"` in `categoryHubs` in `src/app/sitemap.ts`.

---

## Runbook 7: SaaS Alternative Comparison Pages

1. Create `src/app/vs/<competitor-slug>/page.tsx`.
2. Use `ComparisonLayout.tsx`.
3. Register `"/vs/<competitor-slug>"` in `comparisonPages` in `src/app/sitemap.ts` and `src/components/Footer.tsx`.

---

## Runbook 8: Writing & Publishing an In-Depth Guide

1. Open `src/lib/blog-data.ts` and add an entry to `blogPosts`:
   - `slug`: kebab-case URL identifier.
   - `title`: High-intent headline.
   - `excerpt`: 1–2 sentence compelling summary.
   - `date`: ISO/display date string (use `getDynamicBlogDate(index, totalNewBlogs)` when adding a batch of new guides).
   - `author`: Always `"The Utilify Editorial Team"`.
   - `readTime`: Estimated reading time.
   - `category`: String category matching existing blog filters (`"Productivity"`, `"Developer"`, `"Design"`, `"Finance"`, `"Security"`, `"Development"`, `"Health"`, `"Tech"`, `"PDF"`).
   - `content`: 800+ words of markdown structured with `###` headings, comparison tables, step-by-step instructions, KaTeX equations, and internal links.

2. **Mirror Lightweight Metadata (`src/lib/blog-meta.ts` — MANDATORY):**
   - Add the exact matching metadata object (`slug`, `title`, `excerpt`, `date`, `author`, `readTime`, `category`) to `blogMetadata` in `src/lib/blog-meta.ts` (using `getDynamicBlogDate()` identically if used in `blog-data.ts`).
   - `src/app/blog/[slug]/opengraph-image.tsx` runs on `runtime = "nodejs"` and reads `src/lib/blog-meta.ts` (decoupled from `blog-data.ts` to keep serverless bundles lightweight and below Vercel's 1MB Edge limit).

3. **Editorial, Math & Heading Formatting Rules:**
   - **Zero Foreign Boilerplate:** Never paste UI widgets, file dropzone HTML, or filler text from other tools into articles.
   - **LaTeX Formulas:** Always use double backslashes (`\\frac{A}{B}`, `\\text{Years}`) for block math `$$...$$` and inline math `\(...\)` or `$..$`.
   - **Automatic Headings & Table of Contents:** The custom `marked` renderer in `src/app/blog/[slug]/page.tsx` automatically converts `##` and `###` headings into kebab-case anchor IDs (`scroll-mt-24`), populating the interactive `<TableOfContents />` and search sitelinks.
   - **Code Blocks in Template Strings:** Escape inline backticks carefully to avoid breaking the surrounding TypeScript template literal.

4. **Verify Build:**
   ```bash
   npx tsc --noEmit
   npm run build
   ```

---

## Runbook 9: Search Engine & IndexNow Submission

1. **Automated Submission on Build:**
   Runs automatically via `npm run build` (`postbuild` hook in `package.json`). Submits all sitemap URLs (currently 230 URLs across 3 IndexNow endpoints: `api.indexnow.org/indexnow`, `www.bing.com/indexnow`, `yandex.com/indexnow`, plus Google and Bing XML sitemap pings).
2. **Manual CLI Submission:**
   ```bash
   npm run ping
   ```
3. **On-Demand API:**
   - `GET https://www.theutilify.com/api/indexnow?action=submit-all`

---

## Runbook 10: Adding Backend Microservices (`/backend`)

When a tool requires heavy server-side computation (ONNX AI inference, PyMuPDF, Playwright), refer to [backend/AGENTS.md](../../../backend/AGENTS.md) for full endpoint contracts, SSRF route blocking (`_is_blocked_url`), single-session memory/threading rules (`rembg_lock`, `asyncio.to_thread`), and error handling:

1. Add async endpoint in `backend/main.py`:
   ```python
   @app.post("/custom-tool/action")
   async def custom_tool_action(file: UploadFile = File(...)):
       if not file.filename.endswith(".ext"):
           raise HTTPException(status_code=400, detail="Invalid file format.")
       
       file_bytes = await file.read()
       # Process purely in-memory using io.BytesIO() (offload CPU work with asyncio.to_thread)
       output_buffer = io.BytesIO()
       # ... execute transformation ...
       output_buffer.seek(0)
       
       return Response(
           content=output_buffer.getvalue(),
           media_type="application/octet-stream",
           headers={"Content-Disposition": format_content_disposition("result.ext")}
       )
   ```
2. In frontend client, call endpoint via `uploadToBackend("/custom-tool/action", [file])` from `@/lib/api`.

---

## Runbook 11: Community Ratings & Google Cloud Firestore

1. **Architecture & Storage:**
   - Ratings stored in Google Cloud Firestore in collection `ratings` with document ID = `<tool-slug>`.
   - Cloud Run backend connects via `google-cloud-firestore` with Google Application Default Credentials (ADC).
   - In local development, falls back automatically to local file cache (`_resolve_ratings_file()`).
2. **Submitting Ratings:**
   - `POST /api/rate` with `{ "tool": "slug", "rating": 5 }` executes atomic increments (`firestore.Increment`).
3. **Authenticity Policy:**
   - Only 100% genuine user votes are permitted. Pre-seeded reviews are strictly prohibited.

---

## Runbook 12: Cloud Run Operations & Cost Control

1. **Dynamic Port Binding (`PORT`):**
   - Cloud Run allocates dynamic ports. Container CMD in `Dockerfile` must use:
     ```dockerfile
     CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
     ```
2. **Artifact Registry Cost Optimization:**
   - Configure a 2-rule automated Cleanup Policy in Google Cloud Console Artifact Registry (`cloud-run-source-deploy`):
     - **Rule 1 (Keep Recent):** Keep most recent versions (Keep count: 2).
     - **Rule 2 (Delete Stale):** Conditional delete (Any tag state, older than 7 days).
3. **Unicode Filename Compliance:**
   - Always wrap file download headers with `format_content_disposition(filename)` in `backend/main.py`.

---

## Runbook 13: UI Components, Base UI & Tailwind CSS v4 Conventions

1. **Tailwind CSS v4 CSS-First Architecture:**
   - No `tailwind.config.js` exists or should be created.
   - Custom utility classes, theme variables, and `@custom-variant` definitions are written in `src/app/globals.css` with `@import "tailwindcss";`.
2. **Base UI Primitives:**
   - Configured in `components.json` with style `base-nova` using `@base-ui/react` primitives (no Radix UI packages are installed).
   - When using Base UI Slider (`src/components/ui/slider.tsx`), `onValueChange` passes `number | readonly number[]`. Always handle as `(val) => setField(Array.isArray(val) ? val[0] : val)`.
3. **High-Density 2-Column Responsive Layout Pattern:**
   - All tool interfaces must use `grid grid-cols-1 lg:grid-cols-12 gap-6`.
   - Controls/inputs in column 1 (`lg:col-span-5` or `lg:col-span-6`), outputs/previews sticky in column 2 (`lg:col-span-7` or `lg:col-span-6` with `lg:sticky lg:top-24 self-start`).
4. **Multi-Currency System Integration:**
   - Use `const { currency, setCurrency, info: currencyInfo, format: formatCurrency, formatCompact, formatInput } = useCurrency();` in financial tools.
   - Place `<CurrencySelector value={currency} onChange={setCurrency} size="sm" />` in the inputs header.
   - Format numeric outputs using `formatCurrency(val)` / `formatCompact(val)` (or `formatCurrencyValue(val, currency)`), and format input strings using `formatInput(numStr)` or `formatNumberWithCurrency(numStr, currency)` (takes the `currency` code string, not `currencyInfo`).
5. **Multilingual Component String Rule:**
   - Always extract text via `getUIStrings(lang)` from `@/lib/i18n/ui-strings` rather than writing static strings.

---

## Runbook 14: Verification & Deployment

1. **Development & Verification:**
   ```bash
   npm run dev       # Start Turbopack local dev server (http://localhost:3000)
   npx tsc --noEmit  # Verify TypeScript static types (must pass with 0 errors)
   npm run lint      # Run ESLint validation
   npm run build     # Build production bundle (pre-renders static routes + runs postbuild ping for all sitemap URLs, currently 230)
   npm run ping      # Submit all platform URLs (currently 230) to IndexNow (Central, Bing, Yandex) and sitemap pings
   npm run indexnow  # Alias for npm run ping
   ```
   Ensure 0 TypeScript errors, clean static generation for all pre-rendered SSG routes, and successful execution of `postbuild` search engine pinging.


2. **Verify Backend Locally:**
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   pip install -r requirements.txt
   playwright install chromium
   uvicorn main:app --reload --port 8000
   ```
   *(Or run `.\run_backend.ps1` from the repository root)*

3. **Deploy:**
   Commit and push to `main` branch:
   ```bash
   git add .
   git commit -m "feat: description of changes"
   git push origin main
   ```
   - Vercel automatically deploys the frontend.
   - Google Cloud automatically builds and deploys the backend to Cloud Run.
