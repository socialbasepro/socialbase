import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Trash2, Loader2, RefreshCw, Trophy, ExternalLink,
  Heart, MessageCircle, Share2, Play, TrendingUp,
  Zap, X, Crown, Medal, Award, BarChart3, Link2,
  Users, Eye,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type CompetitorProfile = {
  id: string;
  client_id: string;
  username: string;
  platform: string;
  display_name: string;
  avatar_url: string | null;
  followers: string | null;
  following?: string | null;
  likes?: string | null;
  posts?: string | null;
  bio?: string | null;
  verified?: boolean;
  profile_link?: string;
};

type RankedContent = {
  rank: number;
  profile_id: string;
  username: string;
  platform: string;
  display_name: string;
  avatar_url: string | null;
  id: string;
  description: string;
  plays: number;
  likes: number;
  comments: number;
  shares: number;
  engagement: number;
  url: string;
  estimated?: boolean;
  profile_metrics?: {
    followers: number;
    total_likes: number;
    avg_likes_per_video: number;
    engagement_rate: number;
    bio?: string;
  };
  refreshed_at?: string;
};

const PLATFORM_COLORS = {
  tiktok: { border: "border-white/20", bg: "bg-white/5", accent: "text-white", badge: "bg-white/10 text-white" },
  instagram: { border: "border-pink-500/30", bg: "bg-pink-500/5", accent: "text-pink-400", badge: "bg-pink-500/10 text-pink-300" },
};

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("it-IT");
}

