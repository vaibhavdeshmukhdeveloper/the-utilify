import { Metadata } from "next";
import { notFound } from "next/navigation";
import dynamic from "next/dynamic";

const SipCalculatorClient = dynamic(() => import("@/app/sip-calculator/SipCalculatorClient"));
const InvestmentCalculatorClient = dynamic(() => import("@/app/investment-calculator/InvestmentCalculatorClient"));
const BmiCalculatorClient = dynamic(() => import("@/app/bmi-calculator/BmiCalculatorClient"));
const PasswordGeneratorClient = dynamic(() => import("@/app/password-generator/PasswordGeneratorClient"));
const QrGeneratorClient = dynamic(() => import("@/app/qr-generator/QrGeneratorClient"));
const WordCounterClient = dynamic(() => import("@/app/word-counter/WordCounterClient"));
const JsonFormatterClient = dynamic(() => import("@/app/json-formatter/JsonFormatterClient"));
const UnitConverterClient = dynamic(() => import("@/app/unit-converter/UnitConverterClient"));
const DiffCheckerClient = dynamic(() => import("@/app/diff-checker/DiffCheckerClient"));
const Base64Client = dynamic(() => import("@/app/base64/Base64Client"));
const TextConverterClient = dynamic(() => import("@/app/text-converter/TextConverterClient"));
const ColorPaletteClient = dynamic(() => import("@/app/color-palette/ColorPaletteClient"));
const LoremIpsumClient = dynamic(() => import("@/app/lorem-ipsum/LoremIpsumClient"));
const DateCalculatorClient = dynamic(() => import("@/app/date-calculator/DateCalculatorClient"));
const AgeCalculatorClient = dynamic(() => import("@/app/age-calculator/AgeCalculatorClient"));
const FireCalculatorClient = dynamic(() => import("@/app/fire-calculator/FireCalculatorClient"));
const PxToRemClient = dynamic(() => import("@/app/px-to-rem/PxToRemClient"));
const ImageCompressorClient = dynamic(() => import("@/app/image-compressor/ImageCompressorClient"));

const EMBEDDABLE_TOOLS: Record<string, { title: string; component: React.ComponentType<any>; props?: Record<string, any> }> = {
  "sip-calculator": { title: "SIP Calculator", component: SipCalculatorClient },
  "investment-calculator": { title: "Investment Calculator", component: InvestmentCalculatorClient },
  "fire-calculator": { title: "FIRE Calculator", component: FireCalculatorClient },
  "bmi-calculator": { title: "BMI Calculator", component: BmiCalculatorClient },
  "password-generator": { title: "Password Generator", component: PasswordGeneratorClient },
  "qr-generator": { title: "QR Code Generator", component: QrGeneratorClient },
  "word-counter": { title: "Word Counter", component: WordCounterClient },
  "json-formatter": { title: "JSON Formatter", component: JsonFormatterClient },
  "unit-converter": { title: "Unit Converter", component: UnitConverterClient },
  "px-to-rem": { title: "PX to REM Converter", component: PxToRemClient },
  "diff-checker": { title: "Diff Checker", component: DiffCheckerClient },
  "base64": { title: "Base64 Encoder/Decoder", component: Base64Client },
  "text-converter": { title: "Text Case Converter", component: TextConverterClient },
  "color-palette": { title: "Color Palette Generator", component: ColorPaletteClient },
  "lorem-ipsum": { title: "Lorem Ipsum Generator", component: LoremIpsumClient },
  "date-calculator": { title: "Date Calculator", component: DateCalculatorClient },
  "business-days-calculator": {
    title: "Business Days Calculator",
    component: DateCalculatorClient,
    props: {
      initialTab: "diff",
      customTitle: "Business Days Calculator",
      customDescription: "Calculate exact business days, working days, and project turnaround milestones between any two dates.",
    },
  },
  "age-calculator": { title: "Age Calculator", component: AgeCalculatorClient },
  "image-compressor": { title: "Image Compressor", component: ImageCompressorClient },
  "compress-png": {
    title: "Compress PNG",
    component: ImageCompressorClient,
    props: {
      initialFormat: "png",
      customTitle: "Compress PNG Online",
      customDescription: "Lossless and lossy PNG image compression preserving 32-bit RGBA alpha transparency.",
    },
  },
  "compress-jpeg": {
    title: "Compress JPEG",
    component: ImageCompressorClient,
    props: {
      initialFormat: "jpeg",
      customTitle: "Compress JPEG Online",
      customDescription: "Reduce JPG/JPEG file sizes locally in your browser without visible quality loss.",
    },
  },
  "compress-webp": {
    title: "Compress WebP",
    component: ImageCompressorClient,
    props: {
      initialFormat: "webp",
      customTitle: "Compress WebP Online",
      customDescription: "Optimize modern WebP images client-side for faster Core Web Vitals.",
    },
  },
};

export function generateStaticParams() {
  return Object.keys(EMBEDDABLE_TOOLS).map((tool) => ({
    tool,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tool: string }>;
}): Promise<Metadata> {
  const { tool } = await params;
  const toolInfo = EMBEDDABLE_TOOLS[tool];

  if (!toolInfo) {
    return {
      title: "Embed Tool | Utilify",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `Embed ${toolInfo.title} | Utilify`,
    description: `Embeddable interactive ${toolInfo.title} widget powered by The Utilify.`,
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default async function EmbedPage({
  params,
}: {
  params: Promise<{ tool: string }>;
}) {
  const { tool } = await params;
  const toolInfo = EMBEDDABLE_TOOLS[tool];

  if (!toolInfo) {
    notFound();
  }

  const Component = toolInfo.component;
  return <Component {...(toolInfo.props || {})} />;
}
