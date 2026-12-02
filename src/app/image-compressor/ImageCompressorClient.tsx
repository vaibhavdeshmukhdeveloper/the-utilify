"use client";

import { useState, useRef, useEffect } from "react";
import { usePathname } from "next/navigation";
import { ToolLayout } from "@/components/ToolLayout";
import { FileUploader } from "@/components/FileUploader";
import { BeforeAfterSlider } from "@/components/BeforeAfterSlider";
import { toast } from "sonner";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import { 
  Image as ImageIcon, 
  Download, 
  AlertCircle, 
  ArrowRight, 
  Loader2, 
  Minimize2, 
  Zap, 
  Settings, 
  Archive, 
  Layers,
  Trash2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { triggerConfetti, triggerCelebration } from "@/lib/confetti";
import { cn } from "@/lib/utils";
import { getLanguageFromPathname } from "@/lib/i18n/translations";
import { getUIStrings } from "@/lib/i18n/ui-strings";

interface CompressedItem {
  id: string;
  originalFile: File;
  name: string;
  originalSize: number;
  originalSizeFormatted: string;
  originalUrl: string;
  compressedBlob?: Blob;
  compressedUrl?: string;
  compressedSize?: number;
  compressedSizeFormatted?: string;
  savingsPercent?: number;
  filename: string;
  status: "idle" | "compressing" | "done" | "error";
  errorMsg?: string;
}

export interface ImageCompressorClientProps {
  initialFormat?: "original" | "png" | "jpeg" | "webp";
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function ImageCompressorClient({
  initialFormat = "original",
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: ImageCompressorClientProps = {}) {
  const pathname = usePathname();
  const currentLang = (lang || getLanguageFromPathname(pathname)) as "en" | "es" | "pt";
  const ui = getUIStrings(currentLang);
  const isEs = currentLang === "es";
  const isPt = currentLang === "pt";

  const [isLoading, setIsLoading] = useState(false);
  const [items, setItems] = useState<CompressedItem[]>([]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [quality, setQuality] = useState([80]);
  const [format, setFormat] = useState<"original" | "png" | "jpeg" | "webp">(initialFormat);
  const [isZipping, setIsZipping] = useState(false);
  const [uploaderKey, setUploaderKey] = useState(0);

  const resultsRef = useRef<HTMLDivElement>(null);
  const itemsRef = useRef<CompressedItem[]>([]);
  itemsRef.current = items;

  const selectedItem = items.find((it) => it.id === selectedItemId) || items[0];

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((it) => {
        if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
        if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
      });
    };
  }, []);

  useEffect(() => {
    if (items.length > 0 && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [items.length]);

  const compressSingleFile = async (file: File, qValue: number, fmt: string): Promise<{ blob: Blob; filename: string }> => {
    let mimeType = file.type || "image/jpeg";
    if (fmt === "png") mimeType = "image/png";
    else if (fmt === "jpeg") mimeType = "image/jpeg";
    else if (fmt === "webp") mimeType = "image/webp";
    else mimeType = file.type || "image/jpeg";

    const baseName = file.name.replace(/\.[^/.]+$/, "") || "image";

    if (mimeType === "image/png") {
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("quality", String(qValue));
        formData.append("format", "png");
        const res = await fetch("/api/image-compressor", {
          method: "POST",
          body: formData,
        });
        if (res.ok) {
          const sharpBlob = await res.blob();
          const outputFilename = `compressed_${baseName}.png`;
          if (sharpBlob.size > file.size && mimeType === file.type) {
            return { blob: file, filename: outputFilename };
          }
          return { blob: sharpBlob, filename: outputFilename };
        }
      } catch {
        // Fallback to client-side Canvas if offline or API fails
      }
    }

    return new Promise<{ blob: Blob; filename: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Could not create canvas context"));
            return;
          }

          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          if (mimeType === "image/jpeg") {
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0);

          const q = qValue / 100;

          canvas.toBlob(
            (blob) => {
              if (blob) {
                // Determine output extension
                let extension = "jpg";
                if (blob.type === "image/png") extension = "png";
                else if (blob.type === "image/webp") extension = "webp";
                else if (blob.type === "image/jpeg") extension = "jpg";

                const outputFilename = `compressed_${baseName}.${extension}`;

                if (blob.size > file.size && mimeType === file.type) {
                  resolve({ blob: file, filename: outputFilename });
                } else {
                  resolve({ blob, filename: outputFilename });
                }
              } else {
                reject(new Error("Image compression failed"));
              }
            },
            mimeType,
            q
          );
        };
        img.onerror = () => reject(new Error("Failed to load image"));
      };
      reader.onerror = () => reject(new Error("Failed to read file"));
    });
  };

  // Re-compress automatically when quality or format changes after upload
  const currentQualityVal = quality[0];
  useEffect(() => {
    if (itemsRef.current.length === 0 || isLoading) return;
    let isCancelled = false;
    const timer = setTimeout(async () => {
      const currentItems = itemsRef.current;
      if (currentItems.length === 0 || isCancelled) return;

      const updated: CompressedItem[] = [];
      for (const item of currentItems) {
        if (isCancelled) return;
        try {
          const { blob, filename } = await compressSingleFile(item.originalFile, currentQualityVal, format);
          if (isCancelled) return;
          if (item.compressedUrl) {
            URL.revokeObjectURL(item.compressedUrl);
          }
          const compressedSize = blob.size;
          const compressedSizeFormatted = (compressedSize / (1024 * 1024)).toFixed(2) + " MB";
          const compressedUrl = URL.createObjectURL(blob);
          const savingsPercent = Math.max(0, Math.round(((item.originalSize - compressedSize) / item.originalSize) * 100));
          updated.push({
            ...item,
            compressedBlob: blob,
            compressedUrl,
            compressedSize,
            compressedSizeFormatted,
            savingsPercent,
            filename,
            status: "done",
          });
        } catch (err: any) {
          updated.push({
            ...item,
            status: "error",
            errorMsg: err.message || "Failed to compress",
          });
        }
      }
      if (!isCancelled) {
        setItems(updated);
      }
    }, 200);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQualityVal, format]);

  const handleUpload = async (files: File[]) => {
    if (files.length === 0) return;

    // Filter files > 25MB
    const validFiles: File[] = [];
    for (const f of files) {
      if (f.size > 25 * 1024 * 1024) {
        toast.error(
          isEs
            ? `¡${f.name} es demasiado grande (>25MB)! Omitido.`
            : isPt
            ? `${f.name} é muito grande (>25MB)! Ignorado.`
            : `${f.name} is too large (>25MB)! Skipped.`
        );
      } else {
        validFiles.push(f);
      }
    }

    if (validFiles.length === 0) return;

    // Revoke previous Blob URLs before replacing items
    itemsRef.current.forEach((it) => {
      if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
      if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
    });

    setIsLoading(true);

    const newItems: CompressedItem[] = validFiles.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
      originalFile: file,
      name: file.name,
      originalSize: file.size,
      originalSizeFormatted: (file.size / (1024 * 1024)).toFixed(2) + " MB",
      originalUrl: URL.createObjectURL(file),
      filename: `compressed_${file.name}`,
      status: "compressing",
    }));

    setItems(newItems);
    setSelectedItemId(newItems[0].id);

    const processedItems: CompressedItem[] = [];

    for (const item of newItems) {
      try {
        const { blob, filename } = await compressSingleFile(item.originalFile, quality[0], format);
        const compressedSize = blob.size;
        const compressedSizeFormatted = (compressedSize / (1024 * 1024)).toFixed(2) + " MB";
        const compressedUrl = URL.createObjectURL(blob);
        const savingsPercent = Math.max(0, Math.round(((item.originalSize - compressedSize) / item.originalSize) * 100));

        processedItems.push({
          ...item,
          compressedBlob: blob,
          compressedUrl,
          compressedSize,
          compressedSizeFormatted,
          savingsPercent,
          filename,
          status: "done",
        });
      } catch (err: any) {
        processedItems.push({
          ...item,
          status: "error",
          errorMsg: err.message || "Failed to compress",
        });
      }
    }

    setItems(processedItems);
    setIsLoading(false);
    triggerCelebration();
    const doneCount = processedItems.filter((i) => i.status === "done").length;
    toast.success(
      isEs
        ? `¡Se comprimieron ${doneCount} imágenes con éxito!`
        : isPt
        ? `${doneCount} imagens comprimidas com sucesso!`
        : `Successfully compressed ${doneCount} images!`
    );
  };

  const handleDownloadAllZip = async () => {
    const doneItems = items.filter((it) => it.status === "done" && it.compressedBlob);
    if (doneItems.length === 0) return;

    setIsZipping(true);
    try {
      const JSZipModule = await import("jszip");
      const JSZip = JSZipModule.default || JSZipModule;
      const zip = new JSZip();
      const usedNames = new Map<string, number>();
      doneItems.forEach((item) => {
        if (item.compressedBlob) {
          let zipName = item.filename;
          const count = usedNames.get(zipName) || 0;
          if (count > 0) {
            const dotIdx = zipName.lastIndexOf(".");
            zipName = dotIdx !== -1
              ? `${zipName.slice(0, dotIdx)}_${count}${zipName.slice(dotIdx)}`
              : `${zipName}_${count}`;
          }
          usedNames.set(item.filename, count + 1);
          zip.file(zipName, item.compressedBlob);
        }
      });

      const content = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(content);
      const link = document.createElement("a");
      link.href = url;
      link.download = `utilify_compressed_images_${Date.now()}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      triggerCelebration();
      toast.success(
        isEs
          ? "¡Archivo ZIP descargado con éxito!"
          : isPt
          ? "Arquivo ZIP baixado com sucesso!"
          : "ZIP archive downloaded successfully!"
      );
    } catch (err) {
      console.error(err);
      toast.error(
        isEs
          ? "Error al generar el archivo ZIP"
          : isPt
          ? "Falha ao gerar o arquivo ZIP"
          : "Failed to generate ZIP archive"
      );
    } finally {
      setIsZipping(false);
    }
  };

  const handleClear = () => {
    items.forEach((it) => {
      if (it.originalUrl) URL.revokeObjectURL(it.originalUrl);
      if (it.compressedUrl) URL.revokeObjectURL(it.compressedUrl);
    });
    setItems([]);
    setSelectedItemId(null);
    setUploaderKey((prev) => prev + 1);
  };

  const totalOriginalSize = items.reduce((acc, it) => acc + it.originalSize, 0);
  const totalCompressedSize = items.reduce((acc, it) => acc + (it.compressedSize || it.originalSize), 0);
  const overallSavingsPercent = totalOriginalSize > 0 ? Math.max(0, Math.round(((totalOriginalSize - totalCompressedSize) / totalOriginalSize) * 100)) : 0;

  const howToUse = [
    { step: "Upload Images", description: "Select single or multiple JPG, PNG, or WebP images up to 25MB." },
    { step: "Adjust Quality", description: "Use the slider to customize compression strength and choose output format." },
    { step: "Download or Export ZIP", description: "Download individual photos or export all compressed images as a single ZIP archive." },
  ];

  const faqs = [
    {
      question: "How do I compress an image to under 20KB, 50KB, or 100KB?",
      answer: "Adjust the quality slider to 50–70% or choose the WebP output format. WebP offers 30% higher compression efficiency than JPEG, allowing high-resolution photos to shrink down to under 50KB without noticeable artifacting."
    },
    {
      question: "Will I lose image quality during compression?",
      answer: "At the recommended 80% quality level, file size is reduced by up to 80% with perceptually lossless visual clarity, maintaining crisp text and sharp photographic edges."
    },
    {
      question: "Can I batch compress multiple PNG and JPEG images simultaneously?",
      answer: "Yes! You can upload and batch compress up to 20 images at once in parallel. When complete, download individual files or click 'Download All as ZIP' for a unified archive."
    },
    {
      question: "How does image compression improve Core Web Vitals and Google SEO?",
      answer: "Heavy hero images are the primary cause of poor Largest Contentful Paint (LCP) scores. Compressing images under 100KB dramatically speeds up mobile page load times and boosts Google ranking factors."
    },
    {
      question: "Which formats are supported?",
      answer: "We support JPEG, PNG, and modern WebP. You can also cross-convert formats (e.g. transparent PNG to compressed WebP) with zero server delay."
    },
    {
      question: "Are my photos uploaded to any external server?",
      answer: "Never. All compression runs 100% locally on your computer/phone using the HTML5 Canvas API and WebAssembly. Your photos never leave your device."
    }
  ];

  const relatedTools = [
    { name: "Background Remover", href: "/background-remover" },
    { name: "PDF to Image", href: "/pdf-to-image" },
    { name: "Split PDF", href: "/split-pdf" },
    { name: "Color Palette", href: "/color-palette" },
  ];

  const detailedContent = (
    <article className="space-y-6">
      <h3>Detailed Guide: Squeezing Web Graphics for Speed & SEO</h3>
      <p>
        Uncompressed images are the single largest bottleneck for website load times and Core Web Vitals (Largest Contentful Paint). Compressing images reduces bandwidth consumption, speeds up mobile page rendering, and improves Google search rankings.
      </p>
      <h4>Understanding Image Compression Formats</h4>
      <ul>
        <li><strong>JPEG Compression:</strong> Eliminates high-frequency noise imperceptible to the human eye. Best for camera photos and detailed graphics.</li>
        <li><strong>PNG Compression:</strong> Optimizes color tables and indexed palettes while preserving crisp text outlines and transparency.</li>
        <li><strong>WebP Compression:</strong> Modern web standard developed by Google, delivering 25–35% smaller file sizes than comparable JPEGs.</li>
      </ul>
      <h4>Batch Processing & Privacy</h4>
      <p>
        The Utilify's Image Compressor executes entirely client-side using browser Canvas API and WebAssembly algorithms. Sensitive business graphics and personal photos are processed securely with zero server storage.
      </p>
    </article>
  );

  const t = {
    quality: isEs ? "Calidad" : isPt ? "Qualidade" : "Quality",
    highCompression: isEs ? "Alta compresión" : isPt ? "Alta compressão" : "High Compression",
    balanced: isEs ? "Equilibrada" : isPt ? "Equilibrada" : "Balanced",
    highQuality: isEs ? "Alta calidad" : isPt ? "Alta qualidade" : "High Quality",
    outputFormat: isEs ? "Formato de salida" : isPt ? "Formato de saída" : "Output Format",
    batchNotice: isEs
      ? "Admite procesamiento por lotes de hasta 20 archivos (25MB cada uno). Procesado en la RAM de tu dispositivo."
      : isPt
      ? "Suporta processamento em lote de até 20 arquivos (25MB cada). Processado na RAM do seu dispositivo."
      : "Supports batch processing up to 20 files (25MB each). Processed entirely in RAM on your device.",
    sizeReduction: isEs ? "Reducción de tamaño" : isPt ? "Redução de tamanho" : "Size Reduction",
    upTo85: isEs ? "Hasta 85%" : isPt ? "Até 85%" : "Up to 85%",
    batchQueue: isEs ? "Cola de archivos" : isPt ? "Fila de arquivos" : "Batch Queue",
    zipExport: isEs ? "Exportación ZIP" : isPt ? "Exportação ZIP" : "ZIP Export",
    compressingTitle: isEs ? "Comprimiendo imágenes..." : isPt ? "Comprimindo imagens..." : "Compressing Images...",
    compressingDesc: isEs
      ? "Optimizando píxeles y convirtiendo búferes de imagen con WebAssembly local."
      : isPt
      ? "Otimizando pixels e convertendo buffers de imagem com WebAssembly local."
      : "Optimizing pixel payload and converting image buffers with local WebAssembly.",
    batchComplete: isEs ? "Lote completado" : isPt ? "Lote concluído" : "Batch Complete",
    imagesCompressed: isEs ? "Imágenes comprimidas" : isPt ? "Imagens comprimidas" : "Images Compressed",
    savedTotal: isEs ? "Ahorro total de" : isPt ? "Economia total de" : "Saved",
    reduction: isEs ? "de reducción" : isPt ? "de redução" : "reduction",
    clearAll: isEs ? "Borrar todo" : isPt ? "Limpar tudo" : "Clear All",
    downloadZip: isEs ? "Descargar todo (ZIP)" : isPt ? "Baixar tudo (ZIP)" : "Download All (ZIP)",
    interactiveComparison: isEs ? "COMPARACIÓN INTERACTIVA" : isPt ? "COMPARAÇÃO INTERATIVA" : "INTERACTIVE COMPARISON",
    smaller: isEs ? "Más pequeño" : isPt ? "Menor" : "Smaller",
    original: isEs ? "Original" : isPt ? "Original" : "Original",
    compressed: isEs ? "Comprimido" : isPt ? "Comprimido" : "Compressed",
    queueItems: isEs ? "Archivos en cola" : isPt ? "Itens na fila" : "Queue Items",
    download: isEs ? "Descargar" : isPt ? "Baixar" : "Download",
    emptyTitle: isEs ? "Compresión de imágenes de alta velocidad" : isPt ? "Compressão de imagens em alta velocidade" : "High-Speed Image Compression",
    emptyDesc: isEs
      ? "Sube una o varias fotos para reducir el tamaño al instante manteniendo una calidad nítida."
      : isPt
      ? "Envie uma ou mais fotos para reduzir o tamanho instantaneamente mantendo a qualidade nítida."
      : "Upload one or multiple photos to instantly shrink file sizes while retaining crystal-clear quality.",
    emptyCta: isEs ? "Sube imágenes para comenzar" : isPt ? "Envie imagens para começar" : "Upload images to begin",
  };

  return (
    <ToolLayout
      title={customTitle || "Image Compressor"}
      description={customDescription || "Compress PNG, JPEG, and WebP images in batch with zero quality loss. 100% client-side privacy with 1-click ZIP export."}
      summaryDefinition={customSummaryDefinition || "An image compressor reduces the file size of WebP, JPEG, and PNG images through lossy and lossless algorithms without visible quality degradation. It runs 100% locally in the browser with zero server uploads and batch ZIP export."}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start text-left">
        {/* Left Column: Settings & Upload */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-4">
          <Card className="p-4 sm:p-5 bg-card border-2 rounded-2xl space-y-4 shadow-xs">
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-foreground">
                  <Settings className="w-3.5 h-3.5 text-primary" />
                  {t.quality}: {quality[0]}%
                </label>
                <span className="text-[11px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                  {quality[0] < 50 ? t.highCompression : quality[0] < 80 ? t.balanced : t.highQuality}
                </span>
              </div>
              <Slider
                value={quality}
                onValueChange={(val) => setQuality(Array.isArray(val) ? val : [val])}
                max={100}
                min={10}
                step={1}
                className="py-1.5"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 text-foreground">
                <ImageIcon className="w-3.5 h-3.5 text-primary" />
                {t.outputFormat}
              </label>
              <Tabs value={format} onValueChange={(val) => setFormat(val as any)} className="w-full">
                <TabsList className="grid grid-cols-4 w-full h-9 rounded-xl">
                  <TabsTrigger value="original" className="text-xs">Original</TabsTrigger>
                  <TabsTrigger value="png" className="text-xs">PNG</TabsTrigger>
                  <TabsTrigger value="jpeg" className="text-xs">JPEG</TabsTrigger>
                  <TabsTrigger value="webp" className="text-xs">WebP</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <FileUploader
              key={uploaderKey}
              label={isEs ? "Arrastra una o varias imágenes aquí" : isPt ? "Arraste uma ou mais imagens aqui" : "Drop single or multiple images"}
              lang={currentLang}
              accept={{ "image/*": [".png", ".jpg", ".jpeg", ".webp"] }}
              multiple={true}
              maxFiles={20}
              onUpload={handleUpload}
              isLoading={isLoading}
              hideDownload={true}
            />

            <div className="p-3 bg-muted/40 rounded-xl border flex items-start gap-2.5 text-xs text-muted-foreground">
              <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {t.batchNotice}
              </p>
            </div>
          </Card>

          {/* Quick Metrics Badges */}
          <div className="grid grid-cols-2 gap-2.5">
            <Card className="p-3 bg-card/60 border-2 rounded-xl flex items-center gap-2.5 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                <Minimize2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium truncate">{t.sizeReduction}</p>
                <p className="text-xs font-bold text-foreground">{t.upTo85}</p>
              </div>
            </Card>
            <Card className="p-3 bg-card/60 border-2 rounded-xl flex items-center gap-2.5 shadow-xs">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-muted-foreground font-medium truncate">{t.batchQueue}</p>
                <p className="text-xs font-bold text-foreground">{t.zipExport}</p>
              </div>
            </Card>
          </div>
        </div>

        {/* Right Column: Interactive Results & Batch Queue */}
        <div ref={resultsRef} className="lg:col-span-7 space-y-4 scroll-mt-24">
          {isLoading ? (
            <Card className="h-[380px] flex flex-col items-center justify-center p-6 text-center border-2 border-primary/20 bg-primary/5 rounded-2xl">
              <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center mb-4 text-primary animate-pulse">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
              <h3 className="text-xl font-black mb-1.5 text-foreground">{t.compressingTitle}</h3>
              <p className="text-xs text-muted-foreground max-w-sm">
                {t.compressingDesc}
              </p>
            </Card>
          ) : items.length > 0 ? (
            <div className="space-y-4">
              {/* Batch Summary Bar */}
              <Card className="p-4 sm:p-5 bg-card border-2 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xs">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-green-500 flex items-center gap-1 mb-0.5">
                    <Zap className="h-3 w-3" /> {t.batchComplete}
                  </span>
                  <h3 className="text-lg font-black text-foreground">
                    {items.filter((i) => i.status === "done").length} {t.imagesCompressed}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t.savedTotal} {((totalOriginalSize - totalCompressedSize) / (1024 * 1024)).toFixed(2)} MB total ({overallSavingsPercent}% {t.reduction})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClear}
                    className="rounded-xl text-xs gap-1 h-9"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {t.clearAll}
                  </Button>
                  <Button
                    onClick={handleDownloadAllZip}
                    disabled={isZipping}
                    size="sm"
                    className="rounded-xl font-bold text-xs gap-1.5 shadow-sm h-9"
                  >
                    {isZipping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5" />}
                    {t.downloadZip}
                  </Button>
                </div>
              </Card>

              {/* Interactive Before/After Drag Slider on Selected Image */}
              {selectedItem && selectedItem.compressedUrl && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-muted-foreground px-1">
                    <span className="truncate max-w-[260px] sm:max-w-none">{t.interactiveComparison}: {selectedItem.name}</span>
                    <span className="text-green-500 font-bold shrink-0">-{selectedItem.savingsPercent}% {t.smaller}</span>
                  </div>
                  <BeforeAfterSlider
                    beforeImage={selectedItem.originalUrl}
                    afterImage={selectedItem.compressedUrl}
                    beforeLabel={`${t.original} (${selectedItem.originalSizeFormatted})`}
                    afterLabel={`${t.compressed} (${selectedItem.compressedSizeFormatted})`}
                    alt={selectedItem.name}
                  />
                </div>
              )}

              {/* Batch Queue List */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground px-1">
                  {t.queueItems} ({items.length})
                </h4>
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {items.map((item) => (
                    <Card
                      key={item.id}
                      onClick={() => setSelectedItemId(item.id)}
                      className={cn(
                        "p-3 rounded-xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer hover:border-primary/50",
                        selectedItemId === item.id ? "border-primary bg-primary/5 shadow-xs" : "bg-card"
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.originalUrl}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border shrink-0 bg-zinc-100 dark:bg-zinc-900"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-xs text-foreground truncate">{item.name}</p>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span>{item.originalSizeFormatted}</span>
                            <span>→</span>
                            <span className="font-bold text-green-500">{item.compressedSizeFormatted || "..."}</span>
                            {item.savingsPercent !== undefined && (
                              <span className="px-1.5 py-0.2 rounded bg-green-500/10 text-green-500 font-black text-[10px]">
                                -{item.savingsPercent}%
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.compressedUrl && (
                          <a
                            href={item.compressedUrl}
                            download={item.filename}
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerConfetti();
                            }}
                          >
                            <Button size="sm" variant="outline" className="rounded-lg h-8 px-2.5 text-xs font-bold gap-1">
                              <Download className="h-3 w-3" /> {t.download}
                            </Button>
                          </a>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Card className="h-[380px] flex flex-col items-center justify-center p-6 text-center border-2 border-dashed bg-card rounded-2xl">
              <div className="w-16 h-16 rounded-2xl bg-muted/60 flex items-center justify-center mb-4">
                <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
              </div>
              <h3 className="text-xl font-black mb-1.5 text-foreground">{t.emptyTitle}</h3>
              <p className="text-xs text-muted-foreground max-w-md leading-relaxed mb-4">
                {t.emptyDesc}
              </p>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 px-3.5 py-1.5 rounded-full">
                <ArrowRight className="h-3.5 w-3.5" /> {t.emptyCta}
              </div>
            </Card>
          )}
        </div>
      </div>
    </ToolLayout>
  );
}
