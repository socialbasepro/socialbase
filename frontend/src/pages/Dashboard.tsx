import { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  TrendingUp, Eye, Users, Heart, ArrowUpRight, ArrowDownRight, Download,
  BarChart3, Clock, MapPin, UserCheck, Play, MessageSquare, Share2,
  Bookmark, Image, Video, Layers, Globe, ChevronDown, RefreshCw,
  AlertCircle, Instagram, FileText, ThumbsUp, MousePointerClick, Link2,
  Zap, Target, Activity, Lightbulb, AlertTriangle, CheckCircle2,
  Info, Star
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line, ComposedChart, Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/hooks/useWorkspace";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLanguage } from "@/i18n/LanguageContext";
import StrategyPanel from "@/components/dashboard/StrategyPanel";
import AutoRefreshControl, { type AutoRefreshHours } from "@/components/dashboard/AutoRefreshControl";


// ── Types ──────────────────────────────────────────────────
type AnalyticsData = {
  platform: string;
  profile: any;
  insights?: any[];
  audience?: any[];
  audienceCities?: any[];
  audienceCountries?: any[];
  onlineFollowers?: any[];
  posts?: any[];
  stories?: any[];
  videos?: any[];
  totalPosts?: number;
  totalVideos?: number;
  aggregates?: { totalLikes: number; totalComments: number; totalShares: number; totalViews: number };
};

// ── Info Tooltip Component ─────────────────────────────────
function InfoTip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="inline-flex items-center justify-center ml-1 text-muted-foreground hover:text-foreground transition-colors leading-none shrink-0 -mt-0.5">
          <Info className="w-3.5 h-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[260px] text-xs leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

// ── Section Header with Download ───────────────────────────
function SectionHeader({ title, info, onDownload, downloadLabel = "CSV" }: {
  title: string; info?: string; onDownload?: () => void; downloadLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-baseline gap-1.5">
        <h3 className="font-heading font-semibold leading-none">{title}</h3>
        {info && <InfoTip text={info} />}
      </div>
      {onDownload && (
        <Button variant="ghost" size="sm" onClick={onDownload} className="text-xs gap-1.5 text-muted-foreground hover:text-foreground">
          <Download className="w-3.5 h-3.5" /> {downloadLabel}
        </Button>
      )}
    </div>
  );
}

// ── KPI Info Map ───────────────────────────────────────────
const getKpiInfo = (t: (key: any) => string): Record<string, string> => ({
  "Follower": t("dash.info.followers"),
  "Followers": t("dash.info.followers"),
  "Visualizzazioni": t("dash.info.views"),
  "Views": t("dash.info.views"),
  "Copertura": t("dash.info.reach"),
  "Reach": t("dash.info.reach"),
  "Interazioni": t("dash.info.interactions"),
  "Interactions": t("dash.info.interactions"),
  "Visite Profilo": t("dash.info.profile_views"),
  "Profile Views": t("dash.info.profile_views"),
  "Coinvolti": t("dash.info.engaged"),
  "Engaged": t("dash.info.engaged"),
  "Like": t("dash.info.likes"),
  "Likes": t("dash.info.likes"),
  "Commenti": t("dash.info.comments"),
  "Comments": t("dash.info.comments"),
  "Condivisioni": t("dash.info.shares"),
  "Shares": t("dash.info.shares"),
  "Salvataggi": t("dash.info.saves"),
  "Saves": t("dash.info.saves"),
  "Click Link Bio": t("dash.info.bio_clicks"),
  "Bio Link Clicks": t("dash.info.bio_clicks"),
  "Crescita Netta": t("dash.info.net_growth"),
  "Net Growth": t("dash.info.net_growth"),
  "Like Totali": t("dash.info.total_likes"),
  "Total Likes": t("dash.info.total_likes"),
  "Video": t("dash.info.videos"),
  "Videos": t("dash.info.videos"),
  "Seguiti": t("dash.info.following"),
  "Following": t("dash.info.following"),
  "Engagement Rate": t("dash.info.engagement_rate"),
  "Contenuti Totali": t("dash.info.total_content"),
  "Total Content": t("dash.info.total_content"),
});

// ── CSV / JSON Export ─────────────────────────────────────
function downloadCSV(data: any[], filename: string) {
  if (!data.length) return;
  const headers = Object.keys(data[0]);
  const csv = [headers.join(","), ...data.map(row =>
    headers.map(h => {
      const val = row[h];
      return typeof val === "string" && val.includes(",") ? `"${val}"` : val ?? "";
    }).join(",")
  )].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${filename}.csv`; a.click();
  URL.revokeObjectURL(url);
}

function downloadJSON(data: any, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${filename}.json`; a.click();
  URL.revokeObjectURL(url);
}

// ── Country code to flag emoji & full name ────────────────
const COUNTRY_FLAGS: Record<string, string> = {
  IT: "🇮🇹", US: "🇺🇸", GB: "🇬🇧", FR: "🇫🇷", DE: "🇩🇪", ES: "🇪🇸", BR: "🇧🇷", PT: "🇵🇹",
  AR: "🇦🇷", MX: "🇲🇽", CA: "🇨🇦", AU: "🇦🇺", JP: "🇯🇵", KR: "🇰🇷", IN: "🇮🇳", CN: "🇨🇳",
  RU: "🇷🇺", TR: "🇹🇷", NL: "🇳🇱", BE: "🇧🇪", CH: "🇨🇭", AT: "🇦🇹", SE: "🇸🇪", NO: "🇳🇴",
  DK: "🇩🇰", FI: "🇫🇮", PL: "🇵🇱", RO: "🇷🇴", GR: "🇬🇷", CZ: "🇨🇿", HU: "🇭🇺", IE: "🇮🇪",
  CO: "🇨🇴", CL: "🇨🇱", PE: "🇵🇪", VE: "🇻🇪", EC: "🇪🇨", UY: "🇺🇾", PY: "🇵🇾", BO: "🇧🇴",
  ZA: "🇿🇦", EG: "🇪🇬", NG: "🇳🇬", KE: "🇰🇪", MA: "🇲🇦", TN: "🇹🇳", SA: "🇸🇦", AE: "🇦🇪",
  IL: "🇮🇱", PH: "🇵🇭", TH: "🇹🇭", ID: "🇮🇩", MY: "🇲🇾", SG: "🇸🇬", VN: "🇻🇳", TW: "🇹🇼",
  HK: "🇭🇰", NZ: "🇳🇿", HR: "🇭🇷", SK: "🇸🇰", BG: "🇧🇬", RS: "🇷🇸", UA: "🇺🇦", LT: "🇱🇹",
  LV: "🇱🇻", EE: "🇪🇪", SI: "🇸🇮", AL: "🇦🇱", LU: "🇱🇺", MT: "🇲🇹", CY: "🇨🇾", IS: "🇮🇸",
  PK: "🇵🇰", BD: "🇧🇩", LK: "🇱🇰", DO: "🇩🇴", CR: "🇨🇷", PA: "🇵🇦", GT: "🇬🇹", HN: "🇭🇳",
};
const COUNTRY_NAMES: Record<string, string> = {
  IT: "Italia", US: "Stati Uniti", GB: "Regno Unito", FR: "Francia", DE: "Germania", ES: "Spagna",
  BR: "Brasile", PT: "Portogallo", AR: "Argentina", MX: "Messico", CA: "Canada", AU: "Australia",
  JP: "Giappone", KR: "Corea del Sud", IN: "India", CN: "Cina", RU: "Russia", TR: "Turchia",
  NL: "Paesi Bassi", BE: "Belgio", CH: "Svizzera", AT: "Austria", SE: "Svezia", NO: "Norvegia",
  DK: "Danimarca", FI: "Finlandia", PL: "Polonia", RO: "Romania", GR: "Grecia", CZ: "Repubblica Ceca",
  HU: "Ungheria", IE: "Irlanda", CO: "Colombia", CL: "Cile", PE: "Perù", VE: "Venezuela",
  EC: "Ecuador", UY: "Uruguay", PY: "Paraguay", BO: "Bolivia", ZA: "Sudafrica", EG: "Egitto",
  NG: "Nigeria", KE: "Kenya", MA: "Marocco", TN: "Tunisia", SA: "Arabia Saudita", AE: "Emirati Arabi",
  IL: "Israele", PH: "Filippine", TH: "Thailandia", ID: "Indonesia", MY: "Malaysia", SG: "Singapore",
  VN: "Vietnam", TW: "Taiwan", HK: "Hong Kong", NZ: "Nuova Zelanda", HR: "Croazia", SK: "Slovacchia",
  BG: "Bulgaria", RS: "Serbia", UA: "Ucraina", LT: "Lituania", LV: "Lettonia", EE: "Estonia",
  SI: "Slovenia", AL: "Albania", LU: "Lussemburgo", MT: "Malta", CY: "Cipro", IS: "Islanda",
  PK: "Pakistan", BD: "Bangladesh", LK: "Sri Lanka", DO: "Rep. Dominicana", CR: "Costa Rica",
  PA: "Panama", GT: "Guatemala", HN: "Honduras",
};

function getCountryFlag(code: string): string { return COUNTRY_FLAGS[code.toUpperCase()] || "🏳️"; }
function getCountryName(code: string): string { return COUNTRY_NAMES[code.toUpperCase()] || code; }

const CHART_COLORS = [
  "hsl(174, 72%, 28%)", "hsl(155, 62%, 38%)", "hsl(40, 95%, 52%)",
  "hsl(210, 65%, 50%)", "hsl(340, 65%, 50%)", "hsl(270, 55%, 50%)", "hsl(20, 80%, 52%)",
];

// ── AI Insights Generator ──────────────────────────────────
function generateAIInsights(analytics: AnalyticsData, postPerformanceData: any[], engagementRate: string) {
  const insights: { type: "warning" | "success" | "tip"; title: string; description: string }[] = [];
  const followers = analytics.profile?.followers_count || analytics.profile?.follower_count || 0;
  const engRate = parseFloat(engagementRate);
  const totalPosts = postPerformanceData.length;

  if (totalPosts === 0) {
    insights.push({ type: "warning", title: "Nessun dato disponibile", description: "Non ci sono post nel periodo selezionato. Pubblica contenuti per iniziare a ricevere analisi dettagliate sulla tua strategia." });
    return insights;
  }

  // ── Engagement Rate Analysis (with follower-tier benchmarks) ──
  const tierBenchmark = followers > 100000 ? 1.5 : followers > 10000 ? 2.5 : followers > 1000 ? 3.5 : 5;
  if (engRate < tierBenchmark * 0.5) {
    insights.push({ type: "warning", title: `ER critico per la tua fascia (${followers > 1000 ? Math.round(followers/1000)+'K' : followers} follower)`, description: `Il tuo ER è ${engRate}%, ma per account con ${followers > 1000 ? Math.round(followers/1000)+'K' : followers} follower la media è ${tierBenchmark}%. Sei al ${((engRate/tierBenchmark)*100).toFixed(0)}% del benchmark. Azioni urgenti: 1) Rispondi a ogni commento entro 1h. 2) Usa CTA dirette ("Salva questo post", "Scrivi nei commenti"). 3) Pubblica quando i tuoi follower sono attivi.` });
  } else if (engRate < tierBenchmark) {
    insights.push({ type: "tip", title: `ER nella media (benchmark: ${tierBenchmark}%)`, description: `Il tuo ER è ${engRate}% vs benchmark di ${tierBenchmark}% per ${followers > 1000 ? Math.round(followers/1000)+'K' : followers} follower. Per migliorare del ${((tierBenchmark - engRate) / engRate * 100).toFixed(0)}%: punta su contenuti che generano salvataggi (tutorial, infografiche) — i salvataggi pesano 3x nell'algoritmo rispetto ai like.` });
  } else {
    insights.push({ type: "success", title: `ER sopra il benchmark! (${engRate}% vs ${tierBenchmark}%)`, description: `Stai superando la media della tua fascia del ${((engRate/tierBenchmark - 1)*100).toFixed(0)}%. I tuoi contenuti performano eccezionalmente. Analizza i 3 post migliori e identifica il pattern ricorrente (formato, orario, tema).` });
  }

  // ── Saves vs Likes ratio (algorithm signal) ──
  const avgSaves = totalPosts > 0 ? postPerformanceData.reduce((s, p) => s + p.saves, 0) / totalPosts : 0;
  const avgLikes = totalPosts > 0 ? postPerformanceData.reduce((s, p) => s + p.likes, 0) / totalPosts : 0;
  const saveRatio = avgLikes > 0 ? (avgSaves / avgLikes) * 100 : 0;
  if (saveRatio < 3 && totalPosts > 0) {
    insights.push({ type: "warning", title: `Rapporto salvataggi/like: ${saveRatio.toFixed(1)}% (target: >10%)`, description: `Solo ${Math.round(avgSaves)} salvataggi medi per post vs ${Math.round(avgLikes)} like. I salvataggi sono il segnale #1 per l'algoritmo di Instagram. Contenuti "salvabili": checklist pratiche, tutorial step-by-step, template scaricabili, liste di risorse, "salva per dopo".` });
  } else if (saveRatio >= 10 && avgSaves > 0) {
    insights.push({ type: "success", title: `Eccellente rapporto salvataggi (${saveRatio.toFixed(1)}%)`, description: `${Math.round(avgSaves)} salvataggi medi per post — il tuo pubblico trova i contenuti utili. Questo è il segnale più potente per l'algoritmo. Continua con questo tipo di contenuti.` });
  }

  // ── Shares analysis (virality) ──
  const avgShares = totalPosts > 0 ? postPerformanceData.reduce((s, p) => s + p.shares, 0) / totalPosts : 0;
  if (avgShares < 2 && totalPosts > 0) {
    insights.push({ type: "warning", title: `Condivisioni basse: media ${Math.round(avgShares)} per post`, description: `Le condivisioni guidano la viralità. Per aumentarle: crea meme di settore relatable, statistiche che sorprendono, contenuti "tag un amico che...", prese di posizione su temi attuali del tuo settore.` });
  }

  // ── Comments depth ──
  const avgComments = totalPosts > 0 ? postPerformanceData.reduce((s, p) => s + p.comments, 0) / totalPosts : 0;
  if (avgComments < 3 && totalPosts > 0) {
    insights.push({ type: "tip", title: `Commenti scarsi: media ${Math.round(avgComments)} per post`, description: `I commenti creano community e segnalano all'algoritmo. Tecniche efficaci: 1) "Qual è la tua opinione?" a fine caption. 2) Poll nelle stories. 3) Rispondi con domande. 4) Contenuti polarizzanti (senza eccedere).` });
  } else if (avgComments >= 10) {
    insights.push({ type: "success", title: `Community attiva: media ${Math.round(avgComments)} commenti`, description: `Il tuo pubblico è coinvolto nella conversazione — indicatore di una community forte. Sfrutta i commenti per creare contenuti UGC e rispondi sempre.` });
  }

  // ── Reach efficiency ──
  const avgReach = totalPosts > 0 ? postPerformanceData.reduce((s, p) => s + p.reach, 0) / totalPosts : 0;
  if (avgReach > 0 && followers > 0) {
    const reachRate = (avgReach / followers) * 100;
    if (reachRate < 15) {
      insights.push({ type: "warning", title: `Reach critico: solo ${reachRate.toFixed(0)}% dei follower`, description: `Media reach: ${Math.round(avgReach)} su ${followers > 1000 ? Math.round(followers/1000)+'K' : followers} follower. L'algoritmo non distribuisce i tuoi contenuti. Fix: 1) Pubblica Reels (reach 2-3x superiore). 2) Posta negli orari di picco. 3) Usa 3-5 hashtag super mirati (no hashtag generici).` });
    } else if (reachRate > 60) {
      insights.push({ type: "success", title: `Reach eccezionale: ${reachRate.toFixed(0)}% dei follower`, description: `Stai raggiungendo ${Math.round(avgReach)} persone per post — nettamente sopra la media del 20-30%. L'algoritmo favorisce i tuoi contenuti.` });
    }
  }

  // ── Video retention ──
  const videoPosts = postPerformanceData.filter(p => p.views > 0);
  if (videoPosts.length > 0) {
    const avgViews = videoPosts.reduce((s, p) => s + p.views, 0) / videoPosts.length;
    const avgRetention = videoPosts.reduce((s, p) => s + p.retentionProxy, 0) / videoPosts.length;
    if (avgRetention < 3) {
      insights.push({ type: "warning", title: `Retention video basso (${avgRetention.toFixed(1)}%)`, description: `Media ${Math.round(avgViews)} views ma bassa retention. I primi 3 secondi sono critici: usa hook visivi forti, testo grande, movimento. Sottotitoli obbligatori (85% guarda senza audio). Durata ottimale: 15-30 secondi per Reels.` });
    }
  }

  // ── Content type performance comparison ──
  const types: Record<string, { count: number; totalEng: number; avgEng: number }> = {};
  postPerformanceData.forEach(p => {
    const type = p.type === "CAROUSEL_ALBUM" ? "Carousel" : p.type === "VIDEO" ? "Video" : p.type === "REELS" ? "Reel" : "Immagine";
    if (!types[type]) types[type] = { count: 0, totalEng: 0, avgEng: 0 };
    types[type].count++;
    types[type].totalEng += p.engagementRate;
  });
  Object.keys(types).forEach(t => types[t].avgEng = types[t].totalEng / types[t].count);
  const sorted = Object.entries(types).sort((a, b) => b[1].avgEng - a[1].avgEng);
  if (sorted.length >= 2) {
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const diff = ((best[1].avgEng / worst[1].avgEng - 1) * 100).toFixed(0);
    insights.push({ type: "tip", title: `${best[0]} performa ${diff}% meglio di ${worst[0]}`, description: `${best[0]}: ER medio ${best[1].avgEng.toFixed(2)}% (${best[1].count} post) vs ${worst[0]}: ${worst[1].avgEng.toFixed(2)}% (${worst[1].count} post). Strategia: usa ${best[0]} come formato principale (60-70% dei contenuti) e ${worst[0]} per varietà.` });
  }

  // ── Publishing frequency ──
  if (totalPosts < 4) {
    insights.push({ type: "tip", title: `Frequenza troppo bassa: ${totalPosts} post nel periodo`, description: `Per crescere su Instagram servono 4-7 contenuti a settimana. Suggerimento: pianifica 3 Reels + 2 Carousel + 2 Stories a settimana. Usa il PED per organizzare il calendario.` });
  } else if (totalPosts >= 20) {
    insights.push({ type: "success", title: `Ottima frequenza: ${totalPosts} contenuti`, description: `La costanza è fondamentale per l'algoritmo. Mantieni questo ritmo e concentrati sulla qualità dei contenuti che performano meglio.` });
  }

  return insights;
}

// ── Top Content AI Summary Generator ──────────────────────
function generateTopContentStrategy(topPosts: any[], allPosts: any[], analytics: AnalyticsData) {
  if (!topPosts.length) return [];
  const tips: { icon: string; title: string; description: string }[] = [];
  
  // Analyze top post formats
  const topTypes: Record<string, number> = {};
  topPosts.forEach(p => {
    const t = p.type === "CAROUSEL_ALBUM" ? "Carousel" : p.type === "VIDEO" ? "Video" : p.type === "REELS" ? "Reel" : "Immagine";
    topTypes[t] = (topTypes[t] || 0) + 1;
  });
  const dominantType = Object.entries(topTypes).sort((a, b) => b[1] - a[1])[0];
  if (dominantType) {
    tips.push({ icon: "", title: `Formato vincente: ${dominantType[0]}`, description: `${dominantType[1]} dei tuoi ${topPosts.length} top contenuti sono ${dominantType[0]}. Questo formato genera più engagement nel tuo pubblico. Pianifica almeno il 60% dei contenuti del prossimo mese in questo formato.` });
  }

  // Average engagement of top vs all
  const topAvgEng = topPosts.reduce((s, p) => s + p.engagementRate, 0) / topPosts.length;
  const allAvgEng = allPosts.reduce((s, p) => s + p.engagementRate, 0) / allPosts.length;
  if (topAvgEng > allAvgEng * 1.5) {
    tips.push({ icon: "", title: "Gap di performance evidente", description: `I top contenuti hanno un ER medio di ${topAvgEng.toFixed(2)}% vs ${allAvgEng.toFixed(2)}% generale. C'è un gap del ${((topAvgEng / allAvgEng - 1) * 100).toFixed(0)}%. Studia cosa hanno in comune i top post (formato, orario, argomento) e replica.` });
  }

  // Saves & shares analysis
  const topAvgSaves = topPosts.reduce((s, p) => s + p.saves, 0) / topPosts.length;
  const topAvgShares = topPosts.reduce((s, p) => s + p.shares, 0) / topPosts.length;
  if (topAvgSaves > topAvgShares * 2) {
    tips.push({ icon: "", title: "I tuoi top contenuti sono 'salvabili'", description: `Media salvataggi nei top: ${Math.round(topAvgSaves)} vs ${Math.round(topAvgShares)} condivisioni. Il tuo pubblico percepisce i contenuti come risorse utili. Continua con tutorial, guide, checklist e template.` });
  } else if (topAvgShares > topAvgSaves) {
    tips.push({ icon: "", title: "I tuoi top contenuti sono 'virali'", description: `Media condivisioni: ${Math.round(topAvgShares)} vs ${Math.round(topAvgSaves)} salvataggi. Il tuo pubblico condivide attivamente. Punta su contenuti relatable, meme di settore e opinioni forti.` });
  }

  // Timing insight
  const topDays = topPosts.map(p => p.date).filter(Boolean);
  if (topDays.length > 0) {
    tips.push({ icon: "", title: "Pubblica nei giorni vincenti", description: `I tuoi migliori contenuti sono stati pubblicati il ${topDays.join(", ")}. Identifica pattern nei giorni della settimana e replica la strategia temporale.` });
  }

  const monthlyTarget = Math.min(Math.max(Math.round(allPosts.length || 12), 8), 25);
  tips.push({ icon: "", title: "Piano d'azione per il prossimo mese", description: `Basandoti sui dati: 1) Pubblica tra 8 e 25 contenuti al mese (target consigliato: ${monthlyTarget}). 2) Usa il formato ${dominantType?.[0] || "Reel"} come pilastro. 3) Alterna contenuti salvabili (tutorial, liste) e virali (meme, opinioni). 4) Pubblica negli orari di picco dei tuoi follower. 5) Rispondi a TUTTI i commenti entro 1h.` });

  return tips;
}

// ── Main Dashboard ─────────────────────────────────────────
export default function Dashboard() {
  const { socialAccounts, selectedAccount, setSelectedAccount } = useWorkspace();
  const { t, language } = useLanguage();
  const [period, setPeriod] = useState("7d");

  const [autoRefreshHours, setAutoRefreshHours] = useState<AutoRefreshHours>(() => {
    if (typeof window === "undefined") return 24;
    const raw = window.localStorage.getItem("dash:auto_refresh_hours");
    const n = Number(raw);
    return n === 6 || n === 12 || n === 24 ? (n as AutoRefreshHours) : 24;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("dash:auto_refresh_hours", String(autoRefreshHours));
    } catch {
      // ignore
    }
  }, [autoRefreshHours]);

  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const { toast } = useToast();

  const periods = [
    { value: "7d", label: t("dash.7d") },
    { value: "30d", label: t("dash.30d") },
  ];

  const fetchAnalytics = useCallback(async () => {
    if (!selectedAccount) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: fnError } = await invokeSupabaseFunction("social-analytics", {
        accountId: selectedAccount.id,
        platform: selectedAccount.platform,
        period,
      });
      if (fnError) throw fnError;
      if (data?.error) throw new Error(data.error);
      setAnalytics(data);
    } catch (err: any) {
      console.error("Analytics fetch error:", err);
      setError(err.message || t("dash.loading_analytics_error"));
    } finally {
      setLoading(false);
    }
  }, [selectedAccount, period, t]);

  useEffect(() => {
    if (selectedAccount) fetchAnalytics();
  }, [selectedAccount, fetchAnalytics]);

  useEffect(() => {
    if (!selectedAccount) return;

    const intervalMs = autoRefreshHours * 60 * 60 * 1000;
    const refreshIntervalId = window.setInterval(() => {
      fetchAnalytics();
    }, intervalMs);

    return () => window.clearInterval(refreshIntervalId);
  }, [selectedAccount, fetchAnalytics, autoRefreshHours]);

  // ── Derived data ──────────────────────────────────────
  const getInsightValue = (name: string) => {
    const metric = analytics?.insights?.find((m: any) => m.name === name);
    if (!metric) return 0;
    if (metric.total_value?.value !== undefined) return metric.total_value.value;
    if (metric.values) return metric.values.reduce((sum: number, v: any) => sum + (v.value || 0), 0);
    return 0;
  };

  const getInsightValues = (name: string) => {
    const metric = analytics?.insights?.find((m: any) => m.name === name);
    return metric?.values || [];
  };

  const kpis = useMemo(() => {
    if (!analytics) return [];
    const p = analytics.profile || {};
    const isIG = analytics.platform === "instagram";
    const isTT = analytics.platform === "tiktok";

    const followersVal = p.followers_count || p.follower_count || 0;
    const followingVal = p.follows_count || p.following_count || 0;

    // Instagram insight values
    const igViews = isIG ? getInsightValue("views") : 0;
    const igReach = isIG ? getInsightValue("reach") : 0;
    const igInteractions = isIG ? getInsightValue("total_interactions") : 0;
    const igProfileViews = isIG ? getInsightValue("profile_views") : 0;
    const igEngaged = isIG ? getInsightValue("accounts_engaged") : 0;
    const igLikes = isIG ? getInsightValue("likes") : 0;
    const igComments = isIG ? getInsightValue("comments") : 0;
    const igShares = isIG ? getInsightValue("shares") : 0;
    const igSaves = isIG ? getInsightValue("saves") : 0;
    const igBioClicks = isIG ? getInsightValue("profile_links_taps") : 0;

    // TikTok aggregate values
    const agg = analytics.aggregates || { totalLikes: 0, totalComments: 0, totalShares: 0, totalViews: 0 };
    const ttViews = isTT ? agg.totalViews : 0;
    const ttLikes = isTT ? agg.totalLikes : 0;
    const ttComments = isTT ? agg.totalComments : 0;
    const ttShares = isTT ? agg.totalShares : 0;
    const ttInteractions = isTT ? (agg.totalLikes + agg.totalComments + agg.totalShares) : 0;

    // Follower growth (IG)
    const getFollowerGrowth = () => {
      const metric = analytics.insights?.find((m: any) => m.name === "follower_count");
      if (!metric?.values || metric.values.length < 2) return { value: 0, change: 0 };
      const vals = metric.values.map((v: any) => v.value);
      return { value: vals[vals.length - 1], change: vals[vals.length - 1] - vals[0] };
    };
    const growth = getFollowerGrowth();

    // Unified values — pick whichever platform has data
    const views = igViews || ttViews;
    const reach = igReach;
    const interactions = igInteractions || ttInteractions;
    const likes = igLikes || ttLikes;
    const comments = igComments || ttComments;
    const shares = igShares || ttShares;
    const saves = igSaves;

    // Build unified KPI list — show platform-relevant metrics even if 0
    const allKpis = [
      { label: t("dash.kpi.followers"), value: formatNumber(followersVal), icon: Users, raw: followersVal, show: true },
      { label: t("dash.kpi.views"), value: formatNumber(views), icon: Eye, raw: views, show: true },
      { label: t("dash.kpi.reach"), value: formatNumber(reach), icon: Globe, raw: reach, show: isIG },
      { label: t("dash.kpi.interactions"), value: formatNumber(interactions), icon: Zap, raw: interactions, show: true },
      { label: t("dash.kpi.profile_views"), value: formatNumber(igProfileViews), icon: UserCheck, raw: igProfileViews, show: isIG },
      { label: t("dash.kpi.engaged"), value: formatNumber(igEngaged), icon: Heart, raw: igEngaged, show: isIG },
      { label: t("dash.kpi.likes"), value: formatNumber(likes), icon: ThumbsUp, raw: likes, show: true },
      { label: t("dash.kpi.comments"), value: formatNumber(comments), icon: MessageSquare, raw: comments, show: true },
      { label: t("dash.kpi.shares"), value: formatNumber(shares), icon: Share2, raw: shares, show: true },
      { label: t("dash.kpi.saves"), value: formatNumber(saves), icon: Bookmark, raw: saves, show: isIG },


      { label: t("dash.kpi.following"), value: formatNumber(followingVal), icon: UserCheck, raw: followingVal, show: true },
      { label: t("dash.kpi.videos"), value: formatNumber(analytics.totalVideos || p.media_count || 0), icon: Video, raw: analytics.totalVideos || p.media_count || 0, show: true },
    ];
    return allKpis.filter(k => k.show);
  }, [analytics, language]);

  // Daily follower growth data
  const followerGrowthData = useMemo(() => {
    if (!analytics?.insights) return [];
    const followerCount = getInsightValues("follower_count");
    if (followerCount.length < 2) return [];
    return followerCount.map((v: any, i: number) => ({
      date: v.end_time ? new Date(v.end_time).toLocaleDateString(language === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "short" }) : `D${i + 1}`,
      followers: v.value || 0,
      growth: i > 0 ? (v.value || 0) - (followerCount[i - 1]?.value || 0) : 0,
    }));
  }, [analytics]);

  // Daily views data
  const dailyViewsData = useMemo(() => {
    if (!analytics?.insights) return [];
    const reach = getInsightValues("reach");
    if (!reach.length) return [];
    return reach.map((v: any, i: number) => ({
      date: v.end_time ? new Date(v.end_time).toLocaleDateString(language === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "short" }) : `D${i + 1}`,
      views: v.value || 0,
    }));
  }, [analytics]);

  // Combined growth + views chart data
  const combinedChartData = useMemo(() => {
    if (!analytics?.insights) return [];
    const reach = getInsightValues("reach");
    const followerCount = getInsightValues("follower_count");
    const maxLen = Math.max(reach.length, followerCount.length);
    if (maxLen === 0) return [];
    return Array.from({ length: maxLen }).map((_, i) => ({
      date: reach[i]?.end_time
        ? new Date(reach[i].end_time).toLocaleDateString(language === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "short" })
        : `D${i + 1}`,
      reach: reach[i]?.value || 0,
      followers: followerCount[i]?.value || 0,
    }));
  }, [analytics]);

  const postPerformanceData = useMemo(() => {
    if (!analytics) return [];

    const rawPosts = analytics.platform === "instagram" ? (analytics.posts || []) : (analytics.videos || []);
    const days = period === "30d" ? 30 : 7;
    const cutoffTimestamp = Date.now() - days * 24 * 60 * 60 * 1000;

    const posts = rawPosts.filter((post: any) => {
      const timestampMs = post.timestamp
        ? new Date(post.timestamp).getTime()
        : post.create_time
        ? Number(post.create_time) * 1000
        : NaN;

      if (!Number.isFinite(timestampMs)) return true;
      return timestampMs >= cutoffTimestamp;
    });

    return posts.map((post: any, i: number) => {
      const getMetric = (name: string) => {
        const m = post.insights?.find((ins: any) => ins.name === name);
        return m?.values?.[0]?.value || 0;
      };
      const likes = post.like_count || getMetric("likes") || 0;
      const comments = post.comments_count || getMetric("comments") || 0;
      const shares = getMetric("shares") || (post.share_count || 0);
      const saves = getMetric("saved");
      const reach = getMetric("reach");
      const views = post.view_count || getMetric("plays") || 0;
      const totalInteractions = getMetric("total_interactions") || (likes + comments + shares + saves);
      const followers = analytics.profile?.followers_count || analytics.profile?.follower_count || 1;
      const engRate = ((totalInteractions / followers) * 100);

      return {
        index: posts.length - i,
        caption: (post.caption || post.video_description || post.title || "").substring(0, 60),
        fullCaption: post.caption || post.video_description || post.title || "",
        shortLabel: `P${posts.length - i}`,
        type: post.media_type || "VIDEO",
        date: post.timestamp
          ? new Date(post.timestamp).toLocaleDateString(language === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "short" })
          : post.create_time
          ? new Date(post.create_time * 1000).toLocaleDateString(language === "en" ? "en-GB" : "it-IT", { day: "2-digit", month: "short" })
          : "",
        likes,
        comments,
        shares,
        saves,
        reach,
        views,
        totalInteractions,
        engagementRate: parseFloat(engRate.toFixed(2)),
        permalink: post.permalink || post.share_url,
        thumbnail: post.thumbnail_url || post.media_url || post.cover_image_url,
        id: post.id,
        retentionProxy: views > 0 ? parseFloat(((totalInteractions / views) * 100).toFixed(2)) : 0,
        ctaProxy: reach > 0 ? parseFloat((((shares + saves) / reach) * 100).toFixed(2)) : 0,
      };
    }).reverse();
  }, [analytics, language, period]);

  const topPosts = useMemo(() => {
    return [...postPerformanceData].sort((a, b) => b.totalInteractions - a.totalInteractions).slice(0, 5);
  }, [postPerformanceData]);

  const audienceData = useMemo(() => {
    if (!analytics?.audience?.[0]) return { ageGender: [], cities: [], countries: [] };
    const demo = analytics.audience[0];
    const ageGender: any[] = [];
    if (demo.total_value?.breakdowns?.[0]?.results) {
      demo.total_value.breakdowns[0].results.forEach((r: any) => {
        const dims = r.dimension_values;
        ageGender.push({ age: dims?.[0] || "N/A", gender: dims?.[1] || "N/A", value: r.value || 0 });
      });
    }
    const cities: any[] = [];
    if (analytics.audienceCities?.[0]?.total_value?.breakdowns?.[0]?.results) {
      analytics.audienceCities[0].total_value.breakdowns[0].results
        .sort((a: any, b: any) => (b.value || 0) - (a.value || 0))
        .slice(0, 10)
        .forEach((r: any) => { cities.push({ name: r.dimension_values?.[0] || "N/A", value: r.value || 0 }); });
    }
    const countries: any[] = [];
    if (analytics.audienceCountries?.[0]?.total_value?.breakdowns?.[0]?.results) {
      analytics.audienceCountries[0].total_value.breakdowns[0].results
        .sort((a: any, b: any) => (b.value || 0) - (a.value || 0))
        .slice(0, 10)
        .forEach((r: any) => { countries.push({ name: r.dimension_values?.[0] || "N/A", value: r.value || 0 }); });
    }
    return { ageGender, cities, countries };
  }, [analytics]);

  // Gender demographics breakdown
  const genderBreakdown = useMemo(() => {
    if (!audienceData.ageGender.length) return null;
    let male = 0, female = 0, unknown = 0;
    audienceData.ageGender.forEach(({ gender, value }) => {
      if (gender === "M" || gender === "male") male += value;
      else if (gender === "F" || gender === "female") female += value;
      else unknown += value;
    });
    const total = male + female + unknown;
    if (total === 0) return null;
    return {
      male, female, unknown, total,
      malePercent: ((male / total) * 100).toFixed(1),
      femalePercent: ((female / total) * 100).toFixed(1),
      unknownPercent: ((unknown / total) * 100).toFixed(1),
      pieData: [
        { name: t("dash.gender.men"), value: male, color: "hsl(220, 70%, 55%)" },
        { name: t("dash.gender.women"), value: female, color: "hsl(340, 70%, 55%)" },
        ...(unknown > 0 ? [{ name: t("dash.gender.unknown"), value: unknown, color: "hsl(220, 14%, 70%)" }] : []),
      ],
    };
  }, [audienceData, language]);

  // Gender interaction estimates (based on gender % applied to total interactions)
  const genderInteractions = useMemo(() => {
    if (!genderBreakdown || !postPerformanceData.length) return null;
    const totalLikes = postPerformanceData.reduce((s, p) => s + p.likes, 0);
    const totalComments = postPerformanceData.reduce((s, p) => s + p.comments, 0);
    const totalShares = postPerformanceData.reduce((s, p) => s + p.shares, 0);
    const maleRatio = genderBreakdown.male / genderBreakdown.total;
    const femaleRatio = genderBreakdown.female / genderBreakdown.total;
    const unknownRatio = genderBreakdown.unknown / genderBreakdown.total;
    return {
      data: [
        {
          metric: t("dash.kpi.likes"),
          [t("dash.gender.men")]: Math.round(totalLikes * maleRatio),
          [t("dash.gender.women")]: Math.round(totalLikes * femaleRatio),
          [t("dash.gender.unknown")]: Math.round(totalLikes * unknownRatio),
        },
        {
          metric: t("dash.kpi.comments"),
          [t("dash.gender.men")]: Math.round(totalComments * maleRatio),
          [t("dash.gender.women")]: Math.round(totalComments * femaleRatio),
          [t("dash.gender.unknown")]: Math.round(totalComments * unknownRatio),
        },
        {
          metric: t("dash.kpi.shares"),
          [t("dash.gender.men")]: Math.round(totalShares * maleRatio),
          [t("dash.gender.women")]: Math.round(totalShares * femaleRatio),
          [t("dash.gender.unknown")]: Math.round(totalShares * unknownRatio),
        },
      ],
    };
  }, [genderBreakdown, postPerformanceData, language]);

  const bestHoursData = useMemo(() => {
    if (!analytics?.onlineFollowers?.length) return [];
    const entries = analytics.onlineFollowers[0]?.values || analytics.onlineFollowers;
    let hourlyData: Record<string, number> | null = null;
    if (Array.isArray(entries)) {
      for (let i = entries.length - 1; i >= 0; i--) {
        const val = entries[i]?.value;
        if (val && typeof val === "object" && !Array.isArray(val)) { hourlyData = val; break; }
      }
    }
    if (!hourlyData) {
      const metric = analytics.onlineFollowers.find((m: any) => m.name === "online_followers");
      if (metric?.values) {
        for (let i = metric.values.length - 1; i >= 0; i--) {
          const val = metric.values[i]?.value;
          if (val && typeof val === "object" && !Array.isArray(val)) { hourlyData = val; break; }
        }
      }
    }
    if (!hourlyData) return [];
    return Object.entries(hourlyData)
      .map(([hour, count]) => ({ hour: `${hour}:00`, followers: count as number }))
      .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
  }, [analytics]);

  const engagementRate = useMemo(() => {
    if (!analytics) return "0";
    if (analytics.platform === "tiktok") {
      const agg = analytics.aggregates || { totalLikes: 0, totalComments: 0, totalShares: 0, totalViews: 0 };
      const followers = analytics.profile?.follower_count || 1;
      const totalInteractions = agg.totalLikes + agg.totalComments + agg.totalShares;
      const videoCount = analytics.totalVideos || 1;
      return ((totalInteractions / videoCount / followers) * 100).toFixed(2);
    }
    if (!analytics.profile?.followers_count || !postPerformanceData.length) return "0";
    const followers = analytics.profile.followers_count;
    const avgInteractions = postPerformanceData.reduce((sum, p) => sum + p.totalInteractions, 0) / postPerformanceData.length;
    return ((avgInteractions / followers) * 100).toFixed(2);
  }, [analytics, postPerformanceData]);

  const aiInsights = useMemo(() => {
    if (!analytics || !postPerformanceData.length) return [];
    return generateAIInsights(analytics, postPerformanceData, engagementRate);
  }, [analytics, postPerformanceData, engagementRate]);

  const topContentStrategy = useMemo(() => {
    if (!topPosts.length || !analytics) return [];
    return generateTopContentStrategy(topPosts, postPerformanceData, analytics);
  }, [topPosts, postPerformanceData, analytics]);




  const KPI_INFO = useMemo(() => getKpiInfo(t), [language]);

  const handleDownloadAll = () => {
    if (!analytics) return;
    downloadJSON(analytics, `analytics-${analytics.platform}-${period}`);
    toast({ title: t("dash.download_done"), description: t("dash.download_desc") });
  };

  const handleDownloadSection = (section: string, data: any[]) => {
    downloadCSV(data, `${section}-${period}`);
    toast({ title: t("dash.download_done"), description: `${section} CSV` });
  };

  // ── Render ────────────────────────────────────────────
  if (!socialAccounts.length) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="w-12 h-12 text-muted-foreground" />
        <h2 className="text-xl font-heading font-semibold">{t("dash.no_accounts")}</h2>
        <p className="text-muted-foreground text-sm text-center max-w-md">
          {t("dash.no_accounts_desc")}
        </p>
        <Button onClick={() => window.location.href = "/accounts"}>{t("dash.go_accounts")}</Button>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-heading font-semibold">{t("dash.title")}</h1>
            <p className="text-muted-foreground text-sm mt-1">{t("dash.subtitle")}</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  {selectedAccount?.platform === "instagram" ? <Instagram className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  @{selectedAccount?.username || "Seleziona"}
                  <ChevronDown className="w-3 h-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {socialAccounts.map((acc) => (
                  <DropdownMenuItem key={acc.id} onClick={() => setSelectedAccount(acc)}>
                    {acc.platform === "instagram" ? "IG" : "TT"} — @{acc.username}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex items-center bg-card rounded-lg border p-1">
              {periods.map((p) => (
                <button key={p.value} onClick={() => setPeriod(p.value)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${period === p.value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <AutoRefreshControl value={autoRefreshHours} onChange={setAutoRefreshHours} language={language} />
            <Button variant="outline" size="icon" onClick={fetchAnalytics} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2"><Download className="w-4 h-4" /> {t("dash.download_label")}</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={handleDownloadAll}><FileText className="w-4 h-4 mr-2" /> {t("dash.all_json")}</DropdownMenuItem>
                {postPerformanceData.length > 0 && (
                  <DropdownMenuItem onClick={() => handleDownloadSection("posts", postPerformanceData)}>
                    <Image className="w-4 h-4 mr-2" /> {t("dash.posts_csv")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {error && (
          <Card className="border-destructive/50 bg-destructive/5 p-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-destructive" />
              <div>
                <p className="font-medium text-destructive">{t("dash.loading_error")}</p>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
              <Button variant="outline" size="sm" className="ml-auto" onClick={fetchAnalytics}>{t("retry")}</Button>
            </div>
          </Card>
        )}

        {loading && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <Card key={i} className="p-5"><Skeleton className="h-16 w-full" /></Card>
              ))}
            </div>
            <Card className="p-6"><Skeleton className="h-72 w-full" /></Card>
          </div>
        )}

        {!loading && analytics && (
          <AnimatePresence mode="wait">
            <motion.div key={selectedAccount?.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              {/* Profile banner */}
              <Card className="p-5 flex items-center gap-4">
                {(analytics.profile?.profile_picture_url || analytics.profile?.avatar_url) && (
                  <img src={analytics.profile.profile_picture_url || analytics.profile.avatar_url} alt="Profile"
                    className="w-16 h-16 sm:w-14 sm:h-14 rounded-full object-cover border-2 border-primary/20" />
                )}
                <div className="flex-1 hidden sm:block">
                  <h2 className="font-heading font-semibold text-lg">
                    {analytics.profile?.name || analytics.profile?.display_name || selectedAccount?.username}
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    @{analytics.profile?.username || selectedAccount?.username}
                    {analytics.profile?.is_verified && <Badge className="ml-2 bg-primary/10 text-primary border-0 text-xs">{t("dash.verified")}</Badge>}
                  </p>
                </div>
                <div className="flex-1 sm:hidden">
                  <p className="text-muted-foreground text-sm">
                    @{analytics.profile?.username || selectedAccount?.username}
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs uppercase tracking-wider">{analytics.platform}</Badge>
              </Card>

              {/* ═══════ RIEPILOGO STRATEGICO ═══════ */}
              <StrategyPanel
                postPerformanceData={postPerformanceData}
                engagementRate={engagementRate}
                followers={analytics.profile?.followers_count || analytics.profile?.follower_count || 0}
                period={period}
                netGrowth={kpis.find(k => k.label === t("dash.kpi.net_growth"))?.raw || 0}
                totalReach={getInsightValue("reach")}
                totalViews={getInsightValue("views")}
                bioClicks={getInsightValue("profile_links_taps")}
                profileViews={getInsightValue("profile_views")}
              />

              {/* ═══════ 1 · RIEPILOGO TOTALE ═══════ */}
              <div>
                <SectionHeader title={t("dash.section.total_summary")} info={t("dash.section.total_summary_info")} />
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
                  {kpis.map((kpi, i) => (
                    <motion.div key={kpi.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                      <Card className="p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-baseline gap-1">
                            <span className="text-xs text-muted-foreground">{kpi.label}</span>
                            {KPI_INFO[kpi.label] && <InfoTip text={KPI_INFO[kpi.label]} />}
                          </div>
                          <kpi.icon className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                        <p className="text-xl font-heading font-semibold">{kpi.value}</p>
                      </Card>
                    </motion.div>
                  ))}
                </div>
                {(analytics.platform === "instagram" || parseFloat(engagementRate) > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <Card className="p-5 bg-primary/5 border-primary/20">
                      <div className="flex items-baseline gap-1">
                        <p className="text-xs text-muted-foreground">{t("dash.kpi.engagement_rate")}</p>
                        <InfoTip text={KPI_INFO["Engagement Rate"]} />
                      </div>
                      <p className="text-3xl font-heading font-semibold text-primary">{engagementRate}%</p>
                      <p className="text-xs text-muted-foreground mt-1">{t("dash.stat.avg_per_post", { count: String(postPerformanceData.length) })}</p>
                    </Card>
                    <Card className="p-5">
                      <div className="flex items-baseline gap-1">
                        <p className="text-xs text-muted-foreground">{t("dash.kpi.total_content")}</p>
                        <InfoTip text={KPI_INFO["Total Content"]} />
                      </div>
                      <p className="text-3xl font-heading font-semibold">{analytics.profile?.media_count || analytics.totalVideos || 0}</p>
                      <p className="text-xs text-muted-foreground mt-1">{t("dash.stat.published_posts")}</p>
                    </Card>
                  </div>
                )}
              </div>

              {/* ═══════ 2 · AUDIENCE ═══════ */}
              {(audienceData.cities.length > 0 || audienceData.countries.length > 0) && (
                <div>
                  <SectionHeader title={t("dash.section.audience")} info={t("dash.section.audience_info")} />
                  {audienceData.cities.length > 0 && (
                    <Card className="p-6">
                      <h4 className="font-heading font-semibold text-sm mb-3">{t("dash.top_cities")}</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2">
                        {audienceData.cities.map((city, i) => {
                          const max = audienceData.cities[0]?.value || 1;
                          return (
                            <div key={i} className="flex items-center gap-3">
                              <MapPin className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                              <span className="text-sm flex-1 truncate">{city.name}</span>
                              <div className="w-24 h-2 rounded-full bg-muted overflow-hidden">
                                <div className="h-full rounded-full bg-primary" style={{ width: `${(city.value / max) * 100}%` }} />
                              </div>
                              <span className="text-xs text-muted-foreground w-12 text-right">{formatNumber(city.value)}</span>
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* ═══════ 3 · DATO DEMOGRAFICO ═══════ */}
              {genderBreakdown && (
                <div>
                  <SectionHeader title={t("dash.section.demographics")} info={t("dash.section.demographics_info")} />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Gender pie chart */}
                    <Card className="p-6">
                      <h4 className="font-heading font-semibold text-sm mb-3">{t("dash.gender.distribution")}</h4>
                      <div className="flex items-center gap-6">
                        <div className="w-40 h-40">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie data={genderBreakdown.pieData} dataKey="value" cx="50%" cy="50%" innerRadius={35} outerRadius={65} paddingAngle={3}>
                                {genderBreakdown.pieData.map((entry, i) => (
                                  <Cell key={i} fill={entry.color} />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(220, 70%, 55%)" }} />
                            <span className="text-sm">{t("dash.gender.men")}: <strong>{genderBreakdown.malePercent}%</strong> ({formatNumber(genderBreakdown.male)})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(340, 70%, 55%)" }} />
                            <span className="text-sm">{t("dash.gender.women")}: <strong>{genderBreakdown.femalePercent}%</strong> ({formatNumber(genderBreakdown.female)})</span>
                          </div>
                          {genderBreakdown.unknown > 0 && (
                            <div className="flex items-center gap-2">
                              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "hsl(220, 14%, 70%)" }} />
                              <span className="text-sm">{t("dash.gender.unknown")}: <strong>{genderBreakdown.unknownPercent}%</strong> ({formatNumber(genderBreakdown.unknown)})</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>

                    {/* Age + gender bar chart */}
                    {audienceData.ageGender.length > 0 && (
                      <Card className="p-6">
                        <h4 className="font-heading font-semibold text-sm mb-3">{t("dash.gender.age_gender")}</h4>
                        <div className="overflow-x-auto -mx-6 px-6">
                          <div className="min-w-[500px] h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={aggregateAgeData(audienceData.ageGender)}>
                                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                                <XAxis dataKey="age" tick={{ fontSize: 12 }} />
                                <YAxis tick={{ fontSize: 12 }} />
                                <RechartsTooltip />
                                <Legend wrapperStyle={{ fontSize: 13 }} />
                                <Bar dataKey="male" name={t("dash.gender.men")} fill="hsl(220,70%,55%)" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="female" name={t("dash.gender.women")} fill="hsl(340,70%,55%)" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </Card>
                    )}
                  </div>

                  {/* Gender interaction estimates */}
                  {genderInteractions && (
                    <Card className="p-6 mt-4">
                      <h4 className="font-heading font-semibold text-sm mb-3">{t("dash.gender.interactions_by_gender")}</h4>
                      <p className="text-xs text-muted-foreground mb-4">{t("dash.gender.interactions_desc")}</p>
                       <div className="overflow-x-auto -mx-6 px-6">
                        <div className="min-w-[500px] h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={genderInteractions.data}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                              <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                              <YAxis tick={{ fontSize: 12 }} />
                              <RechartsTooltip />
                              <Legend wrapperStyle={{ fontSize: 13 }} />
                              <Bar dataKey={t("dash.gender.men")} name={t("dash.gender.men")} fill="hsl(220,70%,55%)" radius={[4, 4, 0, 0]} />
                              <Bar dataKey={t("dash.gender.women")} name={t("dash.gender.women")} fill="hsl(340,70%,55%)" radius={[4, 4, 0, 0]} />
                              {genderBreakdown.unknown > 0 && <Bar dataKey={t("dash.gender.unknown")} name={t("dash.gender.unknown")} fill="hsl(220,14%,70%)" radius={[4, 4, 0, 0]} />}
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* ═══════ 4 · CRESCITA FOLLOWERS ═══════ */}
              {followerGrowthData.length > 0 && (
                <Card className="p-6">
                  <SectionHeader title={t("dash.section.follower_growth")} info={t("dash.section.follower_growth_info")} />
                  <div className="overflow-x-auto -mx-6 px-6">
                    <div className="min-w-[550px] h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={followerGrowthData}>
                          <defs>
                            <linearGradient id="gFollowers" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} domain={['dataMin - 5', 'dataMax + 5']} />
                          <RechartsTooltip
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload;
                              return (
                                <div className="bg-card/95 backdrop-blur-md border border-border rounded-xl p-3 shadow-xl text-xs space-y-1">
                                  <p className="font-semibold">{d.date}</p>
                                  <p>{t("dash.kpi.followers")}: <b>{d.followers.toLocaleString()}</b></p>
                                  <p className={d.growth > 0 ? "text-emerald-500" : d.growth < 0 ? "text-destructive" : "text-muted-foreground"}>
                                    {d.growth > 0 ? "+" : ""}{d.growth}
                                  </p>
                                </div>
                              );
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="followers"
                            name={t("dash.kpi.followers")}
                            stroke="hsl(var(--primary))"
                            fill="url(#gFollowers)"
                            strokeWidth={2.5}
                            dot={(props: any) => {
                              const { cx, cy, index } = props;
                              const d = followerGrowthData[index];
                              const color = d?.growth > 0 ? "hsl(152,60%,42%)" : d?.growth < 0 ? "hsl(0,65%,50%)" : "hsl(var(--primary))";
                              return <circle key={index} cx={cx} cy={cy} r={4} fill={color} stroke="hsl(var(--card))" strokeWidth={2} />;
                            }}
                            activeDot={{ r: 6, stroke: "hsl(var(--primary))", strokeWidth: 2, fill: "hsl(var(--card))" }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </Card>
              )}

              {/* ═══════ 5 · VISUAL GIORNALIERE ═══════ */}
              {dailyViewsData.length > 0 && (
                <Card className="p-6">
                  <SectionHeader title={t("dash.section.daily_views")} info={t("dash.section.daily_views_info")} />
                  <div className="overflow-x-auto -mx-6 px-6">
                    <div className="min-w-[550px] h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={dailyViewsData}>
                          <defs>
                            <linearGradient id="gViews" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0.3} />
                              <stop offset="95%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <RechartsTooltip />
                          <Area type="monotone" dataKey="views" name={t("dash.kpi.reach")} stroke="hsl(152,60%,42%)" fill="url(#gViews)" strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </Card>
              )}

              {/* ═══════ 6 · CRESCITA + VISUAL + TOP CONTENUTI ═══════ */}
              {combinedChartData.length > 0 && (
                <Card className="p-6">
                  <SectionHeader title={t("dash.section.growth_views_top")} info={t("dash.section.growth_views_top_info")} />
                  <div className="overflow-x-auto -mx-6 px-6">
                    <div className="min-w-[550px] h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={combinedChartData}>
                          <defs>
                            <linearGradient id="gReachCombined" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="hsl(152, 60%, 42%)" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                          <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                          <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} domain={['dataMin - 10', 'dataMax + 10']} />
                          <RechartsTooltip />
                          <Legend wrapperStyle={{ fontSize: 13 }} />
                          <Area yAxisId="left" type="monotone" dataKey="reach" name={t("dash.kpi.reach")} stroke="hsl(152,60%,42%)" fill="url(#gReachCombined)" strokeWidth={2} />
                          <Line yAxisId="right" type="monotone" dataKey="followers" name={t("dash.kpi.followers")} stroke="hsl(280,60%,55%)" strokeWidth={2.5} dot={{ fill: "hsl(280,60%,55%)", r: 3 }} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  {/* Top 5 contenuti inline */}
                  {topPosts.length > 0 && (
                    <div className="mt-6">
                      <h4 className="font-heading font-semibold text-sm mb-3">{t("dash.top_content_period")}</h4>
                      <div className="space-y-2">
                        {topPosts.map((post, i) => (
                          <div key={post.id} className="flex items-center gap-3 cursor-pointer hover:bg-muted/30 rounded-lg p-2 transition-colors"
                            onClick={() => setSelectedPost(post)}>
                            <span className="text-xs text-muted-foreground font-mono w-5">#{i + 1}</span>
                            {post.thumbnail && <img src={post.thumbnail} alt="" className="w-10 h-10 rounded object-cover" />}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm truncate">{post.caption || t("dash.no_caption")}</p>
                              <div className="flex gap-3 text-xs text-muted-foreground">
                                <span>{post.likes} Like</span>
                                <span>{post.comments} Comm.</span>
                                <span>{post.shares} Share</span>
                                <span>{post.saves} Save</span>
                                <span>{post.engagementRate}% Eng</span>
                              </div>
                            </div>
                            <Badge variant="secondary" className="text-xs">{post.type === "CAROUSEL_ALBUM" ? "Carousel" : post.type === "VIDEO" ? "Video" : post.type === "REELS" ? "Reel" : "Img"}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </Card>
              )}



              {/* ═══════ 7 · ANALISI DETTAGLIATA POST ═══════ */}
              {postPerformanceData.length > 0 && (
                <Card className="overflow-hidden">
                  <div className="p-5 border-b">
                    <SectionHeader
                      title={`${t("dash.section.detailed_analysis")} ${analytics.platform === "instagram" ? "Post" : "Video"}`}
                      info={t("dash.section.detailed_analysis_info")}
                      onDownload={() => handleDownloadSection("posts-detail", postPerformanceData)}
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="h-12">
                          <TableHead className="w-14 text-center"></TableHead>
                          <TableHead className="text-center">{t("dash.detail.type")}</TableHead>
                          <TableHead className="text-center">{t("dash.detail.date")}</TableHead>
                          <TableHead className="text-right">{t("dash.detail.likes")}</TableHead>
                          <TableHead className="text-right">{t("dash.detail.comments")}</TableHead>
                          <TableHead className="text-right">{t("dash.detail.shares")}</TableHead>
                          <TableHead className="text-right">{t("dash.detail.saves")}</TableHead>
                          <TableHead className="text-right">{t("dash.detail.reach")}</TableHead>
                          <TableHead className="text-right">Eng%</TableHead>
                          {postPerformanceData.some(p => p.views > 0) && <TableHead className="text-right">Views</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {postPerformanceData.map((post) => (
                          <TableRow key={post.id} className="hover:bg-muted/30 cursor-pointer h-16" onClick={() => setSelectedPost(post)}>
                            <TableCell className="py-2">
                              {post.thumbnail ? <img src={post.thumbnail} alt="" className="w-12 h-12 rounded-md object-cover mx-auto" /> :
                                <div className="w-12 h-12 rounded-md bg-muted flex items-center justify-center mx-auto"><Image className="w-4 h-4 text-muted-foreground" /></div>}
                            </TableCell>
                            <TableCell className="text-center"><Badge variant="secondary" className="text-xs">{post.type === "CAROUSEL_ALBUM" ? "Carousel" : post.type === "VIDEO" ? "Video" : post.type === "REELS" ? "Reel" : "Img"}</Badge></TableCell>
                            <TableCell className="text-xs text-muted-foreground text-center">{post.date}</TableCell>
                            <TableCell className="text-right font-medium">{formatNumber(post.likes)}</TableCell>
                            <TableCell className="text-right">{formatNumber(post.comments)}</TableCell>
                            <TableCell className="text-right">{formatNumber(post.shares)}</TableCell>
                            <TableCell className="text-right">{formatNumber(post.saves)}</TableCell>
                            <TableCell className="text-right">{formatNumber(post.reach)}</TableCell>
                            <TableCell className="text-right font-semibold text-primary">{post.engagementRate}%</TableCell>
                            {postPerformanceData.some(p => p.views > 0) && <TableCell className="text-right">{formatNumber(post.views)}</TableCell>}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </Card>
              )}








            </motion.div>
          </AnimatePresence>
        )}

        {/* Post detail dialog */}
        <Dialog open={!!selectedPost} onOpenChange={() => setSelectedPost(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-heading">{t("dash.post_detail")}</DialogTitle>
            </DialogHeader>
            {selectedPost && (
              <div className="space-y-4">
                {selectedPost.thumbnail && <img src={selectedPost.thumbnail} alt="" className="w-full h-48 object-cover rounded-lg" />}
                <p className="text-sm text-muted-foreground">{selectedPost.fullCaption || selectedPost.caption || "—"}</p>
                <div className="grid grid-cols-3 gap-3">
                {[
                    { label: t("dash.detail.likes"), value: selectedPost.likes },
                    { label: t("dash.detail.comments"), value: selectedPost.comments },
                    { label: t("dash.detail.shares"), value: selectedPost.shares },
                    { label: t("dash.detail.saves"), value: selectedPost.saves },
                    { label: t("dash.detail.reach"), value: selectedPost.reach },
                    { label: "Engagement", value: `${selectedPost.engagementRate}%` },
                    ...(selectedPost.views > 0 ? [{ label: "Views", value: selectedPost.views }] : []),
                    ...(selectedPost.retentionProxy > 0 ? [{ label: "Retention %", value: `${selectedPost.retentionProxy}%` }] : []),
                    ...(selectedPost.ctaProxy > 0 ? [{ label: "CTA %", value: `${selectedPost.ctaProxy}%` }] : []),
                  ].map((m, i) => (
                    <div key={i} className="p-2 rounded-lg bg-muted/50 text-center">
                      <p className="font-heading font-semibold text-sm">{typeof m.value === "number" ? formatNumber(m.value) : m.value}</p>
                      <p className="text-xs text-muted-foreground">{m.label}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Badge variant="secondary" className="text-xs">{selectedPost.type}</Badge>
                  <Badge variant="secondary" className="text-xs">{selectedPost.date}</Badge>
                </div>
                {selectedPost.permalink && (
                  <a href={selectedPost.permalink} target="_blank" rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline flex items-center gap-1">
                    <Link2 className="w-3 h-3" /> {t("dash.open_on")} {analytics?.platform}
                  </a>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}

// ── Helpers ──────────────────────────────────────────────
function formatNumber(n: number): string {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return String(n);
}

function aggregateAgeData(ageGender: any[]) {
  const ageMap: Record<string, { male: number; female: number }> = {};
  ageGender.forEach(({ age, gender, value }) => {
    if (!ageMap[age]) ageMap[age] = { male: 0, female: 0 };
    if (gender === "M" || gender === "male") ageMap[age].male += value;
    else if (gender === "F" || gender === "female") ageMap[age].female += value;
  });
  return Object.entries(ageMap).map(([age, data]) => ({ age, ...data })).sort((a, b) => a.age.localeCompare(b.age));
}

function getPostTimingStats(posts: any[], t: (key: any) => string) {
  if (!posts.length) return [];
  const avgLikes = posts.reduce((s, p) => s + (p.likes || 0), 0) / posts.length;
  const avgComments = posts.reduce((s, p) => s + (p.comments || 0), 0) / posts.length;
  const avgShares = posts.reduce((s, p) => s + (p.shares || 0), 0) / posts.length;
  const avgSaves = posts.reduce((s, p) => s + (p.saves || 0), 0) / posts.length;
  const avgEngRate = posts.reduce((s, p) => s + (p.engagementRate || 0), 0) / posts.length;
  const bestPost = posts.reduce((best, p) => p.totalInteractions > best.totalInteractions ? p : best, posts[0]);
  return [
    { label: t("dash.stat.avg_likes"), value: Math.round(avgLikes).toLocaleString() },
    { label: t("dash.stat.avg_comments"), value: Math.round(avgComments).toLocaleString() },
    { label: t("dash.stat.avg_shares"), value: Math.round(avgShares).toLocaleString() },
    { label: t("dash.stat.avg_saves"), value: Math.round(avgSaves).toLocaleString() },
    { label: t("dash.stat.avg_eng_rate"), value: avgEngRate.toFixed(2) + "%" },
    { label: t("dash.stat.posts_analyzed"), value: posts.length.toString() },
    { label: t("dash.stat.best_post"), value: bestPost?.date || "N/A" },
    { label: t("dash.stat.best_eng_rate"), value: (bestPost?.engagementRate || 0) + "%" },
  ];
}
