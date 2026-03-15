import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Lightbulb, Film, Music, UserPlus, Loader2, Sparkles, Play, ExternalLink, Eye, Coins,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";
import { toast } from "sonner";

type SimilarVideo = {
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
  similar_videos: SimilarVideo[];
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

const fallbackAvatar = (username: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=random&color=fff&bold=true&size=112`;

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

    const { data: result, error: fnError } = await invokeSupabaseFunction("ped-inspiration", {
        recentPosts: recentPosts.slice(0, 25).map((p) => ({
          copy: p.copy,
          hashtags: p.hashtags,
          platform: p.platform,
          tags: p.tags,
          status: p.status,
          approval_status: p.approval_status,
          scheduled_date: p.scheduled_date,
          publication_time: p.publication_time,
          audio: p.audio,
          client_note: p.client_note,
        })),
        platform,
        niche: niche || clientName || "Social media content creator",
        clientName,
        dashboardSnapshot,
        previousSuggestions: previousData
          ? {
              videos: previousData.similar_videos?.map((v) => v.title).filter(Boolean),
              audio: previousData.popular_audio?.map((a) => `${a.name} ${a.artist}`.trim()).filter(Boolean),
              accounts: previousData.suggested_accounts?.map((a) => a.username).filter(Boolean),
            }
          : null,
        language,
    });

    if (fnError) throw fnError;
    return result as InspirationData;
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

  const handleView = () => {
    if (data) setShowResults(!showResults);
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

  const renderAccountCard = (acc: SuggestedAccount, index: number, prefix: string) => {
    const isIG = acc.platform === "instagram";
    const link = isIG
      ? `https://www.instagram.com/${acc.username}/`
      : `https://www.tiktok.com/@${acc.username}`;

    return (
      <motion.div
        key={`${prefix}-${index}`}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: index * 0.06 }}
        className="shrink-0 w-[200px] rounded-3xl bg-card border border-border overflow-hidden flex flex-col"
      >
        {/* Large profile image */}
        <div className="w-full aspect-[4/5] bg-muted overflow-hidden rounded-t-2xl m-2 mb-0" style={{ width: "calc(100% - 16px)" }}>
          <img
            src={acc.avatar_url || fallbackAvatar(acc.username)}
            alt={acc.username}
            className="w-full h-full object-cover rounded-2xl"
            onError={(e) => {
              (e.target as HTMLImageElement).src = fallbackAvatar(acc.username);
            }}
          />
        </div>

        {/* Info section */}
        <div className="px-3 pt-3 pb-3 flex flex-col flex-1">
          <div className="mb-2">
            <p className="text-sm font-semibold truncate">@{acc.username}</p>
            <p className="text-xs text-muted-foreground line-clamp-2 leading-snug mt-1">
              {acc.niche}
            </p>
          </div>

          {/* Spacer to push followers + button to bottom */}
          <div className="mt-auto flex flex-col gap-2">
            {/* Followers - fixed at bottom, blue */}
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <UserPlus className="w-3.5 h-3.5" />
              {acc.followers_range}
            </div>

            {/* Visit button */}
            <button
              type="button"
              onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}
              className="flex items-center justify-center w-full py-1.5 rounded-full border border-border text-xs font-medium hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors"
            >
              {t("ped.insp_visit")}
            </button>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-3">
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

      {/* View toggle when data exists but hidden */}
      {data && !showResults && !loading && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleView}
          className="w-full gap-2 text-xs text-muted-foreground"
        >
          <Eye className="w-3 h-3" />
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
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleRefresh}
                        disabled={loading}
                        className="text-xs h-7 gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        {t("ped.inspiration_refresh")}
                        <span className="text-muted-foreground">({CREDIT_COSTS.ped_inspiration} cr)</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowResults(false)}
                        className="text-xs h-7"
                      >
                        {t("close")}
                      </Button>
                    </div>
                  </div>

                  <Tabs defaultValue="videos" className="w-full">
                    <TabsList className="w-full grid grid-cols-3 h-9">
                      <TabsTrigger value="videos" className="text-xs gap-1">
                        <Film className="w-3 h-3" /> {t("ped.insp_videos")}
                      </TabsTrigger>
                      <TabsTrigger value="audio" className="text-xs gap-1">
                        <Music className="w-3 h-3" /> {t("ped.insp_audio")}
                      </TabsTrigger>
                      <TabsTrigger value="accounts" className="text-xs gap-1">
                        <UserPlus className="w-3 h-3" /> {t("ped.insp_accounts")}
                      </TabsTrigger>
                    </TabsList>

                    {/* Videos tab */}
                    <TabsContent value="videos" className="mt-3 space-y-2">
                      {data.similar_videos?.map((v, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.05 }}
                        >
                          <Card className="p-3 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium leading-tight">{v.title}</p>
                              <Badge variant="secondary" className="text-[10px] shrink-0">
                                {v.format}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{v.description}</p>
                            <div className="flex items-center gap-1.5 pt-1">
                              <Play className="w-3 h-3 text-primary" />
                              <p className="text-xs text-primary font-medium italic">"{v.hook}"</p>
                            </div>
                          </Card>
                        </motion.div>
                      ))}
                    </TabsContent>

                    {/* Audio tab - with album artwork */}
                    <TabsContent value="audio" className="mt-3">
                      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                        {data.popular_audio?.map((a, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.06 }}
                            className="shrink-0 w-[150px] rounded-2xl border border-border bg-card overflow-hidden group cursor-pointer"
                            onClick={() => setSelectedAudio(a)}
                          >
                            <div className="w-full aspect-square bg-muted relative overflow-hidden">
                              {a.artwork_url ? (
                                <img
                                  src={a.artwork_url}
                                  alt={`${a.name} - ${a.artist}`}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).style.display = "none";
                                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove("hidden");
                                  }}
                                />
                              ) : null}
                              <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5 ${a.artwork_url ? "hidden" : ""}`}>
                                <Music className="w-8 h-8 text-primary/40" />
                              </div>
                            </div>
                            <div className="p-2.5 space-y-1">
                              <p className="text-xs font-semibold truncate">{a.name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{a.artist}</p>
                              <p className="text-[10px] text-primary font-medium mt-1 group-hover:underline">
                                {t("ped.insp_read_more")}
                              </p>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </TabsContent>

                    {/* Accounts tab */}
                    <TabsContent value="accounts" className="mt-3 space-y-4">
                      {/* Instagram */}
                      {data.suggested_accounts?.filter(a => a.platform === "instagram").length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs gap-1 border-pink-400/50 text-pink-500">
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                              Instagram
                            </Badge>
                          </div>
                          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                            {data.suggested_accounts.filter(a => a.platform === "instagram").map((acc, i) =>
                              renderAccountCard(acc, i, "ig")
                            )}
                          </div>
                        </div>
                      )}

                      {/* TikTok */}
                      {data.suggested_accounts?.filter(a => a.platform === "tiktok").length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs gap-1 border-foreground/30 text-foreground">
                              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z"/></svg>
                              TikTok
                            </Badge>
                          </div>
                          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                            {data.suggested_accounts.filter(a => a.platform === "tiktok").map((acc, i) =>
                              renderAccountCard(acc, i, "tt")
                            )}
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
              {/* Artwork header */}
              <div className="w-full aspect-square bg-muted relative overflow-hidden">
                {selectedAudio.artwork_url ? (
                  <img
                    src={selectedAudio.artwork_url}
                    alt={`${selectedAudio.name} - ${selectedAudio.artist}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-primary/5">
                    <Music className="w-16 h-16 text-primary/30" />
                  </div>
                )}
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
