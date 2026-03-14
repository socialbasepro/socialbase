import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  Trophy, TrendingUp, TrendingDown, Minus,
  AlertTriangle, Lightbulb,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

type PostData = {
  type: string;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  reach: number;
  views: number;
  totalInteractions: number;
  engagementRate: number;
  caption: string;
  date: string;
  retentionProxy: number;
};

type StrategyPanelProps = {
  postPerformanceData: PostData[];
  engagementRate: string;
  followers: number;
  period: string;
  netGrowth: number;
  totalReach: number;
  totalViews: number;
  bioClicks: number;
  profileViews: number;
};

function formatNum(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function getFormatLabel(type: string): string {
  if (type === "CAROUSEL_ALBUM") return "Carousel";
  if (type === "VIDEO") return "Video";
  if (type === "REELS") return "Reel";
  return "Immagine";
}

// ── Vertical metric card (left column) ──────────────────
function VerticalMetricCard({ label, value, sub, icon: Icon, accent, bar, barColor, delay = 0 }: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  accent: string;
  bar?: number;
  barColor?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay, duration: 0.38 }}
      className="rounded-2xl border border-border/50 bg-card p-4 flex flex-col gap-2"
    >
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${accent}`}>
          <Icon className="w-3.5 h-3.5" />
        </div>
        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest leading-tight">{label}</span>
      </div>
      <p className="text-2xl font-heading font-black tracking-tight leading-none">{value}</p>
      {sub && <p className="text-[11px] text-muted-foreground leading-snug">{sub}</p>}
      {bar !== undefined && (
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div className={`h-full rounded-full transition-all ${barColor || "bg-primary"}`} style={{ width: `${Math.min(bar, 100)}%` }} />
        </div>
      )}
    </motion.div>
  );
}

export default function StrategyPanel({
  postPerformanceData,
  engagementRate,
  followers,
  period,
  netGrowth,
  totalReach,
  totalViews,
  bioClicks,
  profileViews,
}: StrategyPanelProps) {
  const { language } = useLanguage();
  const it = language !== "en";

  const analysis = useMemo(() => {
    if (!postPerformanceData.length) return null;
    const posts = postPerformanceData;
    const engRate = parseFloat(engagementRate);

    const types: Record<string, { count: number; totalEng: number; totalSaves: number; totalShares: number; totalReach: number }> = {};
    posts.forEach(p => {
      const t = getFormatLabel(p.type);
      if (!types[t]) types[t] = { count: 0, totalEng: 0, totalSaves: 0, totalShares: 0, totalReach: 0 };
      types[t].count++;
      types[t].totalEng += p.engagementRate;
      types[t].totalSaves += p.saves;
      types[t].totalShares += p.shares;
      types[t].totalReach += p.reach;
    });
    const typesSorted = Object.entries(types)
      .map(([name, d]) => ({ name, avgEng: d.totalEng / d.count, count: d.count, avgSaves: d.totalSaves / d.count, avgShares: d.totalShares / d.count }))
      .sort((a, b) => b.avgEng - a.avgEng);

    const bestFormat = typesSorted[0];
    const worstFormat = typesSorted.length > 1 ? typesSorted[typesSorted.length - 1] : null;

    const avgLikes = posts.reduce((s, p) => s + p.likes, 0) / posts.length;
    const avgComments = posts.reduce((s, p) => s + p.comments, 0) / posts.length;
    const avgShares = posts.reduce((s, p) => s + p.shares, 0) / posts.length;
    const avgSaves = posts.reduce((s, p) => s + p.saves, 0) / posts.length;
    const avgReach = posts.reduce((s, p) => s + p.reach, 0) / posts.length;
    const reachRate = followers > 0 ? (avgReach / followers) * 100 : 0;
    const savesRatio = avgLikes > 0 ? (avgSaves / avgLikes) * 100 : 0;
    const top3 = [...posts].sort((a, b) => b.totalInteractions - a.totalInteractions).slice(0, 3);
    const videoPosts = posts.filter(p => p.views > 0);
    const avgRetention = videoPosts.length > 0
      ? videoPosts.reduce((s, p) => s + p.retentionProxy, 0) / videoPosts.length : 0;

    return {
      engRate, bestFormat, worstFormat, typesSorted,
      avgLikes, avgComments, avgShares, avgSaves, avgReach, reachRate,
      top3, savesRatio, avgRetention, videoPosts,
      postsCount: posts.length,
    };
  }, [postPerformanceData, engagementRate, followers]);

  if (!analysis) return null;

  const {
    engRate, bestFormat, worstFormat,
    avgComments, avgShares, avgSaves, reachRate,
    top3, savesRatio, avgRetention, videoPosts, postsCount, avgLikes,
  } = analysis;

  const periodLabel = period === "7d"
    ? (it ? "ultimi 7 giorni" : "last 7 days")
    : (it ? "ultimi 30 giorni" : "last 30 days");

  const periodDays = period === "7d" ? 7 : 30;

  const erQuality = engRate >= 3 ? "great" : engRate >= 1 ? "ok" : "low";
  const erBar = Math.min((engRate / 5) * 100, 100);
  const reachBar = Math.min(reachRate, 100);
  const GrowthIcon = netGrowth > 0 ? TrendingUp : netGrowth < 0 ? TrendingDown : Minus;

  // ── a) Cosa ha funzionato e perché ──
  const whatWorkedItems: string[] = [];
  if (bestFormat) whatWorkedItems.push(it
    ? `${bestFormat.name} è il formato con il miglior ER medio (${bestFormat.avgEng.toFixed(2)}%) su ${bestFormat.count} post — l'algoritmo lo premia perché genera più interazioni per impression.`
    : `${bestFormat.name} has the best avg ER (${bestFormat.avgEng.toFixed(2)}%) across ${bestFormat.count} posts — the algorithm rewards it for higher interactions per impression.`);
  if (savesRatio > 5) whatWorkedItems.push(it
    ? `Rapporto salvataggi/like ${savesRatio.toFixed(1)}% — i contenuti vengono percepiti come risorse utili. I salvataggi sono il segnale più forte per l'algoritmo: significano "ci torno dopo".`
    : `Saves/likes ratio ${savesRatio.toFixed(1)}% — content is seen as genuinely useful. Saves are the strongest algorithm signal: they mean "I'll come back."`);
  if (top3.length > 0) whatWorkedItems.push(it
    ? `Top post "${top3[0].caption.substring(0, 45)}…" con ${top3[0].engagementRate}% ER perché ha combinato formato vincente + hook forte + CTA chiara.`
    : `Top post "${top3[0].caption.substring(0, 45)}…" with ${top3[0].engagementRate}% ER combined winning format + strong hook + clear CTA.`);
  if (erQuality === "great") whatWorkedItems.push(it
    ? `ER globale ${engRate}% — sopra la media (3%). La strategia attuale sta funzionando: continua senza cambiare troppo.`
    : `Overall ER ${engRate}% — above average (3%). Current strategy is working: don't change too much.`);

  // ── b) Cosa non sta funzionando e perché ──
  const notWorkingItems: string[] = [];
  if (erQuality === "low") notWorkingItems.push(it
    ? `ER ${engRate}% è sotto la media (1-3%). I contenuti raggiungono il pubblico ma non generano interazioni. Causa probabile: mancano hook nei primi 3 secondi e CTA nel copy.`
    : `ER ${engRate}% is below average (1-3%). Content reaches the audience but doesn't generate interactions. Likely cause: missing hooks in first 3 seconds and CTAs in copy.`);
  if (worstFormat && worstFormat.name !== bestFormat?.name) notWorkingItems.push(it
    ? `${worstFormat.name} ha un ER medio di solo ${worstFormat.avgEng.toFixed(2)}% — performa ${((1 - worstFormat.avgEng / (bestFormat?.avgEng || 1)) * 100).toFixed(0)}% peggio del formato migliore. L'algoritmo lo penalizza perché genera meno retention.`
    : `${worstFormat.name} has only ${worstFormat.avgEng.toFixed(2)}% avg ER — performs ${((1 - worstFormat.avgEng / (bestFormat?.avgEng || 1)) * 100).toFixed(0)}% worse than the best format. Algorithm penalizes lower retention.`);
  if (avgComments < 5) notWorkingItems.push(it
    ? `Media commenti ${Math.round(avgComments)}/post — troppo bassa. Senza conversazione, l'algoritmo riduce la distribuzione. Mancano domande dirette e posizioni forti nel copy.`
    : `Avg comments ${Math.round(avgComments)}/post — too low. Without conversation, algorithm reduces distribution. Missing direct questions and strong takes in copy.`);
  if (avgShares < 3) notWorkingItems.push(it
    ? `Solo ${Math.round(avgShares)} condivisioni/post — i contenuti non vengono inviati ad altri. Senza condivisioni non c'è viralità. Mancano contenuti "relatable" o controversi.`
    : `Only ${Math.round(avgShares)} shares/post — content isn't being forwarded. No shares = no virality. Missing relatable or controversial content.`);
  if (savesRatio < 5 && postsCount > 0) notWorkingItems.push(it
    ? `Rapporto salvataggi/like solo ${savesRatio.toFixed(1)}% — i contenuti intrattengono ma non vengono percepiti come risorse utili da salvare.`
    : `Saves/likes ratio only ${savesRatio.toFixed(1)}% — content entertains but isn't perceived as useful enough to save.`);
  if (reachRate < 20) notWorkingItems.push(it
    ? `Copertura follower ${reachRate.toFixed(0)}% — sotto il 20% target. Solo ${reachRate.toFixed(0)} follower su 100 vedono i contenuti. Causa: frequenza di pubblicazione bassa o orari sbagliati.`
    : `Follower reach ${reachRate.toFixed(0)}% — below 20% target. Only ${reachRate.toFixed(0)} out of 100 followers see content. Cause: low posting frequency or wrong times.`);
  if (notWorkingItems.length === 0) notWorkingItems.push(it
    ? `Non ci sono criticità evidenti — tutti gli indicatori sono nella media o sopra. Continua a monitorare settimana per settimana.`
    : `No critical issues — all indicators are average or above. Keep monitoring week by week.`);

  // ── c) Cosa devi provare a fare per X giorni ──
  const tryItems: string[] = [];
  const inferredMonthlyPosts = period === "7d" ? postsCount * 4 : postsCount;
  const weeklyTarget = Math.min(Math.max(Math.round(inferredMonthlyPosts / 4), 2), 6);
  tryItems.push(it
    ? `Per i prossimi ${periodDays} giorni pubblica almeno il 60% in formato ${bestFormat?.name || "Reel"} e il restante in formati diversi per testare.`
    : `For the next ${periodDays} days publish at least 60% as ${bestFormat?.name || "Reel"} and the rest in different formats to test.`);
  if (avgComments < 5) tryItems.push(it
    ? `Aggiungi una domanda diretta alla fine di OGNI caption per ${periodDays} giorni. Misura se i commenti medi salgono sopra 5.`
    : `Add a direct question at the end of EVERY caption for ${periodDays} days. Measure if avg comments go above 5.`);
  if (avgShares < 3) tryItems.push(it
    ? `Testa 3 contenuti "virali" (meme di settore, opinioni forti, "tag un amico") in ${periodDays} giorni e confronta le condivisioni.`
    : `Test 3 "viral" pieces (niche memes, hot takes, "tag a friend") in ${periodDays} days and compare shares.`);
  if (videoPosts.length > 0 && avgRetention < 3) tryItems.push(it
    ? `Riscrivi gli hook dei video: i primi 3 secondi devono creare curiosità. Testa per ${periodDays} giorni e punta a retention >5%.`
    : `Rewrite video hooks: first 3 seconds must create curiosity. Test for ${periodDays} days and aim for >5% retention.`);
  tryItems.push(it
    ? `Obiettivo frequenza: ${weeklyTarget} post/settimana per ${periodDays} giorni. La costanza batte la viralità nel lungo termine.`
    : `Frequency goal: ${weeklyTarget} posts/week for ${periodDays} days. Consistency beats virality long-term.`);
  if (savesRatio < 5) tryItems.push(it
    ? `Crea almeno 2 contenuti "salvabili" (checklist, tutorial, template) nei prossimi ${periodDays} giorni.`
    : `Create at least 2 "saveable" pieces (checklists, tutorials, templates) in the next ${periodDays} days.`);

  const accordionSections = [
    {
      value: "worked",
      icon: Trophy,
      accent: "bg-success/15 text-success",
      dotColor: "bg-success",
      title: it ? "Cosa ha funzionato e perché" : "What worked & why",
      items: whatWorkedItems.slice(0, 4),
    },
    {
      value: "not-working",
      icon: AlertTriangle,
      accent: "bg-destructive/15 text-destructive",
      dotColor: "bg-destructive",
      title: it ? "Cosa non sta funzionando e perché" : "What's not working & why",
      items: notWorkingItems.slice(0, 4),
    },
    {
      value: "try",
      icon: Lightbulb,
      accent: "bg-primary/15 text-primary",
      dotColor: "bg-primary",
      title: it ? `Cosa provare per ${periodDays} giorni` : `What to try for ${periodDays} days`,
      items: tryItems.slice(0, 4),
    },
  ];

  return (
    <div className="space-y-3">
      {/* Label */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {it ? "Riepilogo strategico" : "Strategic overview"} — {periodLabel}
        </p>
      </div>

      {/* Main layout: left metrics column + right accordion */}
      <div className="flex flex-col lg:flex-row gap-3">
        {/* LEFT — 4 metric cards stacked */}
        <div className="flex flex-row lg:flex-col gap-3 lg:w-[220px] shrink-0 overflow-x-auto lg:overflow-visible">
          <VerticalMetricCard
            label="Engagement Rate"
            value={`${engRate}%`}
            sub={erQuality === "great" ? (it ? "Sopra la media" : "Above average") : erQuality === "ok" ? (it ? "Nella media" : "Average") : (it ? "Sotto la media" : "Below average")}
            icon={erQuality === "great" ? TrendingUp : erQuality === "ok" ? Minus : TrendingDown}
            accent={erQuality === "great" ? "bg-success/15 text-success" : erQuality === "ok" ? "bg-warning/15 text-warning" : "bg-destructive/15 text-destructive"}
            bar={erBar}
            barColor={erQuality === "great" ? "bg-success" : erQuality === "ok" ? "bg-warning" : "bg-destructive"}
            delay={0}
          />
          <VerticalMetricCard
            label={it ? "Crescita Follower" : "Follower Growth"}
            value={(netGrowth >= 0 ? "+" : "") + netGrowth}
            sub={periodLabel}
            icon={GrowthIcon}
            accent={netGrowth > 0 ? "bg-success/15 text-success" : netGrowth < 0 ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"}
            delay={0.06}
          />
        </div>

        {/* RIGHT — Accordion insights */}
        <div className="flex-1">
          <Accordion type="multiple" className="space-y-2">
            {accordionSections.map((section) => (
              <AccordionItem
                key={section.value}
                value={section.value}
                className="rounded-2xl border border-border/50 bg-card overflow-hidden px-5"
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${section.accent}`}>
                      <section.icon className="w-4 h-4" />
                    </div>
                    <span className="font-heading font-bold text-sm">{section.title}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 pb-2">
                    {section.items.map((item, i) => (
                      <div key={i} className="flex gap-2.5">
                        <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${section.dotColor}`} />
                        <p className="text-[12.5px] text-muted-foreground leading-relaxed">{item}</p>
                      </div>
                    ))}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </div>
  );
}
