import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Download, ArrowLeft, Copy } from "lucide-react";
import { SaveToBrandProject } from "@/components/SaveToBrandProject";
import { useToast } from "@/hooks/use-toast";
import type { BrandData } from "./types";

function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

interface BrandIdResultsProps {
  brandData: BrandData;
  logoUrl: string | null;
  mockups: string[];
  onReset: () => void;
}

/** Detect if an image is predominantly dark by sampling its pixels */
function analyzeImageBrightness(img: HTMLImageElement): "light" | "dark" {
  try {
    const canvas = document.createElement("canvas");
    const size = 64;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "dark";
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let totalBrightness = 0;
    let opaquePixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 30) continue; // skip transparent
      totalBrightness += (data[i] * 299 + data[i + 1] * 587 + data[i + 2] * 114) / 1000;
      opaquePixels++;
    }
    if (opaquePixels === 0) return "dark";
    return (totalBrightness / opaquePixels) > 140 ? "light" : "dark";
  } catch {
    return "dark";
  }
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ALPHABET_LOWER = "abcdefghijklmnopqrstuvwxyz0123456789~!@#$%^&*()";

const TYPE_SCALE = [
  { size: 64, label: "64 Px", name: "Heading 1" },
  { size: 48, label: "48 Px", name: "Heading 2" },
  { size: 32, label: "32 Px", name: "Subheader 1" },
  { size: 24, label: "24 Px", name: "Subheader 2" },
  { size: 18, label: "18 Px", name: "Paragraph 1" },
  { size: 16, label: "16 Px", name: "Paragraph 2" },
];

const FONT_WEIGHTS = [
  { weight: 300, label: "Light" },
  { weight: 400, label: "Regular" },
  { weight: 500, label: "Medium" },
  { weight: 600, label: "Semibold" },
  { weight: 700, label: "Bold" },
];

