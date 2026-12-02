import { blogMetadata } from "./blog-meta";

export const INDEXNOW_KEY = "8e4f1a293c7d4b6e8a0f2c4e6a8d0b2f";
export const INDEXNOW_HOST = "www.theutilify.com";
export const INDEXNOW_KEY_LOCATION = `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export interface IndexNowResponse {
  success: boolean;
  status: number;
  message: string;
  submittedCount: number;
  urls: string[];
}

/**
 * Submits a list of URLs to the IndexNow API to instantly trigger indexing across Bing, Yandex, Seznam, Naver.
 */
export async function submitUrlsToIndexNow(urls: string[]): Promise<IndexNowResponse> {
  if (!urls || urls.length === 0) {
    return {
      success: false,
      status: 400,
      message: "No URLs provided for IndexNow submission",
      submittedCount: 0,
      urls: [],
    };
  }

  // Filter and canonicalize to URLs belonging strictly to www.theutilify.com
  const formattedUrls: string[] = [];
  for (const raw of urls) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    try {
      const candidate = raw.startsWith("http")
        ? new URL(raw)
        : new URL(raw.startsWith("/") ? raw : `/${raw}`, `https://${INDEXNOW_HOST}`);
      if (candidate.hostname === INDEXNOW_HOST && (candidate.protocol === "https:" || candidate.protocol === "http:")) {
        candidate.protocol = "https:";
        formattedUrls.push(candidate.toString());
      }
    } catch {
      // Ignore malformed URLs
    }
  }

  if (formattedUrls.length === 0) {
    return {
      success: false,
      status: 400,
      message: `No valid URLs for host ${INDEXNOW_HOST}`,
      submittedCount: 0,
      urls: [],
    };
  }

  const payload = {
    host: INDEXNOW_HOST,
    key: INDEXNOW_KEY,
    keyLocation: INDEXNOW_KEY_LOCATION,
    urlList: formattedUrls,
  };

  try {
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });

    // 200 = OK, 202 = Accepted
    const isSuccess = res.status === 200 || res.status === 202;
    const responseText = await res.text().catch(() => "");

    return {
      success: isSuccess,
      status: res.status,
      message: isSuccess
        ? `Successfully submitted ${formattedUrls.length} URLs to IndexNow network (Bing, Yandex, Seznam).`
        : `IndexNow returned status ${res.status}: ${responseText || "Submission issue"}`,
      submittedCount: formattedUrls.length,
      urls: formattedUrls,
    };
  } catch (error: unknown) {
    const err = error as Error;
    return {
      success: false,
      status: 500,
      message: `IndexNow connection failed: ${err?.message || "Network error"}`,
      submittedCount: 0,
      urls: formattedUrls,
    };
  }
}

/**
 * Collects all platform URLs (tools, categories, comparisons, blogs) and submits to IndexNow.
 */
export async function submitAllPlatformUrls(): Promise<IndexNowResponse> {
  const tools = [
    "/background-remover",
    "/image-compressor",
    "/color-palette",
    "/pdf-to-image",
    "/pdf-to-jpg",
    "/split-pdf",
    "/merge-pdf",
    "/markdown-to-pdf",
    "/sip-calculator",
    "/investment-calculator",
    "/bmi-calculator",
    "/json-formatter",
    "/password-generator",
    "/qr-generator",
    "/word-counter",
    "/text-converter",
    "/base64",
    "/diff-checker",
    "/lorem-ipsum",
    "/date-calculator",
    "/business-days-calculator",
    "/age-calculator",
    "/unit-converter",
    "/compress-png",
    "/compress-jpeg",
    "/compress-webp",
    "/make-signature-transparent",
    "/white-background-product-photos",
    "/fire-calculator",
    "/px-to-rem",
  ];

  const multilingualPages = [
    "/es",
    "/pt",
    "/es/merge-pdf",
    "/es/split-pdf",
    "/es/background-remover",
    "/es/image-compressor",
    "/es/sip-calculator",
    "/es/bmi-calculator",
    "/es/qr-generator",
    "/es/password-generator",
    "/es/json-formatter",
    "/es/date-calculator",
    "/es/word-counter",
    "/es/color-palette",
    "/es/pdf-to-image",
    "/es/investment-calculator",
    "/es/fire-calculator",
    "/es/age-calculator",
    "/es/unit-converter",
    "/es/px-to-rem",
    "/es/base64",
    "/pt/merge-pdf",
    "/pt/split-pdf",
    "/pt/background-remover",
    "/pt/image-compressor",
    "/pt/sip-calculator",
    "/pt/bmi-calculator",
    "/pt/qr-generator",
    "/pt/password-generator",
    "/pt/json-formatter",
    "/pt/date-calculator",
    "/pt/word-counter",
    "/pt/color-palette",
    "/pt/pdf-to-image",
    "/pt/investment-calculator",
    "/pt/fire-calculator",
    "/pt/age-calculator",
    "/pt/unit-converter",
    "/pt/px-to-rem",
    "/pt/base64",
  ];

  const categoryHubs = [
    "/category/pdf-tools",
    "/category/image-tools",
    "/category/developer-tools",
    "/category/financial-calculators",
  ];

  const comparisonPages = [
    "/vs/ilovepdf",
    "/vs/removebg",
    "/vs/tinypng",
    "/vs/smallpdf",
    "/vs/ezgif",
    "/vs/iloveimg",
  ];

  const marketingPages = [
    "/",
    "/about",
    "/blog",
    "/faq",
    "/contact",
    "/privacy",
    "/terms",
    "/llms.txt",
    "/llms-full.txt",
  ];

  const blogUrls = blogMetadata.map((p) => `/blog/${p.slug}`);

  const allUrls = [
    ...marketingPages,
    ...multilingualPages,
    ...categoryHubs,
    ...comparisonPages,
    ...tools,
    ...blogUrls,
  ];

  return submitUrlsToIndexNow(allUrls);
}