function PlatformIcon({ platform, className }: { platform: string; className?: string }) {
  if (platform === "tiktok") {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function ProfileAvatar({ src, username, size = "md" }: { src: string | null; username: string; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const sizeClasses = { sm: "w-8 h-8", md: "w-12 h-12", lg: "w-16 h-16" };
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=random&color=fff&bold=true&size=128`;

  return (
    <img
      src={failed || !src ? fallback : src}
      alt={username}
      className={cn(sizeClasses[size], "rounded-full object-cover border-2 border-border/30")}
      onError={() => setFailed(true)}
    />
  );
}

/* ─── PROFILE CARD (for ANALIZZA tab) ─── */
function ProfileCard({ profile, onDelete }: { profile: CompetitorProfile; onDelete: (id: string) => void }) {
  const colors = PLATFORM_COLORS[profile.platform as keyof typeof PLATFORM_COLORS] || PLATFORM_COLORS.tiktok;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      layout
    >
      <Card className={cn("p-4 border transition-all hover:shadow-lg", colors.border)} data-testid={`profile-card-${profile.id}`}>
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <ProfileAvatar src={profile.avatar_url} username={profile.username} size="lg" />

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm truncate">{profile.display_name}</h3>
              {profile.verified && (
                <Badge variant="outline" className="text-[9px] px-1 py-0 border-blue-400/50 text-blue-400">Verificato</Badge>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <PlatformIcon platform={profile.platform} className={cn("w-3.5 h-3.5", colors.accent)} />
              <span className="text-xs text-muted-foreground">@{profile.username}</span>
            </div>

            {/* Stats row */}
            <div className="flex items-center gap-4 mt-3">
              {profile.followers && (
                <div className="text-center">
                  <p className="text-sm font-bold">{profile.followers}</p>
                  <p className="text-[10px] text-muted-foreground">Follower</p>
                </div>
              )}
              {profile.likes && (
                <div className="text-center">
                  <p className="text-sm font-bold">{profile.likes}</p>
                  <p className="text-[10px] text-muted-foreground">Like totali</p>
                </div>
              )}
              {profile.posts && (
                <div className="text-center">
                  <p className="text-sm font-bold">{profile.posts}</p>
                  <p className="text-[10px] text-muted-foreground">Post</p>
                </div>
              )}
            </div>

            {profile.bio && (
              <p className="text-xs text-muted-foreground mt-2 line-clamp-2 italic">"{profile.bio}"</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => window.open(profile.profile_link || `https://www.${profile.platform}.com/@${profile.username}`, "_blank")}
              data-testid={`visit-profile-${profile.id}`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(profile.id)}
              data-testid={`delete-profile-${profile.id}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

/* ─── RANKING ROW ─── */
function RankingRow({ item, index, onClick }: { item: RankedContent; index: number; onClick: () => void }) {
  const isTop3 = item.rank <= 3;
  const rankIcons = { 1: Crown, 2: Medal, 3: Award };
  const rankColors = {
    1: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    2: "text-slate-300 bg-slate-400/10 border-slate-400/20",
    3: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  };
  const RankIcon = isTop3 ? rankIcons[item.rank as 1 | 2 | 3] : null;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      data-testid={`rank-row-${item.rank}`}
    >
      <div
        className={cn(
          "flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all hover:shadow-md",
          isTop3
            ? `${rankColors[item.rank as 1 | 2 | 3]} bg-gradient-to-r from-transparent`
            : "border-border/30 hover:border-border/60 bg-card"
        )}
        onClick={onClick}
      >
        {/* Rank */}
        <div className={cn(
          "w-9 h-9 rounded-lg flex items-center justify-center shrink-0 font-bold",
          isTop3 ? rankColors[item.rank as 1 | 2 | 3] : "bg-muted/40 text-muted-foreground"
        )}>
          {RankIcon ? <RankIcon className="w-4.5 h-4.5" /> : <span className="text-xs">{item.rank}</span>}
        </div>

        {/* Avatar */}
        <ProfileAvatar src={item.avatar_url} username={item.username} size="sm" />

        {/* Content info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium opacity-70">@{item.username}</span>
            <PlatformIcon platform={item.platform} className="w-3 h-3 opacity-50" />
          </div>
          <p className="text-sm font-medium line-clamp-1 mt-0.5">{item.description || `Contenuto di @${item.username}`}</p>
        </div>

        {/* Metrics bar */}
        <div className="hidden md:flex items-center gap-3 text-xs text-muted-foreground shrink-0">
          {item.plays > 0 && (
            <div className="flex items-center gap-1" title="Views">
              <Eye className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-semibold text-foreground/80">{formatK(item.plays)}</span>
            </div>
          )}
          <div className="flex items-center gap-1" title="Likes">
            <Heart className="w-3.5 h-3.5 text-rose-400" />
            <span className="font-semibold text-foreground/80">{formatK(item.likes)}</span>
          </div>
          <div className="flex items-center gap-1" title="Commenti">
            <MessageCircle className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-semibold text-foreground/80">{formatK(item.comments)}</span>
          </div>
          {item.shares > 0 && (
            <div className="flex items-center gap-1" title="Condivisioni">
              <Share2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-semibold text-foreground/80">{formatK(item.shares)}</span>
            </div>
          )}
        </div>

        {/* Engagement total */}
        <div className="flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-lg bg-primary/10">
          <TrendingUp className="w-3.5 h-3.5 text-primary" />
          <span className="font-bold text-sm text-primary">{formatK(item.engagement)}</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-primary"
            onClick={(e) => {
              e.stopPropagation();
              const existing = JSON.parse(sessionStorage.getItem("competitor_insights") || "[]");
              if (!existing.find((c: any) => c.url === item.url)) {
                existing.push({
                  url: item.url, description: item.description, username: item.username,
                  platform: item.platform, rank: item.rank, engagement: item.engagement,
                  likes: item.likes, plays: item.plays,
                });
                sessionStorage.setItem("competitor_insights", JSON.stringify(existing));
              }
            }}
            title="Aggiungi al Builder"
            data-testid={`builder-btn-${item.rank}`}
          >
            <Zap className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={(e) => { e.stopPropagation(); window.open(item.url, "_blank", "noopener,noreferrer"); }}
            data-testid={`link-btn-${item.rank}`}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/* ─── MAIN PAGE ─── */
export default function Competitors() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();

  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [ranking, setRanking] = useState<RankedContent[]>([]);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingProfile, setAddingProfile] = useState(false);

  const [linkInput, setLinkInput] = useState("");
  const [followersInput, setFollowersInput] = useState("");
  const [mainTab, setMainTab] = useState("analizza");
  const [platformFilter, setPlatformFilter] = useState("all");

  // AI Analysis dialog
  const [selectedContent, setSelectedContent] = useState<RankedContent | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const clientId = selectedClient?.id;

  const loadData = useCallback(async () => {
    if (!clientId) { setProfiles([]); setRanking([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [profs, rank] = await Promise.all([
        callBackendApi<CompetitorProfile[]>(`/api/competitors/profiles/list/${clientId}`, {}),
        callBackendApi<{ ranking: RankedContent[]; refreshed_at: string | null }>(`/api/competitors/ranking/${clientId}`, {}),
      ]);
      setProfiles(profs || []);
      setRanking(rank?.ranking || []);
      setRefreshedAt(rank?.refreshed_at || null);
    } catch {
      // first load
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { loadData(); }, [loadData]);

  const detectPlatform = (link: string): string | null => {
    if (link.includes("tiktok.com")) return "tiktok";
    if (link.includes("instagram.com")) return "instagram";
    return null;
  };

  const handleAddProfile = async () => {
    if (!clientId || !linkInput.trim()) return;
    const platform = detectPlatform(linkInput);
    if (!platform) {
      toast({ title: "Link non valido", description: "Inserisci un link di TikTok o Instagram", variant: "destructive" });
      return;
    }
    setAddingProfile(true);
    try {
      await callBackendApi("/api/competitors/profiles", {
        client_id: clientId,
        profile_link: linkInput.trim(),
        followers_manual: platform === "instagram" && followersInput ? followersInput.trim() : null,
      });
      setLinkInput("");
      setFollowersInput("");
      toast({ title: "Profilo aggiunto!" });
      await loadData();
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setAddingProfile(false);
  };

  const handleDelete = async (profileId: string) => {
    try {
      await callBackendApi(`/api/competitors/profiles/delete/${profileId}`, {});
      toast({ title: "Profilo rimosso" });
      await loadData();
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
  };

  const handleRefresh = async () => {
    if (!clientId) return;
    setRefreshing(true);
    try {
      const result = await callBackendApi<{ ranking: RankedContent[]; total: number }>(`/api/competitors/refresh/${clientId}`, {});
      setRanking(result?.ranking || []);
      setRefreshedAt(new Date().toISOString());
      toast({ title: `Classifica aggiornata! ${result?.total || 0} contenuti analizzati.` });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setRefreshing(false);
  };

  const handleAnalyze = async (content: RankedContent) => {
    setSelectedContent(content);
    setAnalysis(null);
    setAnalyzing(true);
    try {
      const result = await callBackendApi<{ analysis: string }>("/api/competitors/explain", {
        content_title: content.description || `Contenuto di @${content.username}`,
        content_description: content.description,
        metrics: { plays: content.plays, likes: content.likes, comments: content.comments, shares: content.shares, engagement: content.engagement },
        rank: content.rank,
        platform: content.platform,
        niche: selectedClient?.name || "",
      });
      setAnalysis(result?.analysis || "Analisi non disponibile");
    } catch {
      setAnalysis("Impossibile generare l'analisi. Riprova.");
    }
    setAnalyzing(false);
  };

  // Filter by platform
  const filteredProfiles = platformFilter === "all" ? profiles : profiles.filter(p => p.platform === platformFilter);
  const filteredRanking = platformFilter === "all" ? ranking : ranking.filter(r => r.platform === platformFilter);

  // Re-rank after filtering
  const reRankedItems = filteredRanking.map((item, i) => ({ ...item, rank: i + 1 }));

  if (!selectedClient) {
    return (
      <div className="max-w-4xl mx-auto flex items-center justify-center py-20">
        <Card className="p-8 text-center space-y-3 border-dashed">
          <Trophy className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-muted-foreground">Seleziona un brand per analizzare i competitor</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5" data-testid="competitors-page">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold flex items-center gap-3" data-testid="competitors-title">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-primary" />
            </div>
            Competitors
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Analizza i tuoi competitor e scopri i loro contenuti migliori
          </p>
        </div>
      </div>

      {/* Add Profile Input */}
      <Card className="p-4 border-primary/20">
        <div className="flex items-center gap-2 mb-2">
          <Link2 className="w-4 h-4 text-primary" />
          <span className="text-sm font-medium">Aggiungi un profilo competitor</span>
        </div>
        <div className="flex gap-2">
          <Input
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Incolla il link del profilo (es: https://www.tiktok.com/@username)"
            className="flex-1"
            data-testid="link-input"
            onKeyDown={(e) => e.key === "Enter" && handleAddProfile()}
          />
          <Button
            onClick={handleAddProfile}
            disabled={addingProfile || !linkInput.trim()}
            className="gap-2 shrink-0"
            data-testid="connect-btn"
          >
            {addingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Connetti
          </Button>
        </div>
        {linkInput && !detectPlatform(linkInput) && linkInput.length > 5 && (
          <p className="text-xs text-destructive mt-1.5">Inserisci un link valido di TikTok o Instagram</p>
        )}
        {linkInput && detectPlatform(linkInput) && (
          <div className="flex items-center gap-1.5 mt-1.5">
            <PlatformIcon platform={detectPlatform(linkInput)!} className={cn("w-3.5 h-3.5", detectPlatform(linkInput) === "tiktok" ? "text-white" : "text-pink-400")} />
            <span className="text-xs text-muted-foreground">
              {detectPlatform(linkInput) === "tiktok" ? "TikTok" : "Instagram"} rilevato automaticamente
            </span>
          </div>
        )}
        {linkInput && detectPlatform(linkInput) === "instagram" && (
          <div className="mt-2 flex items-center gap-2">
            <Users className="w-4 h-4 text-pink-400 shrink-0" />
            <Input
              value={followersInput}
              onChange={(e) => setFollowersInput(e.target.value)}
              placeholder="Numero follower (es: 650M, 12.5K, 50000)"
              className="flex-1 h-9 text-sm"
              data-testid="followers-input"
            />
            <span className="text-[10px] text-muted-foreground shrink-0">(richiesto per IG)</span>
          </div>
        )}
      </Card>

      {/* Main Tabs: ANALIZZA + CLASSIFICA */}
      <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
        <div className="flex items-center justify-between gap-3">
          <TabsList className="h-10">
            <TabsTrigger value="analizza" className="gap-2 px-4" data-testid="tab-analizza">
              <BarChart3 className="w-4 h-4" /> Analizza
            </TabsTrigger>
            <TabsTrigger value="classifica" className="gap-2 px-4" data-testid="tab-classifica">
              <Trophy className="w-4 h-4" /> Classifica
            </TabsTrigger>
          </TabsList>

          {/* Platform sub-filter */}
          <div className="flex items-center gap-1 bg-muted/40 rounded-lg p-0.5">
            {[
              { key: "all", label: "Tutti", icon: Users },
              { key: "instagram", label: "IG", icon: null },
              { key: "tiktok", label: "TT", icon: null },
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setPlatformFilter(key)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                  platformFilter === key ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                data-testid={`filter-${key}`}
              >
                {Icon ? <Icon className="w-3.5 h-3.5" /> : <PlatformIcon platform={key} className="w-3.5 h-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ─── ANALIZZA TAB ─── */}
        <TabsContent value="analizza" className="mt-4">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-40 rounded-xl" />)}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <Users className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {profiles.length === 0
                  ? "Nessun competitor aggiunto. Incolla un link qui sopra per iniziare."
                  : `Nessun profilo ${platformFilter === "instagram" ? "Instagram" : "TikTok"} collegato.`}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <AnimatePresence>
                {filteredProfiles.map(p => (
                  <ProfileCard key={p.id} profile={p} onDelete={handleDelete} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>

        {/* ─── CLASSIFICA TAB ─── */}
        <TabsContent value="classifica" className="mt-4 space-y-3">
          {/* Refresh bar */}
          <div className="flex items-center justify-between">
            <div className="text-xs text-muted-foreground">
              {refreshedAt && <>Ultimo aggiornamento: {new Date(refreshedAt).toLocaleString("it-IT")}</>}
              {!refreshedAt && profiles.length > 0 && "Classifica non ancora generata"}
            </div>
            {profiles.length > 0 && (
              <Button
                onClick={handleRefresh}
                disabled={refreshing}
                size="sm"
                className="gap-2 rounded-full"
                data-testid="refresh-btn"
              >
                {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Aggiorna
              </Button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
            </div>
          ) : reRankedItems.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <Trophy className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {profiles.length === 0
                  ? "Aggiungi dei profili competitor per generare la classifica"
                  : "Clicca 'Aggiorna' per generare la classifica dei migliori contenuti"}
              </p>
              {profiles.length > 0 && (
                <Button onClick={handleRefresh} disabled={refreshing} size="sm" className="gap-2 rounded-full">
                  {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Genera classifica
                </Button>
              )}
            </Card>
          ) : (
            <div className="space-y-1.5" data-testid="ranking-list">
              {reRankedItems.map((item, i) => (
                <RankingRow key={`${item.id}-${i}`} item={item} index={i} onClick={() => handleAnalyze(item)} />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ─── AI ANALYSIS DIALOG ─── */}
      <Dialog open={!!selectedContent} onOpenChange={(open) => !open && setSelectedContent(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          {selectedContent && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <div className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center font-bold",
                    selectedContent.rank <= 3
                      ? [
                          "text-amber-400 bg-amber-500/10",
                          "text-slate-300 bg-slate-400/10",
                          "text-orange-400 bg-orange-500/10",
                        ][selectedContent.rank - 1]
                      : "bg-muted text-muted-foreground"
                  )}>
                    {selectedContent.rank <= 3 ? (
                      [<Crown key="c" className="w-5 h-5" />, <Medal key="m" className="w-5 h-5" />, <Award key="a" className="w-5 h-5" />][selectedContent.rank - 1]
                    ) : (
                      <span className="text-sm">{selectedContent.rank}</span>
                    )}
                  </div>
                  <div>
                    <p className="text-base font-semibold">#{selectedContent.rank} in classifica</p>
                    <p className="text-xs text-muted-foreground font-normal flex items-center gap-1.5">
                      <PlatformIcon platform={selectedContent.platform} className="w-3 h-3" />
                      @{selectedContent.username}
                    </p>
                  </div>
                </DialogTitle>
              </DialogHeader>

              {/* Metrics grid */}
              <div className="grid grid-cols-4 gap-2 py-3">
                {[
                  { label: "Views", val: selectedContent.plays, icon: Eye, color: "text-blue-400" },
                  { label: "Likes", val: selectedContent.likes, icon: Heart, color: "text-rose-400" },
                  { label: "Commenti", val: selectedContent.comments, icon: MessageCircle, color: "text-amber-400" },
                  { label: "Condivisioni", val: selectedContent.shares, icon: Share2, color: "text-emerald-400" },
                ].map(({ label, val, icon: Icon, color }) => (
                  <div key={label} className="text-center p-2.5 rounded-lg bg-muted/40 border border-border/20">
                    <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
                    <p className="text-sm font-bold">{formatK(val)}</p>
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>

              {/* Profile metrics */}
              {selectedContent.profile_metrics && (
                <div className="flex items-center gap-3 text-xs text-muted-foreground bg-muted/20 p-2.5 rounded-lg">
                  <span>Follower: <b className="text-foreground">{formatK(selectedContent.profile_metrics.followers)}</b></span>
                  <span>Avg likes: <b className="text-foreground">{formatK(selectedContent.profile_metrics.avg_likes_per_video)}</b></span>
                  <span>Eng. rate: <b className="text-foreground">{selectedContent.profile_metrics.engagement_rate}%</b></span>
                </div>
              )}

              {/* AI Analysis */}
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  Perché ha funzionato
                </h4>
                {analyzing ? (
                  <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analisi in corso...
                  </div>
                ) : analysis ? (
                  <div className="prose prose-sm prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap bg-muted/20 p-4 rounded-lg border border-border/20">
                    {analysis}
                  </div>
                ) : null}
              </div>

              {/* Dialog actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 gap-2"
                  onClick={() => window.open(selectedContent.url, "_blank", "noopener,noreferrer")}
                  data-testid="dialog-open-content"
                >
                  <ExternalLink className="w-4 h-4" />
                  Apri profilo
                </Button>
                <Button
                  className="flex-1 gap-2"
                  onClick={() => {
                    const existing = JSON.parse(sessionStorage.getItem("competitor_insights") || "[]");
                    if (!existing.find((c: any) => c.url === selectedContent.url)) {
                      existing.push({
                        url: selectedContent.url, description: selectedContent.description,
                        username: selectedContent.username, platform: selectedContent.platform,
                        rank: selectedContent.rank, engagement: selectedContent.engagement,
                      });
                      sessionStorage.setItem("competitor_insights", JSON.stringify(existing));
                    }
                    toast({ title: "Aggiunto al Builder!" });
                    setSelectedContent(null);
                  }}
                  data-testid="dialog-add-builder"
                >
                  <Zap className="w-4 h-4" />
                  Aggiungi al Builder
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Refreshing overlay */}
      <AnimatePresence>
        {refreshing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center"
          >
            <Card className="p-8 text-center space-y-3 shadow-2xl border-primary/20">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Analisi in corso...</p>
              <p className="text-sm text-muted-foreground">
                Sto analizzando {profiles.length} {profiles.length === 1 ? "profilo" : "profili"} competitor
              </p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
