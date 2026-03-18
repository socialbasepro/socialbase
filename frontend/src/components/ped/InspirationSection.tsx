import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Lightbulb, Music, UserPlus, Loader2, Sparkles, ExternalLink, Coins,
  ChevronLeft, ChevronRight, ArrowUpRight, Zap, TrendingUp,
} from "lucide-react";
import { invokeSupabaseFunction, callBackendApi } from "@/lib/supabaseProxy";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";
import { toast } from "sonner";

type PostIdea = {
  title: string;
  description: string;
  format: string;
  hook: string;
};

type PopularAudio = {
  name: string;
  artist: string;
  trend_description: string;
  best_for: string;
  artwork_url?: string | null;
};

type SuggestedAccount = {
  username: string;
  platform: "instagram" | "tiktok";
  niche: string;
  why_follow: string;
  followers_range: string;
  avatar_url?: string | null;
};

type InspirationData = {
  similar_videos: PostIdea[];
  popular_audio: PopularAudio[];
  suggested_accounts: SuggestedAccount[];
};

type RecentPost = {
  copy: string | null;
  hashtags: string[] | null;
  platform: string;
  tags?: string[] | null;
  status?: string | null;
  approval_status?: string | null;
  scheduled_date?: string | null;
  publication_time?: string | null;
  audio?: string | null;
  client_note?: string | null;
};

interface InspirationSectionProps {
  recentPosts: RecentPost[];
  platform?: string;
  clientName?: string;
}

const AUDIO_GRADIENTS = [
  "from-violet-600 to-fuchsia-500",
  "from-cyan-500 to-blue-600",
  "from-orange-500 to-rose-500",
  "from-emerald-500 to-teal-600",
  "from-pink-500 to-purple-600",
  "from-amber-400 to-orange-600",
];

const cleanUsername = (username: string): string => {
  return username
    .trim()
    .replace(/^@/, "")
    .replace(/\s+/g, "")
    .split("/").pop() || username;
};

const getProfileLink = (username: string, platform: "instagram" | "tiktok"): string => {
  const clean = cleanUsername(username);
  return platform === "instagram"
    ? `https://www.instagram.com/${clean}/`
    : `https://www.tiktok.com/@${clean}`;
};

const buildDashboardSnapshot = (posts: RecentPost[]) => {
  const platformCounts: Record<string, number> = {};
  const hashtagCounts: Record<string, number> = {};
  for (const post of posts) {
    const p = (post.platform || "unknown").toLowerCase();
    platformCounts[p] = (platformCounts[p] || 0) + 1;
    for (const h of post.hashtags || []) {
      const clean = h.trim().replace(/^#/, "").toLowerCase();
      if (!clean) continue;
      hashtagCounts[clean] = (hashtagCounts[clean] || 0) + 1;
    }
  }
  return {
    total_posts: posts.length,
    platforms: platformCounts,
    top_hashtags: Object.entries(hashtagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, count]) => ({ tag: `#${tag}`, count })),
    latest_posts: posts.slice(0, 8).map((post) => ({
      copy: post.copy,
      hashtags: post.hashtags,
      platform: post.platform,
      tags: post.tags,
      status: post.status,
      approval_status: post.approval_status,
      scheduled_date: post.scheduled_date,
      publication_time: post.publication_time,
      audio: post.audio,
      client_note: post.client_note,
    })),
  };
};

