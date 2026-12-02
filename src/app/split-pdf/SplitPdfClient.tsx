"use client";

import { useState, useRef, useEffect } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { FileUploader } from "@/components/FileUploader";
import { uploadToBackend } from "@/lib/api";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Scissors, Download, FileText, CheckCircle2, ArrowRight, Loader2, Info, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { usePathname } from "next/navigation";
import { getLanguageFromPathname } from "@/lib/i18n/translations";

export interface SplitPdfClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function SplitPdfClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: SplitPdfClientProps = {}) {
  const pathname = usePathname();
  const currentLang = (lang as any) || getLanguageFromPathname(pathname);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ url: string; filename: string } | null>(null);
  const [pages, setPages] = useState("1-2");
  const [splitMode, setSplitMode] = useState("range"); // "range" or "all"
  const [fileInfo, setFileInfo] = useState<{ name: string; size: string } | null>(null);
  const [uploaderKey, setUploaderKey] = useState(0);

  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  useEffect(() => {
    if (isLoading && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [isLoading]);

  useEffect(() => {
    return () => {
      if (result?.url && result.url.startsWith("blob:")) {
        URL.revokeObjectURL(result.url);
      }
    };
  }, [result]);

  const handleUpload = async (files: File[]) => {
    if (splitMode === "range") {
      const cleanedRanges = pages.trim();
      if (!cleanedRanges || !/^\d+(\s*-\s*\d+)?(\s*,\s*\d+(\s*-\s*\d+)?)*$/.test(cleanedRanges)) {
        toast.error("Please enter valid page numbers or ranges (e.g., 1,2,5-8)");
        return;
      }
    }

    const file = files[0];
    setFileInfo({
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2) + " MB"
    });
    
    setIsLoading(true);
    if (result?.url && result.url.startsWith("blob:")) {
      URL.revokeObjectURL(result.url);
    }
    setResult(null);
    
    try {
      const rangesValue = splitMode === "all" ? "all" : pages;
      const data = await uploadToBackend("/pdf/split", files, { 
        pages: rangesValue,
        page_ranges: rangesValue,
      });
      setResult(data);
      toast.success(splitMode === "all" ? "PDF split into individual pages!" : "PDF ranges extracted successfully!");
    } catch (error: any) {
      console.error("Split error:", error);
      toast.error(error.message || "Failed to split PDF. Ensure the backend is running.");
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    if (result?.url && result.url.startsWith("blob:")) {
      URL.revokeObjectURL(result.url);
    }
    setResult(null);
    setFileInfo(null);
    setUploaderKey((prev) => prev + 1);
  };

  const howToUse = [
    { step: "Choose Mode", description: "Select 'Extract Ranges' for specific pages, or 'Split All' for individual files." },
    { step: "Upload PDF", description: "Select the PDF file you want to process." },
    { step: "Download", description: "Get your split PDF or a ZIP archive containing all pages." },
  ];

  const faqs = [
    { 
      question: "What is the difference between 'Extract Ranges' and 'Split All Pages'?", 
      answer: "'Extract Ranges' allows you to select specific pages (e.g. 1-3, 5) and merges them into a single new PDF. 'Split All Pages' splits every single page of your PDF into an individual separate file and bundles them in a ZIP." 
    },
    { 
      question: "Can I enter non-consecutive page numbers?", 
      answer: "Yes, you can combine single pages and ranges using commas, for example: '1, 3, 5-8, 12'. The output document will contain exactly these pages in the order specified." 
    },
    { 
      question: "Is there a limit to the size of the PDF file I can split?", 
      answer: "No. Our backend processes file actions in highly optimized server threads. However, extremely large files (e.g. 200MB+) might take slightly longer to upload and process." 
    },
    {
      question: "Are my confidential files stored on your servers?",
      answer: "No. Security is our priority. Your documents are uploaded, processed in transient RAM, and immediately deleted. We never store files on physical hard drives or databases."
    },
    {
      question: "Will the formatting or links inside the PDF change?",
      answer: "No. The splitting process is completely lossless. It retains all vector graphics, fonts, text layers, hyperlinks, form fields, and metadata completely intact."
    },
    {
      question: "Is this tool completely free to use?",
      answer: "Yes. Utilify provides free, unlimited document splitting with no hidden costs, caps on page counts, or watermarks."
    }
  ];

  const relatedTools = [
    { name: "Merge PDF", href: "/merge-pdf" },
    { name: "PDF to Image", href: "/pdf-to-image" },
    { name: "Image Compressor", href: "/image-compressor" },
  ];

  const detailedContent = (
    <article className="space-y-6">
      <h3>Detailed Guide: Splitting PDFs and Extracting Specific Pages</h3>
      <p>
        PDF files are commonly used for heavy consolidated reports, books, contracts, and legal papers. Sharing a massive document when you only need to submit a few specific pages is a bad practice. It is safer, faster, and more professional to extract exactly the page ranges you need.
      </p>
      <h4>When to Use the Split PDF Tool</h4>
      <ul>
        <li><strong>Redacting Unwanted Pages:</strong> Remove personal details, price charts, or audit sheets from business contracts.</li>
        <li><strong>Reducing File Sizes:</strong> Extract a single chapter from a massive academic textbook to read on your tablet or share via email.</li>
        <li><strong>Isolating Invoices:</strong> Separate monthly billing statements from a yearly consolidated file for accounting submissions.</li>
      </ul>
      <h4>How to Write Page Ranges Correctly</h4>
      <p>
        Our parser supports standard indexing symbols. Separate page ranges with hyphens and individual pages with commas:
      </p>
      <ul>
        <li><code>1-5</code>: Extracts pages 1, 2, 3, 4, and 5.</li>
        <li><code>3, 7, 9</code>: Extracts only pages 3, 7, and 9.</li>
        <li><code>1-4, 8, 12-15</code>: Extracts pages 1 to 4, page 8, and pages 12 to 15, merging them into one output file.</li>
      </ul>
    </article>
  );

  const text = {
    modeLabel: currentLang === "es" ? "Seleccionar Modo de División" : currentLang === "pt" ? "Selecionar Modo de Divisão" : "Select Split Mode",
    rangeTrigger: currentLang === "es" ? "Extraer Rangos" : currentLang === "pt" ? "Extrair Intervalos" : "Extract Ranges",
    allTrigger: currentLang === "es" ? "Dividir Todas las Páginas" : currentLang === "pt" ? "Dividir Todas as Páginas" : "Split All Pages",
    pagesLabel: currentLang === "es" ? "Páginas o Rangos" : currentLang === "pt" ? "Páginas ou Intervalos" : "Page Ranges",
    rangeHelper: currentLang === "es" ? "Crea un único PDF con las páginas seleccionadas." : currentLang === "pt" ? "Cria um único PDF com as páginas selecionadas." : "Creates one PDF with selected pages.",
    allHelper: currentLang === "es" ? "Esto creará archivos PDF individuales para cada página y los empaquetará en un ZIP." : currentLang === "pt" ? "Isto criará arquivos PDF individuais para cada página reunidos em um ZIP." : "This will create individual PDF files for every page and bundle them into a ZIP.",
    uploaderLabel: currentLang === "es"
      ? (splitMode === "all" ? "Subir para Dividir Todas las Páginas" : "Subir para Extraer Rangos")
      : currentLang === "pt"
      ? (splitMode === "all" ? "Enviar para Dividir Todas as Páginas" : "Enviar para Extrair Intervalos")
      : `Upload to ${splitMode === "all" ? "Split Every Page" : "Extract Ranges"}`,
    loadingTitle: currentLang === "es"
      ? (splitMode === "all" ? "Dividiendo Todas las Páginas..." : "Extrayendo Rangos...")
      : currentLang === "pt"
      ? (splitMode === "all" ? "Dividindo Todas as Páginas..." : "Extraindo Intervalos...")
      : (splitMode === "all" ? "Splitting Every Page..." : "Extracting Ranges..."),
    loadingDesc: currentLang === "es"
      ? (splitMode === "all" ? "Generando archivos separados para cada página. Por favor espera." : `Extrayendo páginas ${pages} en un nuevo documento.`)
      : currentLang === "pt"
      ? (splitMode === "all" ? "Gerando arquivos separados para cada página. Aguarde um instante." : `Extraindo páginas ${pages} para um novo documento.`)
      : (splitMode === "all" ? "We're generating separate files for each page. Please wait." : `We're extracting pages ${pages} into a new document.`),
    successBadge: currentLang === "es" ? "Éxito" : currentLang === "pt" ? "Sucesso" : "Success",
    successTitle: currentLang === "es"
      ? (splitMode === "all" ? "¡Archivo ZIP Listo!" : "¡Tu PDF Dividido está Listo!")
      : currentLang === "pt"
      ? (splitMode === "all" ? "Arquivo ZIP Pronto!" : "Seu PDF Dividido está Pronto!")
      : (splitMode === "all" ? "ZIP Archive is Ready!" : "Your Split PDF is Ready!"),
    downloadBtn: currentLang === "es"
      ? (splitMode === "all" ? "Descargar Archivo ZIP" : "Descargar PDF Dividido")
      : currentLang === "pt"
      ? (splitMode === "all" ? "Baixar Arquivo ZIP" : "Baixar PDF Dividido")
      : `Download ${splitMode === "all" ? "ZIP Archive" : "Split PDF"}`,
    restartBtn: currentLang === "es" ? "Reiniciar" : currentLang === "pt" ? "Recomeçar" : "Start Over",
    modeAppliedLabel: currentLang === "es" ? "Modo Aplicado" : currentLang === "pt" ? "Modo Aplicado" : "Mode Applied",
    modeAppliedVal: currentLang === "es"
      ? (splitMode === "all" ? "Dividido en Páginas Individuales" : `Páginas Extraídas: ${pages}`)
      : currentLang === "pt"
      ? (splitMode === "all" ? "Dividido em Páginas Individuais" : `Páginas Extraídas: ${pages}`)
      : (splitMode === "all" ? "Split into Individual Pages" : `Extracted Pages: ${pages}`),
    emptyTitle: currentLang === "es" ? "¿Cómo deseas dividir?" : currentLang === "pt" ? "Como deseja dividir?" : "How should we split?",
    emptyDesc: currentLang === "es" ? "Elige entre extraer rangos específicos o dividir cada página en su propio archivo." : currentLang === "pt" ? "Escolha entre extrair intervalos específicos ou dividir cada página em seu próprio arquivo." : "Choose between extracting specific ranges or splitting every page into its own file.",
    emptyAction: currentLang === "es" ? "Selecciona un modo a la izquierda" : currentLang === "pt" ? "Selecione um modo à esquerda" : "Select a mode on the left",
  };

  return (
    <ToolLayout
      title={customTitle || "Split PDF"}
      description={customDescription || "Extract specific pages or split every page into individual PDF files instantly."}
      summaryDefinition="A PDF splitter extracts specific page numbers, custom comma-separated ranges (e.g. 1-3, 5, 8-10), or separates all pages into individual documents. It runs in transient RAM with zero server disk logging or data retention."
      customSummaryDefinition={customSummaryDefinition}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start text-left">
        {/* Left Column: Config & Upload */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-4">
          <Card className="p-4 sm:p-5 space-y-4 border-2 shadow-xs rounded-2xl">
            <div className="space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Scissors className="h-3.5 w-3.5 text-primary" /> {text.modeLabel}
              </Label>
              <Tabs defaultValue="range" onValueChange={setSplitMode} className="w-full">
                <TabsList className="grid w-full grid-cols-2 h-10 rounded-xl">
                  <TabsTrigger value="range" className="text-xs font-bold rounded-lg">{text.rangeTrigger}</TabsTrigger>
                  <TabsTrigger value="all" className="text-xs font-bold rounded-lg">{text.allTrigger}</TabsTrigger>
                </TabsList>
                
                <TabsContent value="range" className="pt-3 space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold">{text.pagesLabel}</Label>
                    <Input 
                      placeholder="e.g. 1, 3, 5-10" 
                      value={pages} 
                      onChange={(e) => setPages(e.target.value)}
                      className="h-11 text-base font-bold rounded-xl border-2 focus:border-primary transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground flex items-center gap-1 mt-1.5">
                      <Info className="h-3 w-3" /> {text.rangeHelper}
                    </p>
                  </div>
                </TabsContent>
                
                <TabsContent value="all" className="pt-3">
                   <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl flex items-start gap-2.5">
                      <Layers className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                      <p className="text-xs text-primary/80 font-medium leading-relaxed">
                        {text.allHelper}
                      </p>
                   </div>
                </TabsContent>
              </Tabs>
            </div>

            <div className="pt-3 border-t">
              <FileUploader
                key={uploaderKey}
                label={text.uploaderLabel}
                lang={currentLang}
                accept={{ "application/pdf": [".pdf"] }}
                onUpload={handleUpload}
                isLoading={isLoading}
                hideDownload={true}
              />
            </div>
          </Card>
          
          {fileInfo && (
            <Card className="p-3.5 rounded-xl border-2 flex items-center gap-3 bg-card shadow-xs animate-in fade-in slide-in-from-left-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold truncate text-xs">{fileInfo.name}</p>
                <p className="text-[11px] text-muted-foreground">{fileInfo.size}</p>
              </div>
              {result && <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />}
            </Card>
          )}
        </div>

        {/* Right Column: Results */}
        <div ref={resultsRef} className="lg:col-span-7 scroll-mt-24 space-y-4">
          {isLoading ? (
            <Card className="h-[340px] flex flex-col items-center justify-center p-6 text-center border-2 border-primary/20 bg-primary/5 rounded-2xl">
              <div className="relative mb-4">
                <Loader2 className="h-12 w-12 text-primary animate-spin" />
                <Scissors className="h-6 w-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
              </div>
              <h3 className="text-xl font-black tracking-tight mb-1.5">
                {text.loadingTitle}
              </h3>
              <p className="text-muted-foreground max-w-xs mx-auto text-xs">
                {text.loadingDesc}
              </p>
            </Card>
          ) : result ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4">
              <Card className="p-6 sm:p-7 bg-zinc-950 text-zinc-50 border-none shadow-xl rounded-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
                  <Download className="h-24 w-24" />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.3em] text-green-500 mb-2">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {text.successBadge}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight mb-6">
                    {text.successTitle}
                  </h2>
                  
                  <div className="flex flex-col sm:flex-row gap-3 pt-5 border-t border-zinc-800">
                    <a href={result.url} download={result.filename} className="flex-1">
                      <Button className="w-full h-12 text-sm sm:text-base font-bold rounded-xl shadow-md hover:shadow-lg transition-all">
                        <Download className="mr-2 h-4 w-4" /> {text.downloadBtn}
                      </Button>
                    </a>
                    <Button 
                      variant="outline" 
                      onClick={handleReset} 
                      className="h-12 px-5 text-sm font-bold rounded-xl border-zinc-800 text-zinc-400 hover:text-white bg-transparent hover:bg-zinc-900"
                    >
                      {text.restartBtn}
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="p-3.5 bg-card border-2 rounded-xl flex items-center gap-3 shadow-xs">
                <div className="w-9 h-9 rounded-lg bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
                  {splitMode === "all" ? <Layers className="h-4 w-4" /> : <Scissors className="h-4 w-4" />}
                </div>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-muted-foreground">{text.modeAppliedLabel}</p>
                  <p className="text-xs font-bold">{text.modeAppliedVal}</p>
                </div>
              </Card>
            </div>
          ) : (
            <Card className="h-[340px] flex flex-col items-center justify-center p-6 text-center border-dashed border-2 bg-card rounded-2xl">
              <div className="w-16 h-16 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 flex items-center justify-center mb-4">
                <Scissors className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <h3 className="text-xl font-black tracking-tight mb-1.5">{text.emptyTitle}</h3>
              <p className="text-muted-foreground max-w-xs mx-auto text-xs">
                {text.emptyDesc}
              </p>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 px-3.5 py-1.5 rounded-full">
                <ArrowRight className="h-3.5 w-3.5" /> {text.emptyAction}
              </div>
            </Card>
          )}
        </div>
      </div>
    </ToolLayout>
  );
}
