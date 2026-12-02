<!-- BEGIN:nextjs-agent-rules -->
# Next.js 16 & Modern Web App Guidelines

This repository uses Next.js 16 (App Router), React 19, and TypeScript.
- APIs, conventions, and file structure may differ from older training data. Heed deprecation notices and read Next.js documentation when needed.
- Dynamic route params in Next.js 16 are Promises: `const { slug } = await params;` or `const { tool, lang } = await params;`.
- Server Components are the default. Add `"use client";` only when using React state, lifecycle hooks (`useState`, `useEffect`, `useRef`), or browser APIs.
<!-- END:nextjs-agent-rules -->

# The Utilify (www.theutilify.com) - Developer & Agent Guide

Welcome to **The Utilify** — a professional-grade, privacy-first, free suite of online productivity, developer, PDF, and image utilities.

- **Production Domain:** `https://www.theutilify.com`
- **GitHub Repository:** `https://github.com/vaibhavdeshmukhdeveloper/the-utilify`
- **Frontend CI/CD:** Auto-deployed to **Vercel** on every push to `main`.
- **Backend CI/CD:** Containerized with Docker and auto-deployed to **Google Cloud Run** on every push to `main`.

---

## 1. Architecture & Core Tech Stack

### Frontend (`/src`)
- **Framework:** Next.js 16 (App Router, Turbopack) + React 19 + TypeScript.
- **Styling:** Tailwind CSS v4 CSS-first architecture (`@import "tailwindcss";` in `src/app/globals.css`, no `tailwind.config.js`).
- **Theme & Typography:** `next-themes` (Dark/Light mode with glassmorphic navigation and animated theme toggles) and Google Fonts `Inter` (`--font-inter`) / `Outfit` (`--font-outfit`) configured in `src/app/layout.tsx`.
- **Icons & UI:** `lucide-react`, `@base-ui/react` (`components.json` with style `base-nova`; no Radix UI packages are installed), `sonner` for toast notifications.
- **Micro-Interactions:** `canvas-confetti` (`src/lib/confetti.ts`) for celebratory feedback on copying, calculations, and downloads.
- **Math Rendering:** `katex` + `src/components/MathFormula.tsx` (normalizing `\x0c` -> `\\f`, `\t(?=[a-zA-Z])` -> `\\t`, and double backslashes `\\\\([a-zA-Z]+)` -> `\\$1`) for LaTeX formulas in interactive financial/health tools, plus server-side KaTeX rendering in blog articles (`src/app/blog/[slug]/page.tsx`) via custom `marked` extensions with `sanitizeMath()` control character normalization (`\x0c` -> `\\f`, `\x08` -> `\\b`, `\r(?=[a-zA-Z])` -> `\\r`, `\t(?=[a-zA-Z])` -> `\\t`).
- **Client Execution:** Formatters, encoders, calculators, QR generation (`qrcode`), Markdown parsing (`marked`), PX to REM converters, and batch image compression (via `jszip` + Canvas API) execute 100% client-side for zero server latency.
- **Privacy-First Multi-Currency Engine:** `src/lib/currency.ts` providing **38 popular world currencies** (`POPULAR_CURRENCIES`), client-side timezone/locale auto-detection without server requests or IP lookups, Indian Lakh/Crore vs. Western numbering, `localStorage` persistence (`theutilify_preferred_currency`) with same-window custom event sync (`theutilify:currency-change`), formatting helpers (`formatCurrencyValue`, `formatCompactCurrency`, `formatNumberWithCurrency`), `useCurrency()`, and `<CurrencySelector />`.
- **High-Density 2-Column Responsive Layout Architecture:** All 30 tools implement a space-effective 2-column layout (`grid grid-cols-1 lg:grid-cols-12 gap-6`) positioning inputs on the left and sticky live preview/results on the right (`lg:sticky lg:top-24`), maximizing above-the-fold workspace efficiency on desktop and cleanly stacking on mobile.
- **Recently Visited Tools Tray:** `ToolLayout.tsx` automatically logs visited tools to `localStorage` (`utilify-recent-tools`, maximum 4 items) for fast navigation.
- **Embed Engine:** `/embed/[tool]` route rendering standalone iframe widgets with canonical backlinks for **22 embeddable routes** in `EMBEDDABLE_TOOLS` (`src/app/embed/[tool]/page.tsx`), accompanied by `EmbedModal.tsx` for 1-click embed code copying (`ToolLayout.tsx` maintains a matching `isEmbeddableTool` list of 22 slugs — keep both aligned when adding embeddable tools).
- **Dynamic OpenGraph & Internal API Routes:**
  - `/api/og` (`src/app/api/og/route.tsx`) and `src/app/opengraph-image.tsx` use Next.js built-in `next/og` (`ImageResponse`) on `runtime = "edge"` (not `@vercel/og`).
  - `src/app/blog/[slug]/opengraph-image.tsx` uses `next/og` on `runtime = "nodejs"` reading lightweight metadata from `src/lib/blog-meta.ts` (decoupled from `src/lib/blog-data.ts` to stay under Vercel's 1MB Edge bundle limit).
  - Route Handlers `/api/ratings` and `/api/markdown-to-pdf` proxy client requests to the FastAPI backend with automatic fallback caching on `/api/ratings`, while `/api/image-compressor` (Sharp) and `/api/indexnow` provide Node.js image compression fallback and on-demand IndexNow submission.
- **Monetization & Promotion:** Google AdSense (`ca-pub-6366007730203648`) and Google Ads tag (`AW-936767269`) scripts load in `src/app/layout.tsx`, while `<AdBanner />` ad slot rendering is gated by `NEXT_PUBLIC_ADS_ENABLED === "true"`; `CrossPromo.tsx` features developer Android apps on Google Play.

### Backend (`/backend`)
- **Runtime:** Python 3.11 + FastAPI + Uvicorn + Docker on Google Cloud Run (`rembg[cpu]` ONNX background removal, PyMuPDF `fitz` PDF splitting/merging/rasterization, Playwright Chromium headless HTML-to-PDF with SSRF route blocking, Google Cloud Firestore ratings with local JSON fallback, and RFC 5987 Unicode download headers).
- See [backend/AGENTS.md](backend/AGENTS.md) for full endpoint contracts, SSRF protection, single-session memory/threading invariants, Firestore persistence, and Cloud Run operations.

---

## 2. Platform Catalog (30 Production Tools & Programmatic Landing Pages)

### PDF Tools (5)
1. **PDF to Image (`/pdf-to-image`):** Converts multi-page PDF documents into high-DPI (150 DPI) PNG or JPG images packaged into a ZIP archive in RAM.
2. **PDF to JPG (`/pdf-to-jpg`):** Dedicated high-volume programmatic landing page converting multi-page PDFs to JPG images for rapid sharing.
3. **Split PDF (`/split-pdf`):** Extracts custom page numbers or ranges (e.g. `1-3, 5, 8-10`) into an isolated PDF, or splits every individual page into separate PDFs bundled in a ZIP archive.
4. **Merge PDF (`/merge-pdf`):** Combines multiple uploaded PDF files sequentially into a single unified document.
5. **Markdown to PDF (`/markdown-to-pdf`):** Compiles GitHub-flavored Markdown with KaTeX equations into a pixel-perfect A4 PDF via headless Chromium.

### Image Tools & Programmatic Landing Pages (8)
6. **AI Background Remover (`/background-remover`):** Removes image backgrounds with sub-pixel precision using deep neural network models (`isnet-general-use`, `u2net`, etc.), complete with an interactive Before/After comparison slider (`BeforeAfterSlider.tsx`) and manual touchup eraser.
7. **Image Compressor (`/image-compressor`):** Client-side batch compression supporting JPEG, PNG, and WebP with individual and bulk `.zip` download support (`jszip`), plus Node.js Sharp fallback (`/api/image-compressor`).
8. **Color Palette Generator (`/color-palette`):** Extracts color schemes from uploaded images (Canvas API) and generates harmonic palettes (Monochromatic, Complementary, Triadic, Analogous) exportable to CSS/Tailwind/HEX.
9. **Compress PNG (`/compress-png`):** Dedicated programmatic landing page targeting PNG compression with 32-bit RGBA alpha transparency preservation.
10. **Compress JPEG (`/compress-jpeg`):** Dedicated programmatic landing page targeting lossy JPEG compression and Core Web Vitals (LCP) reduction.
11. **Compress WebP (`/compress-webp`):** Dedicated programmatic landing page targeting modern next-gen WebP compression for maximum bandwidth savings.
12. **Make Signature Transparent (`/make-signature-transparent`):** Isolates handwritten signature ink strokes from paper photos into transparent PNGs for PDF signing.
13. **White Background Product Photos (`/white-background-product-photos`):** Replaces messy backdrops with pure `#FFFFFF` Amazon, Shopify, and eBay compliant studio backgrounds.

### Financial & Health Calculators (7)
14. **SIP Calculator (`/sip-calculator`):** Systematic Investment Plan monthly compound wealth growth calculator with monthly/annual compounding frequencies, beginning/end timing, multi-currency support (`CurrencySelector.tsx`), dynamic comma grouping, preset scenarios, 1-click reset, CSV export, LaTeX formula breakdowns, and interactive SVG visualizers (`CalculatorCharts.tsx`).
15. **Investment Calculator (`/investment-calculator`):** Comprehensive compound wealth calculator featuring a 5-target solver (End Balance, Starting Amount, Regular Contribution, Return Rate, Investment Horizon), drawdown / negative contribution support, 5 compounding frequencies (Annually, Semi-Annually, Quarterly, Monthly, Daily), monthly or annual contribution frequency (`contribFreq`), beginning/end timing, multi-currency support, dynamic comma grouping, and preset scenarios.
16. **FIRE Calculator (`/fire-calculator`):** Financial Independence Retire Early calculator computing 4% rule targets, Lean FIRE (75%), Standard FIRE (100%), and Fat FIRE (125%) milestones with Fisher inflation adjustment, 100+ year horizon handling, multi-currency support, dynamic comma grouping, and localized milestone dates.
17. **BMI Calculator (`/bmi-calculator`):** Body Mass Index and healthy weight calculator (Metric & Imperial) with WHO classification tiers, healthy weight ranges, and LaTeX proof breakdowns.
18. **Date Calculator (`/date-calculator`):** Date arithmetic, interval duration, business day counts, and timezone-safe duration breakdown.
19. **Business Days Calculator (`/business-days-calculator`):** Dedicated programmatic landing page calculating working days, weekends, and project timelines.
20. **Age Calculator (`/age-calculator`):** Exact chronological age calculator (years, months, days, minutes, seconds), next birthday countdown, and timezone-safe leap-year handling.

### Developer Utilities & Text Tools (10)
21. **JSON Formatter & Validator (`/json-formatter`):** Real-time JSON validation, tree/raw view toggles, key sorting, indentation formatting (2/4 spaces/tabs), and minification.
22. **Password Generator (`/password-generator`):** Cryptographically secure (`crypto.getRandomValues` with rejection sampling and unbiased Fisher-Yates shuffle) customizable passwords with entropy score, NIST-aligned strength analyzer, and deep-link URL parameter support.
23. **QR Code Generator (`/qr-generator`):** Customizable QR generator for URLs, Wi-Fi credentials, vCards, Email, and plain text with error correction levels (L/M/Q/H), color pickers, and PNG/SVG downloads.
24. **Word Counter & Text Analyzer (`/word-counter`):** Real-time character, word, sentence, paragraph, reading time, speaking time, and top-keyword frequency analyzer.
25. **Case & Text Converter (`/text-converter`):** Multi-case string conversion (camelCase, PascalCase, snake_case, kebab-case, UPPERCASE, lowercase, Title Case, Sentence case) and whitespace normalization.
26. **Base64 Encoder / Decoder (`/base64`):** Text and binary file Base64 encoding/decoding with Data URI previews and UTF-8 compliance.
27. **Diff & Text Comparison Checker (`/diff-checker`):** Visual side-by-side and unified text comparison with character/word/line level highlighting.
28. **Lorem Ipsum Generator (`/lorem-ipsum`):** Dummy placeholder text generator with custom paragraph, word, byte, and list counts with optional HTML formatting.
29. **Unit Converter (`/unit-converter`):** Multi-category unit converter across 5 measurement dimensions (Length, Weight, Temperature, Area, Volume) with high-precision small quantity formatting.
30. **PX to REM Converter (`/px-to-rem`):** Bidirectional PX ↔ REM/EM/PT converter, CSS `clamp()` fluid typography generator with division-by-zero guards, and Tailwind v4 spacing token cheat sheet.

---

## 3. Multilingual Architecture (i18n)

### Category Hubs & Localized Routes
- **Spanish Hub (`/es`):** Curated Spanish landing page highlighting core PDF, image, and financial tools.
- **Portuguese Hub (`/pt`):** Curated Portuguese landing page for Brazilian & Portuguese audiences.
- **Dynamic Localized Tool Routes (`/[lang]/[tool]`):** Powered by `src/app/[lang]/[tool]/page.tsx` with static site generation (`generateStaticParams` pre-rendering 38 localized routes: 19 Spanish + 19 Portuguese).
- **Dual Translation Architecture:**
  1. **Tool Metadata & SEO (`src/lib/i18n/translations.ts`):** Centralized translation repository with tool names, titles, meta descriptions, feature lists, step-by-step guides, and localized FAQs for Spanish and Portuguese. Also exports `getCanonicalToolSlug(slug)` and `getLanguageFromPathname(pathname)` for language-agnostic tool resolution.
  2. **UI Strings & Components (`src/lib/i18n/ui-strings.ts`):** Centralized dictionary providing typed, zero-leakage strings (`getUIStrings(lang)`) for navigation, footer, tool layout headers/badges, file uploader labels, rating widget copy, currency labels, and cross-promotion across English, Spanish, and Portuguese.
- **Bidirectional `hreflang` Tags:** Automatically configured via `alternates.languages` (`en`, `es`, `pt`, and `x-default`) across localized routes (`/[lang]/[tool]`, `/es`, `/pt`) and core English tool pages to prevent duplicate content penalties.

---

## 4. Generative Engine Optimization (GEO) & AI Crawlers

### Machine-Readable LLM Manifests
- **`/llms.txt` (`src/app/llms.txt/route.ts`):** Concise markdown index designed for LLMs, Perplexity, and AI search engines detailing the site's privacy-first architecture, tools, and category hubs.
- **`/llms-full.txt` (`src/app/llms-full.txt/route.ts`):** Comprehensive technical manifest documenting full URL endpoints, math formulas, schemas, and usage specifications (`src/app/llms-full.txt/route.ts` dynamically embeds `blogMetadata` from `src/lib/blog-meta.ts` with `dynamic = "force-static"`).
- **Discovery Links (`src/app/layout.tsx`):** `<link rel="describedby" type="text/markdown" href="https://www.theutilify.com/llms.txt">`, `<link rel="alternate" type="text/plain" href="https://www.theutilify.com/llms.txt">`, and `<link rel="alternate" type="application/rss+xml" href="https://www.theutilify.com/feed.xml">`.

### AI Crawler Configuration (`src/app/robots.ts`)
Explicitly welcomes modern AI indexers alongside standard search bots while disallowing `/api/`:
- `Googlebot`, `Bingbot`, `Yandex`, `SeznamBot`, `Applebot`
- `OAI-SearchBot`, `GPTBot` (OpenAI / ChatGPT Search)
- `ClaudeBot`, `anthropic-ai` (Anthropic)
- `PerplexityBot` (Perplexity AI)
- `Meta-ExternalAgent` (Meta AI)
- `cohere-ai` (Cohere)
- `CCBot` (Common Crawl)

---

## 5. SEO, Schema.org, Pillar Pages & Indexing Automation

### Category Hub Pillar Pages (`/category/*`)
- `/category/pdf-tools`: Hub page featuring PDF to Image, PDF to JPG, Split PDF, Merge PDF, and Markdown to PDF.
- `/category/image-tools`: Hub page featuring AI Background Remover, Image Compressor, Color Palette Generator, and format optimizers.
- `/category/developer-tools`: Hub page featuring JSON Formatter, Base64, Diff Checker, Password Generator, QR Generator, Text Converter, Lorem Ipsum, Word Counter, PX to REM.
- `/category/financial-calculators`: Hub page featuring SIP Calculator, Investment Calculator, FIRE Calculator, BMI Calculator, Date Calculator, Business Days Calculator, Age Calculator, Unit Converter.
- Built using `CategoryHubLayout.tsx` for high topical authority and internal linking.

### SaaS Alternative Comparison Landing Pages (`/vs/*`)
- `/vs/ilovepdf`: "The Utilify vs iLovePDF" highlighting privacy, zero file retention, and unlimited free batch operations.
- `/vs/removebg`: "The Utilify vs Remove.bg" highlighting 100% free high-resolution downloads without subscription credits.
- `/vs/tinypng`: "The Utilify vs TinyPNG" highlighting local client-side compression and WebP support.
- `/vs/smallpdf`: "The Utilify vs Smallpdf" highlighting zero 2-task daily limits and no subscription paywalls.
- `/vs/ezgif`: "The Utilify vs Ezgif" highlighting ad-free, modern WebAssembly image tools.
- `/vs/iloveimg`: "The Utilify vs iLoveIMG" highlighting zero cloud storage and instant batch ZIP exports.
- Built using `ComparisonLayout.tsx`.

### Automated Search Engine & IndexNow Submission
- **Lifecycle Hook (`package.json`):** `"postbuild": "node scripts/ping-search-engines.mjs"` automatically triggers upon successful production builds on Vercel and Google Cloud Run.
- **IndexNow Protocol:** Automatically submits all platform URLs (currently **230 URLs**: 51 static base routes, 38 localized routes, and 141 blog posts dynamically parsed from `src/lib/blog-data.ts`) to 3 IndexNow endpoints (`api.indexnow.org/indexnow`, `www.bing.com/indexnow`, and `yandex.com/indexnow`) with domain verification key `8e4f1a293c7d4b6e8a0f2c4e6a8d0b2f`, plus Google and Bing XML sitemap pings.
- **On-Demand Endpoints:** `npm run ping` (or `npm run indexnow`) CLI command and `GET /api/indexnow?action=submit-all` (via `src/lib/indexnow.ts`).

### Dynamic OpenGraph & Meta Engine (`src/app/api/og/route.tsx` & File-Based OG)
- **API Route:** Edge runtime dynamic 1200x630 OG image generator (`/api/og`, using `next/og` `ImageResponse`) accepting `title`, `description`, `category`, and `badge`. Linked across tool pages, category hubs, root layout, and blog post metadata (`src/app/blog/[slug]/page.tsx`).
- **File-Based Blog OG:** Dedicated Next.js Node.js runtime metadata generator `src/app/blog/[slug]/opengraph-image.tsx` reading lightweight metadata from `src/lib/blog-meta.ts` to render customized branded cards for each of the 141 articles without exceeding Vercel's 1MB Edge limit.

### Dynamic RSS 2.0 Feed (`src/app/feed.xml/route.ts`)
- Automated XML feed generated from 141 in-depth articles in `src/lib/blog-data.ts`.

### Structured Data (Schema.org JSON-LD) & Article Headings
- **Tool Pages:** `src/lib/seo-helpers.ts` provides `getSoftwareAppSchema()` with `SoftwareApplication`, `offers: { price: "0.00" }`, and conditional `AggregateRating` (emitted only when `reviewCount > 0 && ratingValue > 0`).
- **Tool Layout:** `src/components/ToolLayout.tsx` automatically injects `FAQPage`, `HowTo`, and `BreadcrumbList` JSON-LD schemas.
- **Blog Pages:** `src/app/blog/[slug]/page.tsx` injects `Article` and `BreadcrumbList` JSON-LD. In addition, the custom `marked` heading renderer automatically extracts kebab-case anchor IDs for `h2` and `h3` headings (`scroll-mt-24`), driving both the interactive `<TableOfContents />` and search sitelinks.
- **Comparison Pages:** `src/components/ComparisonLayout.tsx` injects `FAQPage` and `BreadcrumbList` JSON-LD.
- **Sitemap & Robots:** `src/app/sitemap.ts` and `src/app/robots.ts` index all 51 static base routes, 38 localized routes, and 141 blog posts (230 indexed URLs total). Embedded widgets (`/embed/[tool]`) specify `robots: { index: false, follow: true }` and are excluded from sitemaps by design.

---

## 6. Mathematical, Timezone & Core Logic Standards

1. **Investment & Financial Compounding:**
   - Convert annual rate to effective periodic rate per contribution via `getPeriodicRate()`: $\left(1 + \frac{r}{m}\right)^{m/p} - 1$, supporting both monthly ($p = 12$) and annual ($p = 1$) contribution frequencies (`contribFreq`) across compounding frequencies $m \in \{365, 12, 4, 2, 1\}$ and beginning/end-of-period timing.
   - Ensure strict monotonic ordering for positive rates: $Daily > Monthly > Quarterly > Semi-Annually > Annually$.
   - **5-Target Solver Support:** When implementing financial calculators (`InvestmentCalculatorClient.tsx`), support multi-target solving (End Balance, Starting Amount, Regular Contribution, Return Rate, and Horizon) with numerical iteration (binary search) bounded by realistic financial limits.
   - **Drawdown & Negative Cashflows:** Safely support negative contributions (retirement withdrawals/decumulation) without crashing or infinite loops when the drawdown exceeds growth.

2. **Dynamic Comma Grouping & Input Normalization:**
   - On input focus: show clean numeric strings without commas for effortless editing.
   - On input blur: format numbers with localized comma grouping (e.g. `10,000`).
   - On input change / parse: always strip commas before converting to float: `Number(val.replace(/,/g, ""))`.
   - Never allow `NaN` to propagate into state or calculations; provide fallback to `0` or validated defaults.

3. **Timezone-Safe Calendar Math:**
   - Never use `new Date("YYYY-MM-DD")` for date calculation, as ISO date strings parse to UTC midnight and shift to the previous day in timezones with negative UTC offsets (US/Americas).
   - Always parse using local midnight:
     ```ts
     function parseLocalDate(dateStr: string): Date | null {
       const [y, m, d] = dateStr.split("-").map(Number);
       return new Date(y, m - 1, d);
     }
     ```
   - For calendar-month additions and age stepping (`AgeCalculatorClient.tsx`, `DateCalculatorClient.tsx`), use `addCalendarMonths(date, months)` with month-end day clamping (`Math.min(originalDay, maxDaysInTargetMonth)`) so Jan 31 + 1 month clamps to Feb 28/29 instead of rolling into March.
   - For calendar day counts, use UTC timestamps (`Date.UTC(y, m, d)`) to eliminate 23-hour or 25-hour Daylight Saving Time (DST) clock-shift discrepancies:
     ```ts
     const utcA = Date.UTC(dateA.getFullYear(), dateA.getMonth(), dateA.getDate());
     const utcB = Date.UTC(dateB.getFullYear(), dateB.getMonth(), dateB.getDate());
     const calendarDays = Math.max(0, Math.round((utcB - utcA) / (24 * 60 * 60 * 1000)));
     ```

4. **Small-Quantity Precision:**
   - When converting measurements (`UnitConverterClient.tsx`), avoid blanket `toFixed(6)` which rounds small values to `"0"`. Snap floating-point epsilon noise (`Math.abs(num - Math.round(num)) < 1e-11`) and use `toPrecision(6)` fallback for numbers $< 10^{-6}$ or $\ge 10^{10}$.

5. **Division-by-Zero Safety & Horizon Modeling:**
   - In fluid typography `clamp()`, guard against `baseSize <= 0` and equal viewport boundaries (`clampMaxVw <= clampMinVw`).
   - In retirement calculations (`FireCalculatorClient.tsx`), calculate real returns via the Fisher equation `(1 + return/100) / (1 + inflation/100) - 1` without artificial lower clamping (`Math.max(0.001, ...)`), allowing accurate modeling of zero or negative real returns while capping time horizons $\ge 100$ years as `"100+ Yrs"` via simulation loop guards (`maxMonths = 1200`).
   - For all user-facing milestone date calculations, dynamically resolve date locale from `lang` (`es-ES`, `pt-BR`, `en-US`) to eliminate hardcoded English month formatting.

6. **Template Literal LaTeX Escaping Standards & Control Character Safety:**
   - In JavaScript/TypeScript template literals (e.g. `src/lib/blog-data.ts`), **ALWAYS** escape LaTeX command backslashes with double backslashes: `\\frac`, `\\text`, `\\times`, `\\log`, `\\approx`, `\\sqrt`, `\\le`, `\\ge`, `\\pm`, `\\cdot`, etc.
   - **Critical JS Parser Pitfall:** In JS template literals, `\f` evaluates to Form Feed (`\x0c`) and `\t` evaluates to Tab (`\x09`). If written with single backslashes (`\frac`, `\text`), the runtime string receives `\x0crac` and `\x09ext`, corrupting KaTeX parsing.
   - `src/app/blog/[slug]/page.tsx` (`sanitizeMath()`) normalizes `.replace(/\x0c/g, "\\f").replace(/\x08/g, "\\b").replace(/\r(?=[a-zA-Z])/g, "\\r").replace(/\t(?=[a-zA-Z])/g, "\\t")` before KaTeX compilation, and `<MathFormula formula="..." />` (`src/components/MathFormula.tsx`) normalizes `\x0c`, `\t(?=[a-zA-Z])`, and double backslashes `.replace(/\\\\([a-zA-Z]+)/g, "\\$1")` so formulas render correctly whether passed with single or double backslashes. The lookahead `(?=[a-zA-Z])` ensures LaTeX commands starting with `\t` or `\r` (e.g. `\text`, `\times`, `\theta`, `\to`, `\tau`, `\rightarrow`) are restored while preserving legitimate whitespace formatting elsewhere.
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

## 7. Interactive Components & Platform Features

- **Global Command Palette (`CommandPalette.tsx`):** `Ctrl+K` / `Cmd+K` instant search modal across the 30 platform tools (`toolsList`) and recently visited tools (`utilify-recent-tools`).
- **Multi-Currency Selector (`CurrencySelector.tsx`):** Privacy-first currency selector supporting 38 currencies with flag icons, search filtering, client-side timezone auto-detection, and persistent `localStorage` + custom event synchronization.
- **High-Density 2-Column Tool Layout:** Standardized across all 30 tools to maximize viewport utility on desktop (`grid-cols-1 lg:grid-cols-12`) while keeping inputs and outputs simultaneously visible above the fold.
- **Recently Visited Tools Tray:** Client-side tracking in `localStorage` (`utilify-recent-tools`, up to 4 tools) embedded across tool navigation.
- **Tool Workflow Chaining (`ToolWorkflowChaining.tsx`):** Contextual next-action recommendations automatically rendered inside `ToolLayout.tsx` with no props (derives tool slug and language via `usePathname()`).
- **Interactive Playground (`HeroPlayground.tsx`):** Live interactive micro-demo tabs on the homepage for instant user engagement.
- **Before/After Comparison Slider (`BeforeAfterSlider.tsx`):** Interactive split-view comparison slider for image processing tools.
- **File Uploader (`FileUploader.tsx`):** Drag-and-drop and `Ctrl+V` image paste uploader; clears selected `files` on successful `onUpload` (retaining files on error for retry). Parent tools reset uploader UI via an `uploaderKey` state when clicking "Convert Another".
- **Financial Visualizers (`CalculatorCharts.tsx`):** Interactive SVG visualizers (`DonutChart`, `GrowthChart`) localized for `en`, `es`, and `pt`, dynamically imported with `ssr: false`.
- **Embed Engine Modal (`EmbedModal.tsx`):** Shareable responsive iframe snippet generator with live preview and dimension toggles.
- **Language Switcher (`LanguageSwitcher.tsx`):** Dropdown and inline language switcher with smooth route transition across `en`, `es`, and `pt`.
- **Authentic Community Rating Widget (`RatingWidget.tsx`):** 5-star interactive rating widget backed by Firestore with client-side localStorage state tracking.
- **Cross-Promotion Banner (`CrossPromo.tsx`):** Developer Google Play Android app showcase with localized copy.
- **AdSense Slot Wrapper (`AdBanner.tsx`):** Safe, responsive AdSense container gated by the `NEXT_PUBLIC_ADS_ENABLED` flag.

---

## 8. Privacy-First Architecture & Data Integrity

- **Transient In-Memory Processing (Zero Retention):** Neither the frontend nor the backend databases store user-uploaded images or PDFs. Files sent to Python microservices are processed purely in RAM streams (`io.BytesIO()`) and released immediately upon streaming binary responses.
- **Zero Account Barriers:** No user tracking, cookies for logins, or mandatory sign-ups.
- **Privacy-First Currency Auto-Detection:** Uses `Intl.DateTimeFormat().resolvedOptions().timeZone` and `navigator.language` strictly on the client with zero IP geolocation lookups or third-party tracking calls.
- **Authentic Community Feedback Policy:** Tool ratings represent 100% genuine user votes. Zero artificial or seeded baseline reviews are permitted. Ratings are stored permanently in Google Cloud Firestore (`ratings` collection), surviving container restarts and redeployments.

---

## 9. Environment Variables Reference

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Base URL of the FastAPI backend microservices | `http://localhost:8000` or Cloud Run URL |
| `API_URL` | Optional server-side fallback for `NEXT_PUBLIC_API_URL` (used in `/api/ratings`) | `http://localhost:8000` |
| `NEXT_PUBLIC_ADS_ENABLED` | Feature flag to render Google AdSense ad banners | `"true"` or `"false"` |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Google Search Console verification meta token | `J4toVdS11NHqtlWUwoDiHulzd2YyK-mYS7HxQzuOurA` |
| `NEXT_PUBLIC_YANDEX_SITE_VERIFICATION` | Yandex Webmaster verification meta token | `31ab4f299bc6b423` |
| `NEXT_PUBLIC_BING_SITE_VERIFICATION` | Bing Webmaster Tools verification meta token | String token |
| `NEXT_PUBLIC_SEZNAM_SITE_VERIFICATION` | Seznam Webmaster verification meta token | `Afze0VQPWz8d0qQD9CcHM15psv794dx0` |

---

## 10. Code & Component Guidelines

1. **Creating a New Primary Tool:**
   - Create route directory in `src/app/<tool-slug>/`.
   - `page.tsx`: Server Component defining `metadata` and `<JsonLd data={getSoftwareAppSchema({ name, description, slug })} />`.
   - `<ToolSlug>Client.tsx`: Client Component wrapping tool UI with `<ToolLayout title="..." description="..." summaryDefinition="..." howToUse={...} faqs={...} relatedTools={...} detailedContent={...}>`.
   - **Props Interface:** Always define standard override props on `<ToolSlug>Client` so the tool is immediately reusable in localized routes (`/[lang]/[tool]`) and programmatic landing pages:
     ```tsx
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
     ```
   - Implement the **High-Density 2-Column Layout** inside the client (`ToolLayout` automatically renders `<ToolWorkflowChaining />` below the tool card — do not render it a second time inside children):
     ```tsx
     <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
       <div className="lg:col-span-5 space-y-6">
         {/* Configuration / Inputs Card */}
       </div>
       <div className="lg:col-span-7 space-y-6 lg:sticky lg:top-24 self-start">
         {/* Live Output / Preview / Visualizer Card */}
       </div>
     </div>
     ```
   - Register the tool across: `src/app/sitemap.ts`, `src/components/ToolsGrid.tsx`, `src/components/Footer.tsx`, `src/components/CommandPalette.tsx` (`toolsList`), `src/components/ToolWorkflowChaining.tsx`, `src/components/ToolLayout.tsx` (`isBackendTool` / `isEmbeddableTool`), `src/app/embed/[tool]/page.tsx` (`EMBEDDABLE_TOOLS` if embeddable), `src/lib/indexnow.ts`, `scripts/ping-search-engines.mjs`, `src/app/llms.txt/route.ts`, and `src/app/llms-full.txt/route.ts`.
   - If localizing, add translation dictionary in `src/lib/i18n/translations.ts` and add dynamic component in `src/app/[lang]/[tool]/page.tsx`.

2. **Creating Programmatic Long-Tail Landing Pages:**
   - For high-volume specialized search intents (e.g. `/pdf-to-jpg`, `/compress-png`, `/compress-jpeg`, `/compress-webp`, `/business-days-calculator`, `/make-signature-transparent`, `/white-background-product-photos`), do **NOT** create duplicate client components or redundant wrapper files.
   - Simply create `src/app/<slug>/page.tsx` (Server Component). It defines targeted `Metadata` and `SoftwareApplication` JSON-LD schema, and directly renders the existing parent client component with custom props:
     - Example (`/pdf-to-jpg`): `<PdfToImageClient defaultFormat="jpg" customTitle="PDF to JPG Converter" customDescription="..." customHowToUse={...} customFaqs={...} />`
     - Example (`/business-days-calculator`): `<DateCalculatorClient initialTab="diff" customTitle="Business Days Calculator" ... />`
     - Example (`/compress-png`): `<ImageCompressorClient initialFormat="png" customTitle="Compress PNG Online" ... />`

3. **Multilingual UI String Hygiene (Zero English Leakage):**
   - Never hardcode raw English text inside shared layout components or tool UI wrappers.
   - Always retrieve strings via `getUIStrings(currentLang)` from `@/lib/i18n/ui-strings`.
   - The typed `UIStrings` interface provides centralized dictionaries for `nav`, `toolLayout`, `fileUploader`, `ratingWidget`, `common` (`currency`, `presets`, `share`), `crossPromo`, `footer`, and dedicated calculator suites (`bmiCalculator`, `dateCalculator`, `ageCalculator`, `investmentCalculator`, `sipCalculator`, `fireCalculator`).
   - When building a new interactive tool with inputs, selects, calculation breakdowns, or export options, extend `UIStrings` across `en`, `es`, and `pt` dictionaries rather than placing string literals in components.
   - When resolving tool links and titles across languages, use `getCanonicalToolSlug(slug)` to ensure language prefixes (`/es/`, `/pt/`) are handled consistently.

4. **Multi-Currency Integration Pattern:**
   - When developing or updating financial calculators, always leverage `useCurrency()`, `formatCurrencyValue()`, and `<CurrencySelector />` from `@/components/CurrencySelector` and `@/lib/currency`.
   - Bind currency state via:
     ```tsx
     const { currency, setCurrency, info: currencyInfo, format: formatCurrency, formatCompact, formatInput } = useCurrency();
     ```
   - Provide `<CurrencySelector value={currency} onChange={setCurrency} size="sm" />` in the inputs header.
   - Format output figures using `formatCurrency(val)` / `formatCompact(val)` (or `formatCurrencyValue(val, currency)`), and format numeric input strings using `formatInput(numStr)` or `formatNumberWithCurrency(numStr, currency)` (takes the `currency` code string, not `currencyInfo`).

5. **Tailwind CSS v4 & Styling Pattern:**
   - This project uses Tailwind CSS v4 with CSS-first configuration in `src/app/globals.css` (`@import "tailwindcss";`).
   - Do NOT create or look for `tailwind.config.js`. Define custom utilities, `@theme` overrides, and `@custom-variant` rules directly in `src/app/globals.css`.
   - Components use `@base-ui/react` primitives configured via `components.json` (`style: "base-nova"`). No Radix UI packages are installed.

6. **Slider Components Typing Pattern:**
   - When using Base UI Slider (`src/components/ui/slider.tsx`), `onValueChange` passes `number | readonly number[]`. Always handle as `(val) => setField(Array.isArray(val) ? val[0] : val)`.

7. **Cloud Run Container Port Binding:**
   - Always run uvicorn with dynamic port binding in `Dockerfile`: `CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]` to prevent Cloud Run health check timeout crashes.

8. **HTTP Header Filename Encoding (RFC 5987 / RFC 6266):**
   - Whenever backend endpoints return user-downloadable files, sanitize ASCII filenames and provide `filename*=UTF-8''...` to avoid Starlette `latin-1` codec crashes.
   - Frontend `@/lib/api.ts` parses `filename*` headers to preserve genuine Unicode characters for client downloads.

9. **Verifying Code:**
   - Always run `npx tsc --noEmit` and `npm run build` locally before pushing to verify TypeScript and static generation pass with 0 errors.

10. **Blog Guide Quality, Metadata Mirroring & Integrity (`src/lib/blog-data.ts` & `src/lib/blog-meta.ts`):**
    - Ensure zero boilerplate leakage: never paste foreign UI widgets (e.g., image-compression HTML or file dropzones) into financial or developer articles.
    - Ensure all mathematical equations use double backslashes (`\\frac{...}{...}`) in template strings.
    - Whenever adding or updating posts in `src/lib/blog-data.ts`, **ALWAYS** mirror the lightweight metadata entry (`slug`, `title`, `excerpt`, `date`, `author`, `readTime`, `category`, using `getDynamicBlogDate()` for new batches) in `src/lib/blog-meta.ts` so `src/app/blog/[slug]/opengraph-image.tsx` stays in sync without bundling full article bodies.
    - Always run `npx tsc --noEmit` and `npm run build` locally before pushing.

11. **Next.js API Route Handlers & Microservice Proxies:**
    - When tools communicate with the backend, route client requests through internal Next.js App Router API endpoints (`/api/ratings`, `/api/markdown-to-pdf`) when server-side orchestration, fallback caching, or request transformation is needed.
    - For direct binary streaming operations (e.g. image background removal, PDF splitting/merging), frontend clients use `@/lib/api` `uploadToBackend()` pointing directly to `NEXT_PUBLIC_API_URL`.

12. **Unicode Text Processing Pattern:**
    - In text processing tools (e.g. Word Counter, Text Converter), never use ASCII-only regex patterns (`/[^a-z0-9]/g`) that strip or mangle international characters.
    - Always use Unicode property escapes with the `u` flag (`/[^\p{L}\p{N}]/gu`). When specifying character classes with hyphens, place the hyphen at the end (`/[^\p{L}\p{N}\s_-]/gu`) to prevent TS1516 syntax errors.

13. **Locale-Aware Date Formatting:**
    - In interactive calculators projecting future dates (e.g. FIRE Calculator, Date Calculator), never hardcode `"en-US"` in `toLocaleDateString`.
    - Always derive the locale from the active `lang` prop (`const dateLocale = lang === "es" ? "es-ES" : lang === "pt" ? "pt-BR" : "en-US";`).

14. **Financial Growth & Retirement Modeling:**
    - In wealth and retirement calculators (e.g. `FireCalculatorClient.tsx`), calculate real returns via the Fisher equation `r_real = (1 + r_nominal) / (1 + i_inflation) - 1` without artificial lower clamping (`Math.max(0.001, ...)`).
    - Safely bound multi-decade simulations using a maximum months horizon cap (e.g. `maxMonths = 1200` for 100 years).

15. **Presets and Boundary Resets:**
    - Always include sensible preset buttons and a 1-click Reset button to guarantee users can return to working baseline states.

---

## 11. Workspace Skills Reference (`.agents/skills/`)

Specialized skills are available in `.agents/skills/` to assist with development and design workflows:

| Skill | Purpose | Key Commands / Files |
| :--- | :--- | :--- |
| `theutilify-dev` | Step-by-step developer runbooks (14 operational procedures) | `.agents/skills/theutilify-dev/SKILL.md` (mirrored in `.claude/skills/theutilify-dev/SKILL.md`) |
| `ui-styling` | Base UI / shadcn/ui components with Tailwind CSS v4 | `.agents/skills/ui-styling/SKILL.md` |
| `ui-ux-pro-max` | UX reasoning, styles, palettes, and design system search | `python .agents/skills/ui-ux-pro-max/scripts/search.py "<query>"` |
| `brand` | Brand identity extraction and token synchronization | `node .agents/skills/brand/scripts/inject-brand-context.cjs` |
| `playwright-cli` | Browser automation, visual testing, and high-DPI screenshots | `playwright-cli open`, `playwright-cli screenshot` |
| `banner-design` | Responsive multi-format social/ad banner design | `.agents/skills/banner-design/SKILL.md` |
| `design-system` | Token architecture, component specs, and presentations | `python .agents/skills/design-system/scripts/search-slides.py` |
| `slides` | Strategic HTML slide presentation design with Chart.js | `.agents/skills/slides/SKILL.md` |
| `design` | Logo, icon, and corporate identity program (CIP) generation | `.agents/skills/design/scripts/` |

---

## 12. Essential Developer Commands

```bash
# Frontend Development & Verification
npm run dev               # Start Next.js App Router dev server with Turbopack (http://localhost:3000)
npx tsc --noEmit          # Verify TypeScript static types (must pass with 0 errors)
npm run lint              # Run ESLint across Next.js codebase
npm run build             # Build production bundle (pre-renders static routes + runs postbuild ping for all sitemap URLs, currently 230)
npm run ping              # Submit all platform URLs (currently 230) to IndexNow (Central, Bing, Yandex) and sitemap pings
npm run indexnow          # Alias for npm run ping (submits to IndexNow protocol)

# Backend Development & Microservices
.\run_backend.ps1         # Start FastAPI microservices backend on http://localhost:8000 (via python with venv)
cd backend && uvicorn main:app --reload --port 8000   # Direct Uvicorn startup (with venv active)
docker build -t utilify-backend ./backend             # Build container image
docker run -p 8000:8000 utilify-backend               # Run container locally
```

