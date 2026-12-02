"use client";

import { useState, useEffect, useRef } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Download, Link as LinkIcon, FileText, Wifi, Mail, MessageSquare, Palette, Sliders, RefreshCw, QrCode, Share2 } from "lucide-react";
import { copyShareUrl } from "@/lib/share-utils";

export interface QrGeneratorClientProps {
  customTitle?: string;
  customDescription?: string;
  customSummaryDefinition?: string;
  customHowToUse?: { step: string; description: string }[];
  customFaqs?: { question: string; answer: string }[];
  lang?: string;
}

export default function QrGeneratorClient({
  customTitle,
  customDescription,
  customSummaryDefinition,
  customHowToUse,
  customFaqs,
  lang,
}: QrGeneratorClientProps = {}) {
  const [activeTab, setActiveTab] = useState("url");
  
  // Input states
  const [url, setUrl] = useState("https://www.theutilify.com");
  const [text, setText] = useState("Hello from Utilify!");
  const [wifiSsid, setWifiSsid] = useState("MyHomeNetwork");
  const [wifiPassword, setWifiPassword] = useState("SuperSecretPassword");
  const [wifiSecurity, setWifiSecurity] = useState("WPA");
  const [emailTo, setEmailTo] = useState("hello@example.com");
  const [emailSubject, setEmailSubject] = useState("Hello");
  const [emailBody, setEmailBody] = useState("Just scanning this QR code!");
  const [smsPhone, setSmsPhone] = useState("+1234567890");
  const [smsMessage, setSmsMessage] = useState("Hello there!");

  // Styling states
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [margin, setMargin] = useState(4);
  const [errorCorrection, setErrorCorrection] = useState<"L" | "M" | "Q" | "H">("M");

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Parse deep link query parameters on mount
  useEffect(() => {
    try {
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const type = params.get("type") || params.get("tab");
        const u = params.get("url");
        const t = params.get("text");
        const ssid = params.get("ssid");
        const pass = params.get("password");
        const email = params.get("email");
        const phone = params.get("phone");
        const fg = params.get("fg");
        const bg = params.get("bg");

        if (type && ["url", "text", "wifi", "email", "sms"].includes(type)) {
          setActiveTab(type);
        }
        if (u) setUrl(u);
        if (t) setText(t);
        if (ssid) setWifiSsid(ssid);
        if (pass) setWifiPassword(pass);
        if (email) setEmailTo(email);
        if (phone) setSmsPhone(phone);
        if (fg && /^#?[0-9a-fA-F]{6}$/.test(fg)) setFgColor(fg.startsWith("#") ? fg : `#${fg}`);
        if (bg && /^#?[0-9a-fA-F]{6}$/.test(bg)) setBgColor(bg.startsWith("#") ? bg : `#${bg}`);
      }
    } catch (e) {
      console.error("Error parsing QR params", e);
    }
  }, []);

  const escapeWifi = (s: string) => s.replace(/([\\;,":])/g, "\\$1");

  // Generate the formatted QR code data string
  const getQrData = () => {
    switch (activeTab) {
      case "url":
        return url.trim() || "https://www.theutilify.com";
      case "text":
        return text || " ";
      case "wifi":
        if (wifiSecurity === "nopass") {
          return `WIFI:S:${escapeWifi(wifiSsid)};T:nopass;;;`;
        }
        return `WIFI:S:${escapeWifi(wifiSsid)};T:${wifiSecurity};P:${escapeWifi(wifiPassword)};;`;
      case "email":
        return `mailto:${emailTo.trim()}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
      case "sms":
        return `smsto:${smsPhone.trim().replace(/[^\d+*#,;-]/g, "")}:${smsMessage}`;
      default:
        return "https://www.theutilify.com";
    }
  };

  useEffect(() => {
    let isCancelled = false;
    if (canvasRef.current) {
      import("qrcode").then((QRCodeModule) => {
        const QRCode = QRCodeModule.default || QRCodeModule;
        if (!isCancelled && canvasRef.current) {
          QRCode.toCanvas(
            canvasRef.current,
            getQrData(),
            {
              width: 320,
              margin: margin,
              color: {
                dark: fgColor,
                light: bgColor,
              },
              errorCorrectionLevel: errorCorrection,
            },
            (err) => {
              if (err) {
                console.error(err);
                toast.error("Failed to render QR Code");
              }
            }
          );
        }
      }).catch((e) => console.error("Error loading qrcode library:", e));
    }
    return () => {
      isCancelled = true;
    };
  }, [activeTab, url, text, wifiSsid, wifiPassword, wifiSecurity, emailTo, emailSubject, emailBody, smsPhone, smsMessage, fgColor, bgColor, margin, errorCorrection]);

  const downloadQr = () => {
    if (!canvasRef.current) return;
    try {
      const url = canvasRef.current.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `utilify-qrcode-${activeTab}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success("QR Code downloaded as PNG");
    } catch {
      toast.error("Failed to download QR Code");
    }
  };

  const downloadSvg = async () => {
    try {
      const QRCodeModule = await import("qrcode");
      const QRCode = QRCodeModule.default || QRCodeModule;
      const svgString = await QRCode.toString(getQrData(), {
        type: "svg",
        margin,
        color: { dark: fgColor, light: bgColor },
        errorCorrectionLevel: errorCorrection,
      });
      const blob = new Blob([svgString], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `utilify-qrcode-${activeTab}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Vector SVG downloaded successfully");
    } catch {
      toast.error("Failed to download SVG");
    }
  };

  const resetSettings = () => {
    setFgColor("#000000");
    setBgColor("#ffffff");
    setMargin(4);
    setErrorCorrection("M");
    toast.success("Design settings reset");
  };

  const howToUse = [
    { step: "Choose Content Type", description: "Select between URL, Text, Wi-Fi, Email, or SMS tabs based on what you want to share." },
    { step: "Fill Details & Style", description: "Enter your information and customize the colors or margin of your QR code." },
    { step: "Download QR", description: "Click the download button to save your custom QR code as a high-quality PNG image." },
  ];

  const faqs = [
    {
      question: "Are these QR codes safe to use?",
      answer: "Absolutely. All QR encoding and image rendering takes place right inside your browser. No contents or inputs are sent to our servers, keeping your contact details, Wi-Fi passwords, and links 100% confidential."
    },
    {
      question: "Which Error Correction level should I choose?",
      answer: "Error correction helps the QR code remain readable even if it is partially damaged or dirty. 'Low' (L) is fine for digital screens, 'Medium' (M) is good for standard use, and 'High' (H) is recommended for printing on physical items like shirts or brochures."
    },
    {
      question: "How do I connect to a Wi-Fi network using a QR code?",
      answer: "Most modern smartphones running iOS or Android can scan the Wi-Fi QR code with their default camera app. When scanned, it will prompt you with a card to automatically connect to the network without typing the password."
    }
  ];

  const relatedTools = [
    { name: "Base64 Encoder/Decoder", href: "/base64" },
    { name: "JSON Formatter", href: "/json-formatter" },
    { name: "Password Generator", href: "/password-generator" },
  ];

  const detailedContent = (
    <article className="space-y-6">
      <h3>Detailed Guide: How QR Codes Work</h3>
      <p>
        Quick Response (QR) codes are two-dimensional barcodes invented in 1994 by the Japanese automotive company Denso Wave. Unlike standard vertical barcodes that only read horizontally, QR codes encode data in both vertical and horizontal directions, storing significantly more information.
      </p>
      <h4>Data Structuring Formats:</h4>
      <ul>
        <li><strong>URLs:</strong> Standard raw string headers (e.g. <code>https://...</code>). Browsers handle them as direct redirects.</li>
        <li><strong>Wi-Fi Networks:</strong> Uses the industry standard <code>WIFI:S:&lt;SSID&gt;;T:&lt;WEP|WPA|nopass&gt;;P:&lt;PASSWORD&gt;;;</code> structure.</li>
        <li><strong>Mailto Actions:</strong> Uses the standard protocol <code>mailto:&lt;email&gt;?subject=&lt;subject&gt;&amp;body=&lt;body&gt;</code> to open the client's email application.</li>
      </ul>
      <h4>Contrast Best Practices:</h4>
      <p>
        Always ensure there is high contrast between the foreground (dark dots) and background colors. If contrast is too low, QR scanners will fail to separate the patterns. Black on a white background is the most readable combination.
      </p>
    </article>
  );

  return (
    <ToolLayout
      title={customTitle || "QR Code Generator"}
      description={customDescription || "Create beautiful, customizable QR codes instantly for Wi-Fi, links, email contacts, and more."}
      summaryDefinition={customSummaryDefinition}
      howToUse={customHowToUse || howToUse}
      faqs={customFaqs || faqs}
      relatedTools={relatedTools}
      detailedContent={detailedContent}
    >
      <div className="w-full max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left">
        {/* Left Column: Form Controls */}
        <div className="lg:col-span-7 space-y-4">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-5 h-11 rounded-xl p-1 bg-zinc-100 dark:bg-zinc-900 border">
              <TabsTrigger value="url" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1">
                <LinkIcon className="h-3.5 w-3.5" /> <span className="hidden sm:inline">URL</span>
              </TabsTrigger>
              <TabsTrigger value="text" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1">
                <FileText className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Text</span>
              </TabsTrigger>
              <TabsTrigger value="wifi" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1">
                <Wifi className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Wi-Fi</span>
              </TabsTrigger>
              <TabsTrigger value="email" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1">
                <Mail className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Email</span>
              </TabsTrigger>
              <TabsTrigger value="sms" className="text-xs font-bold rounded-lg data-[state=active]:bg-background flex items-center justify-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" /> <span className="hidden sm:inline">SMS</span>
              </TabsTrigger>
            </TabsList>

            {/* URL Input */}
            <TabsContent value="url" className="mt-3 space-y-3 m-0">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Website URL</label>
                <Input
                  type="url"
                  placeholder="https://example.com"
                  className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
            </TabsContent>

            {/* Plain Text Input */}
            <TabsContent value="text" className="mt-3 space-y-3 m-0">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Plain Text</label>
                <Textarea
                  placeholder="Type anything to encode..."
                  className="min-h-[100px] rounded-xl font-medium border-2 focus:border-primary p-3"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </div>
            </TabsContent>

            {/* Wi-Fi Input */}
            <TabsContent value="wifi" className="mt-3 space-y-3 m-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Network SSID</label>
                  <Input
                    type="text"
                    placeholder="My Wi-Fi Network"
                    className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Password</label>
                  <Input
                    type="text"
                    placeholder="Security Password"
                    className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Security Type</label>
                  <select
                    className="flex h-10 w-full rounded-xl border-2 border-input bg-card px-3 py-1 text-xs font-bold shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    value={wifiSecurity}
                    onChange={(e) => setWifiSecurity(e.target.value)}
                  >
                    <option value="WPA">WPA/WPA2</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Unsecured (No Password)</option>
                  </select>
                </div>
              </div>
            </TabsContent>

            {/* Email Input */}
            <TabsContent value="email" className="mt-3 space-y-3 m-0">
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">To (Email)</label>
                    <Input
                      type="email"
                      placeholder="receiver@example.com"
                      className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Subject</label>
                    <Input
                      type="text"
                      placeholder="Contact Request"
                      className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Message Body</label>
                  <Textarea
                    placeholder="Type message text here..."
                    className="min-h-[80px] rounded-xl font-medium border-2 focus:border-primary p-3"
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                  />
                </div>
              </div>
            </TabsContent>

            {/* SMS Input */}
            <TabsContent value="sms" className="mt-3 space-y-3 m-0">
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Phone Number</label>
                  <Input
                    type="tel"
                    placeholder="+1 555 123 4567"
                    className="h-11 rounded-xl font-bold border-2 focus:border-primary"
                    value={smsPhone}
                    onChange={(e) => setSmsPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Message</label>
                  <Textarea
                    placeholder="Type SMS text here..."
                    className="min-h-[80px] rounded-xl font-medium border-2 focus:border-primary p-3"
                    value={smsMessage}
                    onChange={(e) => setSmsMessage(e.target.value)}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Design Controls */}
          <Card className="p-4 sm:p-5 rounded-2xl bg-card border-2 shadow-xs space-y-3">
            <h3 className="text-xs font-bold flex items-center gap-1.5 border-b pb-2 text-muted-foreground uppercase tracking-wider">
              <Sliders className="h-4 w-4 text-primary" /> Customize Styling
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1"><Palette className="h-3 w-3" /> Foreground Color</label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    className="w-10 h-10 p-1 rounded-xl cursor-pointer border-2"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                  />
                  <Input
                    type="text"
                    className="h-10 rounded-xl font-mono uppercase text-xs font-bold"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1"><Palette className="h-3 w-3" /> Background Color</label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    className="w-10 h-10 p-1 rounded-xl cursor-pointer border-2"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                  />
                  <Input
                    type="text"
                    className="h-10 rounded-xl font-mono uppercase text-xs font-bold"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Quiet Zone (Margin)</label>
                <select
                  className="flex h-10 w-full rounded-xl border-2 border-input bg-card px-3 py-1 text-xs font-bold shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={margin}
                  onChange={(e) => setMargin(parseInt(e.target.value))}
                >
                  <option value={1}>Compact (1x)</option>
                  <option value={2}>Small (2x)</option>
                  <option value={4}>Standard (4x)</option>
                  <option value={6}>Large (6x)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Error Correction</label>
                <select
                  className="flex h-10 w-full rounded-xl border-2 border-input bg-card px-3 py-1 text-xs font-bold shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  value={errorCorrection}
                  onChange={(e) => setErrorCorrection(e.target.value as any)}
                >
                  <option value="L">Low (7% recovery)</option>
                  <option value="M">Medium (15% recovery)</option>
                  <option value="Q">Quartile (25% recovery)</option>
                  <option value="H">High (30% recovery)</option>
                </select>
              </div>
            </div>
            
            <div className="flex justify-end pt-1">
              <Button variant="ghost" size="sm" onClick={resetSettings} className="text-muted-foreground hover:text-primary font-bold text-xs h-7">
                <RefreshCw className="h-3 w-3 mr-1" /> Reset styling
              </Button>
            </div>
          </Card>
        </div>

        {/* Right Column: Preview (Sticky) */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 flex flex-col items-center scroll-mt-24">
          <Card className="w-full p-4 sm:p-5 flex flex-col items-center justify-center bg-card border-2 rounded-2xl shadow-xs">
            <h3 className="text-sm font-bold flex items-center gap-1.5 mb-3 self-start border-b pb-2 w-full">
              <QrCode className="h-4 w-4 text-primary" /> Live QR Code Preview
            </h3>
            
            {/* The QR Canvas wrapper */}
            <div className="p-3 bg-white rounded-2xl border shadow-inner max-w-full overflow-hidden">
              <canvas ref={canvasRef} className="mx-auto rounded-lg max-w-full" style={{ width: "230px", height: "230px" }} />
            </div>

            <div className="w-full mt-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={downloadQr} className="h-11 rounded-xl shadow-xs font-bold flex items-center justify-center gap-1.5 text-xs">
                  <Download className="h-4 w-4" /> PNG Image
                </Button>
                <Button onClick={downloadSvg} variant="secondary" className="h-11 rounded-xl shadow-xs font-bold flex items-center justify-center gap-1.5 text-xs">
                  <Download className="h-4 w-4" /> Vector SVG
                </Button>
              </div>
              <Button
                type="button"
                onClick={() => copyShareUrl({
                  type: activeTab,
                  url: activeTab === "url" ? url : undefined,
                  text: activeTab === "text" ? text : undefined,
                  ssid: activeTab === "wifi" ? wifiSsid : undefined,
                  email: activeTab === "email" ? emailTo : undefined,
                  phone: activeTab === "sms" ? smsPhone : undefined,
                  fg: fgColor !== "#000000" ? fgColor.replace("#", "") : undefined,
                  bg: bgColor !== "#ffffff" ? bgColor.replace("#", "") : undefined,
                }, "QR Code Preset")}
                variant="outline"
                className="w-full h-10 rounded-xl border-2 font-bold text-primary border-primary/30 hover:bg-primary/5 flex items-center justify-center gap-1.5 text-xs"
              >
                <Share2 className="h-3.5 w-3.5" /> Share QR Preset Link
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </ToolLayout>
  );
}