function AvatarWithFallback({ username, platform, className }: { username: string; platform: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const clean = cleanUsername(username);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await callBackendApi<{ avatar?: string }>("/api/profile-preview", {
          username: clean,
          platform,
        });
        if (!cancelled && data?.avatar) {
          setSrc(data.avatar);
        }
      } catch {
        // fallback silently
      }
    })();
    return () => { cancelled = true; };
  }, [clean, platform]);

  const fallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(clean)}&background=random&color=fff&bold=true&size=112`;

  if (failed || !src) {
    return (
      <div className={`bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center ${className || ""}`}>
        {src === null && !failed ? (
          <div className="w-6 h-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        ) : (
          <img src={fallbackUrl} alt={clean} className="w-full h-full object-cover" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={clean}
      className={`object-cover ${className || ""}`}
      onError={() => setFailed(true)}
    />
  );
}

function AudioCarousel({ items, onSelect, t }: { items: PopularAudio[]; onSelect: (a: PopularAudio) => void; t: (k: string) => string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const scroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir === "left" ? -200 : 200, behavior: "smooth" });
  };

  return (
    <div className="relative group">
      <button
        onClick={() => scroll("left")}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur border border-border/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg -ml-2"
        data-testid="audio-scroll-left"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <div ref={scrollRef} className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide scroll-smooth">
        {items.map((a, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.07 }}
            className="shrink-0 w-[160px] cursor-pointer group/card"
            onClick={() => onSelect(a)}
            data-testid={`audio-card-${i}`}
          >
            <div className={`w-full aspect-square rounded-2xl bg-gradient-to-br ${AUDIO_GRADIENTS[i % AUDIO_GRADIENTS.length]} relative overflow-hidden shadow-lg group-hover/card:shadow-xl transition-shadow`}>
              {/* Vinyl circle overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-[70%] h-[70%] rounded-full border-[3px] border-white/10 flex items-center justify-center">
                  <div className="w-[30%] h-[30%] rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                    <Music className="w-4 h-4 text-white/80" />
                  </div>
                </div>
              </div>
              {/* Decorative lines */}
              <div className="absolute inset-0 flex items-center justify-center opacity-10">
                {[40, 50, 60].map(size => (
                  <div key={size} className="absolute rounded-full border border-white" style={{ width: `${size}%`, height: `${size}%` }} />
                ))}
              </div>
              {/* Trending badge */}
              <div className="absolute top-2 right-2">
                <div className="px-1.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm flex items-center gap-0.5">
                  <TrendingUp className="w-2.5 h-2.5 text-white" />
                  <span className="text-[9px] font-bold text-white">TREND</span>
                </div>
              </div>
            </div>
            <div className="mt-2.5 px-0.5">
              <p className="text-xs font-semibold truncate">{a.name}</p>
              <p className="text-[11px] text-muted-foreground truncate">{a.artist}</p>
            </div>
          </motion.div>
        ))}
      </div>
      <button
        onClick={() => scroll("right")}
        className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-background/80 backdrop-blur border border-border/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg -mr-2"
        data-testid="audio-scroll-right"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function InspirationSection({ recentPosts, platform = "instagram", clientName }: InspirationSectionProps) {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<InspirationData | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedAudio, setSelectedAudio] = useState<PopularAudio | null>(null);

  const callAI = async (previousData?: InspirationData | null) => {
    const niche = recentPosts
      .slice(0, 12)
      .map((p) => [p.copy, p.client_note, (p.hashtags || []).join(" "), (p.tags || []).join(" ")].filter(Boolean).join(" "))
      .filter(Boolean)
      .join(" | ");

    const dashboardSnapshot = buildDashboardSnapshot(recentPosts);
    const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";

    const resp = await fetch(`${BACKEND_URL}/api/ai/ped-inspiration`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        posts: recentPosts.slice(0, 25).map((p) => ({
          caption: p.copy,
          hashtags: p.hashtags,
          platform: p.platform,
          likes: 0,
          comments: 0,
        })),
        niche: niche || clientName || "Social media content creator",
        accountName: clientName,
        dashboardSnapshot,
      }),
    });

    if (!resp.ok) throw new Error("Errore nella generazione delle ispirazioni");
    const result = await resp.json();
    const aiData = result?.data || {};

    // Map Claude response to InspirationData format
    return {
      similar_videos: (aiData.postIdeas || []).map((idea: any, i: number) => ({
        number: idea.number || i + 1,
        title: idea.title,
        hook: idea.hook,
        description: idea.description,
        format: idea.format,
        hashtags: idea.hashtags,
      })),
      popular_audio: (aiData.popularAudios || []).map((a: any) => ({
        name: a.title,
        artist: a.artist,
        genre: a.genre,
        why: a.why,
        color: a.color || "#6366f1",
      })),
      suggested_accounts: (aiData.suggestedAccounts || []).map((a: any) => ({
        username: a.username,
        display_name: a.display_name,
        niche: a.niche,
        why_follow: a.why_follow,
        avatar_url: `https://ui-avatars.com/api/?name=${encodeURIComponent(a.display_name || a.username)}&background=random&color=fff&size=128`,
        profile_url: `https://www.instagram.com/${a.username}/`,
        platform: a.platform || "instagram",
      })),
    } as InspirationData;
  };

  const handleGenerate = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    setShowResults(false);

    const ok = await deductCredits(user.id, "ped_inspiration");
    if (!ok) {
      toast.error(t("ped.inspiration_no_credits"));
      setLoading(false);
      return;
    }

    try {
      const result = await callAI(null);
      setData(result);
      setShowResults(true);
    } catch (e: any) {
      setError(e.message || "Error");
    }
    setLoading(false);
  };

  const handleRefresh = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const ok = await deductCredits(user.id, "ped_inspiration");
    if (!ok) {
      toast.error(t("ped.inspiration_no_credits"));
      setLoading(false);
      return;
    }

    try {
      const result = await callAI(data);
      setData(result);
      setShowResults(true);
    } catch (e: any) {
      setError(e.message || "Error");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-3" data-testid="inspiration-section">
      {/* CTA Card */}
      {!showResults && !loading && (
        <Card className="p-5 border-primary/20 bg-primary/5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Lightbulb className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-heading font-semibold text-sm">{t("ped.inspiration")}</h3>
                <p className="text-xs text-muted-foreground">{t("ped.inspiration_desc")}</p>
              </div>
            </div>
            <Button
              onClick={handleGenerate}
              disabled={loading}
              className="gap-2 shrink-0"
              data-testid="inspiration-generate-btn"
            >
              <Sparkles className="w-4 h-4" />
              {t("generate")}
              <Badge variant="secondary" className="text-[10px] gap-1 bg-background/20 text-primary-foreground border-0">
                <Coins className="w-3 h-3" />
                {CREDIT_COSTS.ped_inspiration}
              </Badge>
            </Button>
          </div>
        </Card>
      )}

      {/* View toggle */}
      {data && !showResults && !loading && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowResults(true)}
          className="w-full gap-2 text-xs text-muted-foreground"
          data-testid="show-previous-btn"
        >
          {t("ped.inspiration_view_previous")}
        </Button>
      )}

      {/* Results */}
      <AnimatePresence>
        {(showResults || loading || error) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <Card className="p-4 border-primary/20">
              {loading ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t("ped.inspiration_loading")}
                  </div>
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-20 w-full rounded-lg" />
                    ))}
                  </div>
                </div>
              ) : error ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-sm text-destructive">{error}</p>
                  <Button variant="outline" size="sm" onClick={handleGenerate}>
                    {t("retry")}
                  </Button>
                </div>
              ) : data && showResults ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-heading font-semibold text-sm flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary" />
                      {t("ped.inspiration")}
                    </h3>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={handleRefresh} disabled={loading} className="text-xs h-7 gap-1" data-testid="refresh-btn">
                        <Sparkles className="w-3 h-3" />
                        {t("ped.inspiration_refresh")}
                        <span className="text-muted-foreground">({CREDIT_COSTS.ped_inspiration} cr)</span>
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setShowResults(false)} className="text-xs h-7" data-testid="close-inspiration-btn">
                        {t("close")}
                      </Button>
                    </div>
                  </div>

                  <Tabs defaultValue="ideas" className="w-full">
                    <TabsList className="w-full grid grid-cols-3 h-9">
                      <TabsTrigger value="ideas" className="text-xs gap-1.5" data-testid="tab-ideas">
                        <Zap className="w-3 h-3" /> {t("ped.insp_videos")}
                      </TabsTrigger>
                      <TabsTrigger value="audio" className="text-xs gap-1.5" data-testid="tab-audio">
                        <Music className="w-3 h-3" /> {t("ped.insp_audio")}
                      </TabsTrigger>
                      <TabsTrigger value="accounts" className="text-xs gap-1.5" data-testid="tab-accounts">
                        <UserPlus className="w-3 h-3" /> {t("ped.insp_accounts")}
                      </TabsTrigger>
                    </TabsList>

                    {/* ── Tab 1: Idee di Post ── */}
                    <TabsContent value="ideas" className="mt-3 space-y-2.5">
                      {data.similar_videos?.map((idea, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.06 }}
                          data-testid={`post-idea-${i}`}
                        >
                          <div className="rounded-xl border border-border/60 bg-card p-4 space-y-2.5 hover:border-primary/30 transition-colors">
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                                <span className="text-sm font-bold text-primary">{i + 1}</span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="text-sm font-semibold leading-tight">{idea.title}</h4>
                                  <Badge variant="outline" className="text-[10px] shrink-0 border-primary/30 text-primary">
                                    {idea.format}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{idea.description}</p>
                              </div>
                            </div>
                            {idea.hook && (
                              <div className="ml-11 flex items-start gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/10">
                                <Zap className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                                <p className="text-xs text-primary font-medium italic leading-relaxed">"{idea.hook}"</p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </TabsContent>

                    {/* ── Tab 2: Audio Popolari ── */}
                    <TabsContent value="audio" className="mt-3">
                      {data.popular_audio && data.popular_audio.length > 0 ? (
                        <AudioCarousel
                          items={data.popular_audio}
                          onSelect={setSelectedAudio}
                          t={t}
                        />
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-6">Nessun audio suggerito</p>
                      )}
                    </TabsContent>

                    {/* ── Tab 3: Account Suggeriti ── */}
                    <TabsContent value="accounts" className="mt-3 space-y-4">
                      {/* Instagram accounts */}
                      {data.suggested_accounts?.filter(a => a.platform === "instagram").length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs gap-1.5 border-pink-400/40 text-pink-400">
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" /></svg>
                              Instagram
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {data.suggested_accounts.filter(a => a.platform === "instagram").map((acc, i) => (
                              <AccountCard key={`ig-${i}`} account={acc} index={i} t={t} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* TikTok accounts */}
                      {data.suggested_accounts?.filter(a => a.platform === "tiktok").length > 0 && (
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs gap-1.5 border-foreground/30 text-foreground">
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" /></svg>
                              TikTok
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {data.suggested_accounts.filter(a => a.platform === "tiktok").map((acc, i) => (
                              <AccountCard key={`tt-${i}`} account={acc} index={i} t={t} />
                            ))}
                          </div>
                        </div>
                      )}
                    </TabsContent>
                  </Tabs>
                </div>
              ) : null}
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Audio detail dialog */}
      <Dialog open={!!selectedAudio} onOpenChange={(open) => !open && setSelectedAudio(null)}>
        <DialogContent className="sm:max-w-sm p-0 overflow-hidden rounded-2xl">
          {selectedAudio && (
            <div>
              {/* Gradient header */}
              <div className={`w-full aspect-[3/2] bg-gradient-to-br ${AUDIO_GRADIENTS[0]} relative overflow-hidden flex items-center justify-center`}>
                <div className="w-24 h-24 rounded-full border-4 border-white/15 flex items-center justify-center backdrop-blur-sm bg-white/5">
                  <Music className="w-10 h-10 text-white/80" />
                </div>
                <div className="absolute inset-0 flex items-center justify-center opacity-10">
                  {[50, 65, 80].map(size => (
                    <div key={size} className="absolute rounded-full border border-white" style={{ width: `${size}%`, height: `${size}%` }} />
                  ))}
                </div>
              </div>
              {/* Info */}
              <div className="p-5 space-y-3">
                <div>
                  <h3 className="font-heading font-bold text-lg">{selectedAudio.name}</h3>
                  <p className="text-sm text-muted-foreground">{selectedAudio.artist}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">{t("ped.insp_best_for")}</p>
                  <p className="text-sm leading-relaxed">{selectedAudio.best_for}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">{t("ped.insp_how_used")}</p>
                  <p className="text-sm leading-relaxed">{selectedAudio.trend_description}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountCard({ account, index, t }: { account: SuggestedAccount; index: number; t: (k: string) => string }) {
  const link = getProfileLink(account.username, account.platform);
  const clean = cleanUsername(account.username);

  const handleVisit = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.open(link, "_blank", "noopener,noreferrer");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
      className="rounded-xl border border-border/60 bg-card overflow-hidden hover:border-primary/30 transition-colors group"
      data-testid={`account-card-${account.platform}-${index}`}
    >
      {/* Avatar */}
      <div className="w-full aspect-square overflow-hidden bg-muted">
        <AvatarWithFallback
          username={account.username}
          platform={account.platform}
          className="w-full h-full"
        />
      </div>

      {/* Info */}
      <div className="p-3 space-y-2">
        <div>
          <p className="text-sm font-semibold truncate">@{clean}</p>
          <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug mt-0.5">{account.niche}</p>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-medium text-primary/80">
          <UserPlus className="w-3 h-3" />
          {account.followers_range}
        </div>

        <button
          type="button"
          onClick={handleVisit}
          className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium hover:bg-primary hover:text-primary-foreground transition-colors"
          data-testid={`visit-${account.platform}-${index}`}
        >
          <ExternalLink className="w-3 h-3" />
          {t("ped.insp_visit")}
        </button>
      </div>
    </motion.div>
  );
}