export function BrandIdResults({ brandData, logoUrl, mockups, onReset }: BrandIdResultsProps) {
  const { toast } = useToast();
  const [fontLoaded, setFontLoaded] = useState(false);
  const [logoBrightness, setLogoBrightness] = useState<"light" | "dark">("dark");
  const fontFamily = brandData.typography?.font_family || "Inter";
  const fontUrl = brandData.typography?.font_url;

  useEffect(() => {
    if (fontUrl) {
      const link = document.createElement("link");
      link.href = fontUrl;
      link.rel = "stylesheet";
      link.onload = () => setFontLoaded(true);
      document.head.appendChild(link);
      return () => { document.head.removeChild(link); };
    }
  }, [fontUrl]);

  useEffect(() => {
    if (!logoUrl) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => setLogoBrightness(analyzeImageBrightness(img));
    img.src = logoUrl;
  }, [logoUrl]);

  const ff = fontLoaded ? `'${fontFamily}', sans-serif` : "sans-serif";
  const logoBgColor = "#ffffff";

  const copyHex = (hex: string) => {
    navigator.clipboard.writeText(hex);
    toast({ title: "Copiato!", description: hex });
  };

  const downloadImage = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  };

  const downloadPDF = () => {
    const primaryColors = Object.entries(brandData.brand_colors);
    const secondaryColors = brandData.secondary_colors || [];

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${fontUrl ? `<link href="${fontUrl}" rel="stylesheet">` : ""}
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: '${fontFamily}', 'Helvetica Neue', Arial, sans-serif; color: #191919; background: #fff; }
  .page { padding: 60px 72px; max-width: 1200px; margin: 0 auto; page-break-after: always; min-height: 100vh; position: relative; }
  .page-footer { position: absolute; bottom: 40px; left: 72px; right: 72px; display: flex; justify-content: space-between; font-size: 11px; color: #999; }
  .cover { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; }
  .cover h1 { font-size: 64px; font-weight: 700; letter-spacing: -1px; }
  .cover .subtitle { font-size: 18px; color: #666; margin-top: 12px; }
  .section-cover { display: flex; flex-direction: column; justify-content: flex-end; }
  .section-cover h1 { font-size: 72px; font-weight: 700; letter-spacing: -1px; }
  h1.section-title { font-size: 48px; font-weight: 700; letter-spacing: -0.5px; margin-bottom: 40px; }
  h2 { font-size: 20px; font-weight: 700; margin-bottom: 16px; }
  .divider { border-top: 1px solid #e5e5e5; margin: 24px 0; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 60px; }
  .value-item strong { font-weight: 700; }
  .tagline { font-size: 24px; font-weight: 700; }
  .color-stack { display: flex; flex-direction: column; gap: 16px; }
  .color-block { border-radius: 16px; padding: 24px 28px; min-height: 140px; display: flex; flex-direction: column; justify-content: flex-end; }
  .color-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .color-card { border-radius: 12px; overflow: hidden; }
  .color-card .swatch { height: 120px; padding: 16px; display: flex; flex-direction: column; justify-content: space-between; }
  .color-card .swatch .name { font-size: 20px; font-weight: 700; }
  .color-card .swatch .hex-label { font-size: 12px; opacity: 0.7; }
  .color-card .swatch .hex { font-size: 13px; font-weight: 600; }
  .font-specimen { border-top: 1px solid #e5e5e5; padding: 24px 0; display: grid; grid-template-columns: 160px 1fr; gap: 40px; align-items: center; }
  .font-specimen .weight-label { font-size: 20px; font-weight: 500; }
  .font-specimen .chars { font-size: 15px; line-height: 1.8; color: #333; }
  .type-scale-row { border-top: 1px solid #e5e5e5; padding: 20px 0; display: grid; grid-template-columns: 80px 1fr; gap: 40px; align-items: center; }
  .type-scale-row .px { font-size: 13px; color: #999; }
  .logo-showcase { background: #f5f5f5; border-radius: 20px; padding: 60px; display: flex; align-items: center; justify-content: center; min-height: 360px; }
  .logo-showcase img { max-width: 360px; max-height: 200px; object-fit: contain; }
  .mockup-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
  .mockup-grid img { width: 100%; border-radius: 12px; }
  p.desc { font-size: 14px; line-height: 1.7; color: #666; max-width: 320px; }
  p.body-text { font-size: 15px; line-height: 1.8; color: #444; }
  ul.values { list-style: none; }
  ul.values li { margin-bottom: 8px; font-size: 14px; line-height: 1.6; color: #444; }
</style></head><body>
  <!-- Cover -->
  <div class="page cover">
    ${logoUrl ? `<img src="${logoUrl}" style="max-width:180px;max-height:180px;margin-bottom:40px" />` : ""}
    <h1>${brandData.brand_name}</h1>
    <p class="subtitle">Brand Guideline</p>
    <div class="page-footer"><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>
  <!-- Overview -->
  <div class="page">
    <h1 class="section-title">Overview</h1>
    <div class="two-col">
      <div>
        <h2>Brand Vision</h2>
        <div class="divider"></div>
        <p style="color:#999;font-size:13px;margin-bottom:6px">Mission</p>
        <p class="body-text">${brandData.mission || brandData.brand_statements?.what_we_do || ""}</p>
        <div class="divider"></div>
        <p style="color:#999;font-size:13px;margin-bottom:6px">Vision</p>
        <p class="body-text">${brandData.vision || ""}</p>
        <div class="divider"></div>
        <p style="color:#999;font-size:13px;margin-bottom:6px">Values</p>
        <ul class="values">
          ${(brandData.values || []).map(v => `<li><strong>${v.name}</strong> – ${v.description}</li>`).join("")}
        </ul>
      </div>
      <div>
        <h2>Brand Voice</h2>
        <div class="divider"></div>
        <p class="body-text">${brandData.brand_voice || brandData.tone_of_voice || ""}</p>
        <div style="margin-top:40px">
          <h2>Tagline</h2>
          <div class="divider"></div>
          <p class="tagline">"${brandData.tagline || ""}"</p>
        </div>
      </div>
    </div>
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>
  <!-- Logo -->
  ${logoUrl ? `<div class="page">
    <div class="responsive-grid" style="align-items:start">
      <div>
        <h1 class="section-title">Logo</h1>
        <h2>Primary</h2>
        <p class="desc">The primary logo is the main representation of the brand and should be used in most situations.</p>
      </div>
      <div class="logo-showcase"><img src="${logoUrl}" alt="Logo" /></div>
    </div>
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>` : ""}
  <!-- Colors -->
  <div class="page">
    <div class="responsive-grid" style="align-items:start">
      <div>
        <h1 class="section-title">Colors</h1>
        <h2>Primary Colors</h2>
        <p class="desc">These are the primary colors of the brand and serve as the foundation for all visual communications.</p>
      </div>
      <div class="color-stack">
        ${primaryColors.map(([, c]) => `<div class="color-block" style="background:${c.hex};color:${isLightColor(c.hex) ? '#191919' : '#fff'}">
          <div style="font-size:12px;opacity:0.7">Hex</div>
          <div style="font-size:16px;font-weight:600">${c.hex}</div>
        </div>`).join('')}
      </div>
    </div>
    ${secondaryColors.length > 0 ? `
      <div class="responsive-grid" style="margin-top:48px;align-items:start">
        <div>
          <h2>Secondary Colors</h2>
          <p class="desc">These colors complement the primary palette and add variety across design elements.</p>
        </div>
        <div class="color-grid">
          ${secondaryColors.map(c => `<div class="color-card">
            <div class="swatch" style="background:${c.hex};color:${isLightColor(c.hex) ? '#191919' : '#fff'}">
              <div class="name">${c.name}</div>
              <div><div class="hex-label">HEX</div><div class="hex">${c.hex}</div></div>
            </div>
          </div>`).join('')}
        </div>
      </div>
    ` : ''}
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>
  <!-- Typography -->
  <div class="page">
    <div class="responsive-grid" style="align-items:start">
      <div>
        <h1 class="section-title">Typography</h1>
        <p class="desc">This font represents the brand's primary typography and should be used across all communications.</p>
      </div>
      <div>
        <p style="font-size:28px;font-weight:300;color:#999;margin-bottom:32px;font-family:'${fontFamily}',sans-serif">${fontFamily}</p>
        ${FONT_WEIGHTS.map(w => `<div class="font-specimen">
          <div class="weight-label" style="font-weight:${w.weight};font-family:'${fontFamily}',sans-serif">${w.label}</div>
          <div class="chars" style="font-weight:${w.weight};font-family:'${fontFamily}',sans-serif">
            ${ALPHABET}<br/>${ALPHABET_LOWER}
          </div>
        </div>`).join('')}
      </div>
    </div>
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>
  <!-- Type Scaling -->
  <div class="page">
    <div class="responsive-grid" style="align-items:start">
      <div>
        <h1 class="section-title">Typography</h1>
        <p class="desc">Typography scaling ensures a consistent and harmonious visual hierarchy across all brand materials.</p>
      </div>
      <div>
        <p style="font-size:28px;font-weight:300;color:#999;margin-bottom:32px;font-family:'${fontFamily}',sans-serif">Type Scaling</p>
        ${TYPE_SCALE.map(s => `<div class="type-scale-row">
          <div class="px">${s.label}</div>
          <div style="font-size:${Math.min(s.size, 36)}px;font-weight:${s.size >= 32 ? 700 : s.size >= 24 ? 600 : 400};font-family:'${fontFamily}',sans-serif">${s.name}</div>
        </div>`).join('')}
      </div>
    </div>
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>
  ${mockups.length > 0 ? `
  <div class="page">
    <h1 class="section-title">Applications</h1>
    <div class="mockup-grid">${mockups.map(url => `<img src="${url}" />`).join('')}</div>
    <div class="page-footer"><span>${brandData.brand_name}</span><span>©${new Date().getFullYear()} / All rights reserved</span></div>
  </div>` : ''}
</body></html>`;

    const w = window.open('', '_blank');
    if (w) {
      w.document.write(html);
      w.document.close();
      setTimeout(() => w.print(), 800);
    }
  };

  const anim = { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 } };
  const primaryColors = Object.entries(brandData.brand_colors);
  const secondaryColors = brandData.secondary_colors || [];

  return (
    <div className="space-y-4 max-w-5xl mx-auto overflow-x-hidden">
      {/* ─── TOP BAR ─── */}
      <div className="flex items-center justify-between flex-wrap gap-3 mb-8">
        <div>
          <h1 className="text-2xl font-heading font-bold">{brandData.brand_name}</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Brand Guideline</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={onReset}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Ricomincia
          </Button>
          <SaveToBrandProject
            title={`Brand ID — ${brandData.brand_name}`}
            data={{ ...brandData, mockups, logoUrl }}
          />
          <Button size="sm" onClick={downloadPDF}>
            <Download className="w-4 h-4 mr-1" /> PDF
          </Button>
        </div>
      </div>

      {/* ─── SECTION 1: OVERVIEW ─── */}
      <motion.section {...anim} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12 mb-6">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-10" style={{ fontFamily: ff }}>Overview</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          {/* Left: Brand Vision */}
          <div>
            <h2 className="text-xl font-bold mb-4">Brand Vision</h2>
            <div className="border-t border-[#e5e5e5] pt-4 mb-6">
              <p className="text-xs uppercase tracking-widest text-[#999] mb-1">Mission</p>
              <p className="text-sm leading-relaxed text-[#444]">{brandData.mission || brandData.brand_statements?.what_we_do}</p>
            </div>
            <div className="border-t border-[#e5e5e5] pt-4 mb-6">
              <p className="text-xs uppercase tracking-widest text-[#999] mb-1">Vision</p>
              <p className="text-sm leading-relaxed text-[#444]">{brandData.vision || ''}</p>
            </div>
            <div className="border-t border-[#e5e5e5] pt-4">
              <p className="text-xs uppercase tracking-widest text-[#999] mb-2">Values</p>
              <ul className="space-y-2">
                {(brandData.values || []).map((v, i) => (
                  <li key={i} className="text-sm text-[#444]">
                    <strong className="text-[#191919]">{v.name}</strong> – {v.description}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {/* Right: Brand Voice + Tagline */}
          <div>
            <h2 className="text-xl font-bold mb-4">Brand Voice</h2>
            <div className="border-t border-[#e5e5e5] pt-4 mb-10">
              <p className="text-sm leading-relaxed text-[#444] whitespace-pre-line">{brandData.brand_voice || brandData.tone_of_voice}</p>
            </div>
            <h2 className="text-xl font-bold mb-4">Tagline</h2>
            <div className="border-t border-[#e5e5e5] pt-4">
              <p className="text-xl md:text-2xl font-bold" style={{ fontFamily: ff }}>
                "{brandData.tagline || ''}"
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between mt-12 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
          <span>{brandData.brand_name}</span>
          <span>©{new Date().getFullYear()} / All rights reserved</span>
        </div>
      </motion.section>

      {/* ─── SECTION 2: LOGO ─── */}
      {logoUrl && (
        <motion.section {...anim} transition={{ delay: 0.05 }} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12">
          <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-start">
            <div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-6" style={{ fontFamily: ff }}>Logo</h1>
              <h3 className="font-bold text-sm mb-2">Primary</h3>
              <p className="text-sm text-[#666] leading-relaxed">
                The primary logo is the main representation of the brand and should be used in most situations. It reflects the brand's full identity.
              </p>
              <div className="flex gap-2 mt-4">
                <Button size="sm" className="text-xs bg-[#191919] text-white border-none hover:bg-[#333]" onClick={() => logoUrl && downloadImage(logoUrl, `${brandData.brand_name}-logo.png`)}>
                  <Download className="w-3 h-3 mr-1" /> Download
                </Button>
              </div>
            </div>
            <div className="rounded-2xl flex items-center justify-center p-12 min-h-[320px]" style={{ backgroundColor: logoBgColor }}>
              <img src={logoUrl} alt="Logo" className="max-w-full max-h-[280px] object-contain" />
            </div>
          </div>
          <div className="flex items-center justify-between mt-10 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
            <span>{brandData.brand_name}</span>
            <span>©{new Date().getFullYear()} / All rights reserved</span>
          </div>
        </motion.section>
      )}

      {/* ─── SECTION 3: COLORS ─── */}
      <motion.section {...anim} transition={{ delay: 0.1 }} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-start">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-6" style={{ fontFamily: ff }}>Colors</h1>
            <h3 className="font-bold text-sm mb-2">Primary Colors</h3>
            <p className="text-sm text-[#666] leading-relaxed">
              The colors shown here are the primary colors of the brand and serve as the foundation for all visual communications.
            </p>
          </div>
          <div className="space-y-4">
            {primaryColors.map(([key, color]) => (
              <div
                key={key}
                className="rounded-2xl p-6 min-h-[120px] flex flex-col justify-end cursor-pointer group transition-transform hover:scale-[1.01] border border-[#e0e0e0]"
                style={{ backgroundColor: color.hex, color: isLightColor(color.hex) ? '#191919' : '#fff' }}
                onClick={() => copyHex(color.hex)}
              >
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs opacity-60 mb-0.5">{color.name}</p>
                    <p className="text-xs opacity-50">Hex</p>
                    <p className="text-base font-semibold">{color.hex}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs opacity-50">RGB</p>
                    <p className="text-sm font-medium">{hexToRgb(color.hex)}</p>
                  </div>
                </div>
                <Copy className="w-3 h-3 opacity-0 group-hover:opacity-40 transition-opacity mt-2" />
              </div>
            ))}
          </div>
        </div>

        {/* Secondary Colors */}
        {secondaryColors.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-start mt-12">
            <div>
              <h3 className="font-bold text-sm mb-2">Secondary Colors</h3>
              <p className="text-sm text-[#666] leading-relaxed">
                These colors complement the primary palette and add variety across design elements while maintaining brand consistency.
              </p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {secondaryColors.map((color, i) => (
                <div
                  key={i}
                  className="rounded-xl overflow-hidden cursor-pointer group transition-transform hover:scale-[1.02] border border-[#e0e0e0]"
                  onClick={() => copyHex(color.hex)}
                >
                  <div
                    className="p-4 min-h-[120px] flex flex-col justify-between"
                    style={{ backgroundColor: color.hex, color: isLightColor(color.hex) ? '#191919' : '#fff' }}
                  >
                    <p className="text-lg font-bold leading-tight">{color.name}</p>
                    <div>
                      <p className="text-[10px] opacity-60">HEX</p>
                      <p className="text-xs font-semibold">{color.hex}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between mt-10 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
          <span>{brandData.brand_name}</span>
          <span>©{new Date().getFullYear()} / All rights reserved</span>
        </div>
      </motion.section>

      {/* ─── SECTION 4: TYPOGRAPHY ─── */}
      <motion.section {...anim} transition={{ delay: 0.15 }} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-start">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-6" style={{ fontFamily: ff }}>Typography</h1>
            <p className="text-sm text-[#666] leading-relaxed">
              This font represents the brand's primary typography and should be used across all communications to ensure a consistent and professional visual identity.
            </p>
          </div>
          <div>
            {/* Font name */}
            <p className="text-3xl md:text-4xl font-light text-[#999] mb-8" style={{ fontFamily: ff }}>{fontFamily}</p>
            {/* Weight specimens */}
            {FONT_WEIGHTS.map((w) => (
              <div key={w.weight} className="border-t border-[#e5e5e5] py-5 grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2 sm:gap-6 items-center">
                <p className="text-lg" style={{ fontFamily: ff, fontWeight: w.weight }}>{w.label}</p>
                <div className="text-xs sm:text-sm leading-relaxed text-[#333] overflow-x-auto" style={{ fontFamily: ff, fontWeight: w.weight }}>
                  <p className="whitespace-nowrap">{ALPHABET}</p>
                  <p className="whitespace-nowrap">{ALPHABET_LOWER}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between mt-10 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
          <span>{brandData.brand_name}</span>
          <span>©{new Date().getFullYear()} / All rights reserved</span>
        </div>
      </motion.section>

      {/* ─── SECTION 4b: TYPE SCALING ─── */}
      <motion.section {...anim} transition={{ delay: 0.18 }} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-8 items-start">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-6" style={{ fontFamily: ff }}>Typography</h1>
            <p className="text-sm text-[#666] leading-relaxed">
              Typography scaling ensures a consistent and harmonious visual hierarchy across all brand materials.
            </p>
          </div>
          <div>
            <p className="text-3xl md:text-4xl font-light text-[#999] mb-8" style={{ fontFamily: ff }}>Type Scaling</p>
            {TYPE_SCALE.map((s) => (
              <div key={s.size} className="border-t border-[#e5e5e5] py-5 grid grid-cols-[60px_1fr] sm:grid-cols-[80px_1fr] gap-4 sm:gap-6 items-center">
                <p className="text-xs text-[#999]">{s.label}</p>
                <p className="truncate" style={{ fontSize: `${Math.min(s.size, 36)}px`, fontWeight: s.size >= 32 ? 700 : s.size >= 24 ? 600 : 400, fontFamily: ff, lineHeight: 1.2 }}>
                  {s.name}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between mt-10 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
          <span>{brandData.brand_name}</span>
          <span>©{new Date().getFullYear()} / All rights reserved</span>
        </div>
      </motion.section>

      {/* ─── SECTION 5: APPLICATIONS (Mockups) ─── */}
      {mockups.length > 0 && (
        <motion.section {...anim} transition={{ delay: 0.2 }} className="rounded-2xl bg-white text-[#191919] p-8 md:p-12 mb-6">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-10" style={{ fontFamily: ff }}>Applications</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {mockups.slice(0, 2).map((url, i) => (
              <div key={i} className="group relative rounded-xl overflow-hidden bg-[#f5f5f5]">
                <img src={url} alt={`Mockup ${i + 1}`} className="w-full h-auto object-cover" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <Button size="sm" className="bg-[#191919] text-white hover:bg-[#333]" onClick={() => downloadImage(url, `${brandData.brand_name}-mockup-${i + 1}.png`)}>
                    <Download className="w-3 h-3 mr-1" /> Download
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-10 pt-4 border-t border-[#e5e5e5] text-[11px] text-[#999]">
            <span>{brandData.brand_name}</span>
            <span>©{new Date().getFullYear()} / All rights reserved</span>
          </div>
        </motion.section>
      )}

      {/* ─── SECTION 6: BRAND STATEMENTS ─── */}
      {brandData.brand_statements && (
        <motion.section {...anim} transition={{ delay: 0.25 }} className="rounded-2xl bg-[#191919] text-white p-8 md:p-12 mb-6">
          <div className="space-y-12">
            {[
              { label: "Chi siamo", text: brandData.brand_statements.who_we_are, tag: "h1" as const, size: "text-3xl md:text-4xl" },
              { label: "Cosa facciamo", text: brandData.brand_statements.what_we_do, tag: "h2" as const, size: "text-2xl md:text-3xl" },
              { label: "Cosa offriamo", text: brandData.brand_statements.what_we_offer, tag: "h3" as const, size: "text-xl md:text-2xl" },
            ].map((item, i) => {
              const Tag = item.tag;
              return (
                <div key={i}>
                  <p className="text-[11px] uppercase tracking-[3px] text-white/40 font-medium mb-3">{item.label}</p>
                  <Tag className={`${item.size} font-bold leading-snug`} style={{ fontFamily: ff }}>
                    {item.text}
                  </Tag>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between mt-12 pt-4 border-t border-white/10 text-[11px] text-white/30">
            <span>{brandData.brand_name}</span>
            <span>©{new Date().getFullYear()} / All rights reserved</span>
          </div>
        </motion.section>
      )}
    </div>
  );
}
