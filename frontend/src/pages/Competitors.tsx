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
  Heart, MessageCircle, Share2, TrendingUp,
  Zap, Crown, Medal, Award, BarChart3,
  Users, Eye, Play, Copy, CheckCheck, Bookmark,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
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
  collects?: number;
  engagement: number;
  url: string;
  cover_url?: string | null;
  estimated?: boolean;
  created_at?: string;
  hashtags?: string[];
  duration?: number;
  refreshed_at?: string;
};

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("it-IT");
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" />
    </svg>
  );
}

function ProfileAvatar({ src, username, size = "md" }: { src: string | null; username: string; size?: "sm" | "md" | "lg" }) {
  const [failed, setFailed] = useState(false);
  const sizeClasses = { sm: "w-7 h-7", md: "w-10 h-10", lg: "w-14 h-14" };
  const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=1a1a1a&color=FFDA33&bold=true&size=128`;
  return (
    <img
      src={failed || !src ? fallback : src}
      alt={username}
      className={cn(sizeClasses[size], "rounded-full object-cover")}
      onError={() => setFailed(true)}
    />
  );
}

/* ---- GRID CONTENT CARD (4-column layout) ---- */
function ContentCard({ item, onClick }: { item: RankedContent; onClick: () => void }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const isTop3 = item.rank <= 3;
  const rankIcons = { 1: Crown, 2: Medal, 3: Award };
  const RankIcon = isTop3 ? rankIcons[item.rank as 1 | 2 | 3] : null;
  const rankColors: Record<number, string> = {
    1: "from-amber-500/20 to-amber-500/5 ring-amber-500/30",
    2: "from-slate-400/15 to-slate-400/5 ring-slate-400/25",
    3: "from-orange-500/15 to-orange-500/5 ring-orange-500/25",
  };

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(item.description || "");
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleBuilder = (e: React.MouseEvent) => {
    e.stopPropagation();
    const existing = JSON.parse(sessionStorage.getItem("competitor_insights") || "[]");
    if (!existing.find((c: any) => c.url === item.url)) {
      existing.push({
        url: item.url,
        description: item.description,
        username: item.username,
        platform: item.platform,
        rank: item.rank,
        engagement: item.engagement,
        likes: item.likes,
        plays: item.plays,
        cover_url: item.cover_url,
      });
      sessionStorage.setItem("competitor_insights", JSON.stringify(existing));
    }
    navigate("/builder");
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: (item.rank - 1) * 0.03 }}
      data-testid={`rank-card-${item.rank}`}
    >
      <div
        className={cn(
          "group rounded-xl overflow-hidden cursor-pointer transition-all hover:ring-1 hover:ring-primary/30 hover:shadow-lg",
          "bg-card/80 backdrop-blur-sm",
          isTop3 && `bg-gradient-to-b ${rankColors[item.rank]} ring-1`
        )}
        onClick={onClick}
      >
        {/* Cover / Thumbnail */}
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-muted/30">
          {item.cover_url && !imgFailed ? (
            <img
              src={item.cover_url}
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              onError={() => setImgFailed(true)}
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-muted/20">
              <Play className="w-8 h-8 text-muted-foreground/30" />
            </div>
          )}

          {/* Rank badge */}
          <div className={cn(
            "absolute top-2 left-2 w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shadow-lg backdrop-blur-md",
            isTop3
              ? "bg-black/60 text-amber-400"
              : "bg-black/50 text-white/80"
          )}>
            {RankIcon ? <RankIcon className="w-3.5 h-3.5" /> : <span>#{item.rank}</span>}
          </div>

          {/* Views overlay */}
          {item.plays > 0 && (
            <div className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-sm">
              <Play className="w-3 h-3 text-white fill-white" />
              <span className="text-[10px] font-semibold text-white">{formatK(item.plays)}</span>
            </div>
          )}

          {/* Duration overlay */}
          {item.duration && item.duration > 0 && (
            <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-sm">
              <span className="text-[10px] font-medium text-white">{item.duration}s</span>
            </div>
          )}

          {/* Hover overlay with actions */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
            <button
              onClick={handleBuilder}
              className="p-2 rounded-full bg-primary/90 text-primary-foreground hover:bg-primary transition-colors shadow-lg"
              title="Implementa nel Builder"
              data-testid={`builder-btn-${item.rank}`}
            >
              <Zap className="w-4 h-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); window.open(item.url, "_blank", "noopener,noreferrer"); }}
              className="p-2 rounded-full bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 transition-colors shadow-lg"
              title="Apri su TikTok"
              data-testid={`link-btn-${item.rank}`}
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content info */}
        <div className="p-3 space-y-2">
          {/* Author row */}
          <div className="flex items-center gap-2">
            <ProfileAvatar src={item.avatar_url} username={item.username} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate">@{item.username}</p>
              <p className="text-[10px] text-muted-foreground truncate">{item.display_name}</p>
            </div>
          </div>

          {/* Description */}
          <div className="flex items-start gap-1">
            <p className="text-[11px] text-muted-foreground line-clamp-2 flex-1 leading-relaxed">
              {item.description || `Contenuto di @${item.username}`}
            </p>
            <button
              onClick={handleCopy}
              className="shrink-0 p-0.5 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              title="Copia descrizione"
            >
              {copied ? <CheckCheck className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>

          {/* Metrics row */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-0.5 text-[10px]">
              <Heart className="w-3 h-3 text-rose-400" />
              <span className="font-semibold">{formatK(item.likes)}</span>
            </div>
            <div className="flex items-center gap-0.5 text-[10px]">
              <MessageCircle className="w-3 h-3 text-amber-400" />
              <span className="font-semibold">{formatK(item.comments)}</span>
            </div>
            {item.shares > 0 && (
              <div className="flex items-center gap-0.5 text-[10px]">
                <Share2 className="w-3 h-3 text-emerald-400" />
                <span className="font-semibold">{formatK(item.shares)}</span>
              </div>
            )}
            <div className="flex items-center gap-1 ml-auto px-1.5 py-0.5 rounded-md bg-primary/10">
              <TrendingUp className="w-3 h-3 text-primary" />
              <span className="font-bold text-[10px] text-primary">{formatK(item.engagement)}</span>
            </div>
          </div>

          {/* Hashtags */}
          {item.hashtags && item.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.hashtags.slice(0, 3).map((tag, i) => (
                <span key={i} className="text-[9px] px-1.5 py-0.5 rounded-md bg-muted/50 text-muted-foreground">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/* ---- PROFILE CARD (Analizza tab) ---- */
function ProfileCard({ profile, onDelete }: { profile: CompetitorProfile; onDelete: (id: string) => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} layout>
      <Card className="p-4 transition-all hover:shadow-lg h-[150px] flex flex-col bg-card/80" data-testid={`profile-card-${profile.id}`}>
        <div className="flex items-start gap-3 flex-1 min-h-0">
          <ProfileAvatar src={profile.avatar_url} username={profile.username} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm truncate">{profile.display_name}</h3>
              {profile.verified && <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/50 text-primary">Verificato</Badge>}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <TikTokIcon className="w-3.5 h-3.5 text-white" />
              <span className="text-xs text-muted-foreground">@{profile.username}</span>
            </div>
            <div className="flex items-center gap-4 mt-2">
              {profile.followers && <div className="text-center"><p className="text-sm font-bold">{profile.followers}</p><p className="text-[10px] text-muted-foreground">Follower</p></div>}
              {profile.likes && <div className="text-center"><p className="text-sm font-bold">{profile.likes}</p><p className="text-[10px] text-muted-foreground">Like</p></div>}
              {profile.posts && <div className="text-center"><p className="text-sm font-bold">{profile.posts}</p><p className="text-[10px] text-muted-foreground">Video</p></div>}
            </div>
            {profile.bio && <p className="text-xs text-muted-foreground mt-1.5 line-clamp-1 italic">"{profile.bio}"</p>}
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => window.open(profile.profile_link || `https://www.tiktok.com/@${profile.username}`, "_blank")} data-testid={`visit-profile-${profile.id}`}>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => onDelete(profile.id)} data-testid={`delete-profile-${profile.id}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

/* ---- TIKTOK VIDEO EMBED ---- */
function TikTokEmbed({ url }: { url: string }) {
  const videoIdMatch = url.match(/\/video\/(\d+)/);
  if (!videoIdMatch) {
    return (
      <div className="w-full aspect-[9/16] max-h-[400px] bg-muted/40 rounded-xl flex items-center justify-center">
        <div className="text-center space-y-2">
          <Play className="w-8 h-8 text-muted-foreground/40 mx-auto" />
          <p className="text-xs text-muted-foreground">Anteprima non disponibile</p>
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => window.open(url, "_blank")}>
            <ExternalLink className="w-3 h-3" /> Apri su TikTok
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="w-full flex justify-center">
      <iframe
        src={`https://www.tiktok.com/embed/v2/${videoIdMatch[1]}?lang=it`}
        className="w-full max-w-[325px] h-[580px] rounded-xl border-0"
        allow="encrypted-media"
        allowFullScreen
        sandbox="allow-scripts allow-same-origin allow-popups"
        data-testid="tiktok-embed"
      />
    </div>
  );
}

/* ===== MAIN PAGE ===== */
export default function Competitors() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [ranking, setRanking] = useState<RankedContent[]>([]);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingProfile, setAddingProfile] = useState(false);

  const [linkInput, setLinkInput] = useState("");
  const [mainTab, setMainTab] = useState("classifica");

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

  const handleAddProfile = async () => {
    if (!clientId || !linkInput.trim()) return;
    if (!linkInput.includes("tiktok.com")) {
      toast({ title: "Link non valido", description: "Inserisci un link di un profilo TikTok", variant: "destructive" });
      return;
    }
    setAddingProfile(true);
    try {
      await callBackendApi("/api/competitors/profiles", { client_id: clientId, profile_link: linkInput.trim() });
      setLinkInput("");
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
      toast({ title: `Classifica aggiornata! ${result?.total || 0} contenuti analizzati con Apify.` });
    } catch (e: any) {
      toast({ title: "Errore nell'analisi", description: e.message, variant: "destructive" });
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

  const handleAddToBuilder = (content: RankedContent) => {
    const existing = JSON.parse(sessionStorage.getItem("competitor_insights") || "[]");
    if (!existing.find((c: any) => c.url === content.url)) {
      existing.push({
        url: content.url,
        description: content.description,
        username: content.username,
        platform: content.platform,
        rank: content.rank,
        engagement: content.engagement,
        likes: content.likes,
        plays: content.plays,
        cover_url: content.cover_url,
      });
      sessionStorage.setItem("competitor_insights", JSON.stringify(existing));
    }
    toast({ title: "Aggiunto al Builder!" });
    navigate("/builder");
  };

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
    <div className="max-w-7xl mx-auto space-y-5" data-testid="competitors-page">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold flex items-center gap-3" data-testid="competitors-title">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-primary" />
            </div>
            Competitors
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Analizza i migliori contenuti TikTok dei tuoi competitor (dati reali via Apify).</p>
        </div>
      </div>

      {/* Add Profile Input */}
      <Card className="p-4 border-primary/20 bg-card/80">
        <div className="flex items-center gap-2 mb-2">
          <TikTokIcon className="w-4 h-4 text-white" />
          <span className="text-sm font-medium">Aggiungi un profilo TikTok competitor</span>
        </div>
        <div className="flex gap-2">
          <Input
            value={linkInput} onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Incolla il link del profilo (es: https://www.tiktok.com/@username)"
            className="flex-1" data-testid="link-input"
            onKeyDown={(e) => e.key === "Enter" && handleAddProfile()}
          />
          <Button onClick={handleAddProfile} disabled={addingProfile || !linkInput.trim()} className="gap-2 shrink-0" data-testid="connect-btn">
            {addingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Connetti
          </Button>
        </div>
        {linkInput && !linkInput.includes("tiktok.com") && linkInput.length > 5 && (
          <p className="text-xs text-destructive mt-1.5">Inserisci un link valido di TikTok</p>
        )}
      </Card>

      {/* Main Tabs */}
      <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
        <div className="flex items-center justify-between gap-3">
          <TabsList className="h-10">
            <TabsTrigger value="classifica" className="gap-2 px-4" data-testid="tab-classifica">
              <Trophy className="w-4 h-4" /> Classifica
            </TabsTrigger>
            <TabsTrigger value="analizza" className="gap-2 px-4" data-testid="tab-analizza">
              <BarChart3 className="w-4 h-4" /> Profili ({profiles.length})
            </TabsTrigger>
          </TabsList>

          {mainTab === "classifica" && profiles.length > 0 && (
            <Button onClick={handleRefresh} disabled={refreshing} size="sm" className="gap-2 rounded-full" data-testid="refresh-btn">
              {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {refreshing ? "Analisi Apify..." : "Aggiorna"}
            </Button>
          )}
        </div>

        {/* CLASSIFICA TAB - 4 column grid */}
        <TabsContent value="classifica" className="mt-4 space-y-3">
          {refreshedAt && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Ultimo aggiornamento: {new Date(refreshedAt).toLocaleString("it-IT")}</span>
              <span>{ranking.length} contenuti degli ultimi 7 giorni</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {[1,2,3,4,5,6,7,8].map(i => (
                <div key={i} className="rounded-xl overflow-hidden">
                  <Skeleton className="aspect-[9/16] w-full" />
                  <div className="p-3 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : ranking.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <Trophy className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">
                {profiles.length === 0
                  ? "Aggiungi dei profili competitor per generare la classifica"
                  : "Clicca 'Aggiorna' per analizzare i migliori contenuti degli ultimi 7 giorni"}
              </p>
              {profiles.length > 0 && (
                <Button onClick={handleRefresh} disabled={refreshing} size="sm" className="gap-2 rounded-full">
                  {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Genera classifica
                </Button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" data-testid="ranking-grid">
              {ranking.map((item) => (
                <ContentCard
                  key={`${item.id}-${item.rank}`}
                  item={item}
                  onClick={() => handleAnalyze(item)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* PROFILI TAB */}
        <TabsContent value="analizza" className="mt-4">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{[1,2,3,4].map(i => <Skeleton key={i} className="h-40 rounded-xl" />)}</div>
          ) : profiles.length === 0 ? (
            <Card className="p-10 text-center space-y-3 border-dashed">
              <Users className="w-10 h-10 text-muted-foreground/30 mx-auto" />
              <p className="text-muted-foreground text-sm">Nessun competitor aggiunto. Incolla un link TikTok qui sopra per iniziare.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <AnimatePresence>{profiles.map(p => <ProfileCard key={p.id} profile={p} onDelete={handleDelete} />)}</AnimatePresence>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ---- DETAIL DIALOG ---- */}
      <Dialog open={!!selectedContent} onOpenChange={(open) => !open && setSelectedContent(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-0">
          {selectedContent && (
            <div className="flex flex-col">
              <DialogHeader className="p-5 pb-3">
                <DialogTitle className="flex items-center gap-3">
                  <div className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center font-bold",
                    selectedContent.rank <= 3
                      ? ["text-amber-400 bg-amber-500/10", "text-slate-300 bg-slate-400/10", "text-orange-400 bg-orange-500/10"][selectedContent.rank - 1]
                      : "bg-muted text-muted-foreground"
                  )}>
                    {selectedContent.rank <= 3
                      ? [<Crown key="c" className="w-5 h-5" />, <Medal key="m" className="w-5 h-5" />, <Award key="a" className="w-5 h-5" />][selectedContent.rank - 1]
                      : <span className="text-sm">#{selectedContent.rank}</span>}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <ProfileAvatar src={selectedContent.avatar_url} username={selectedContent.username} size="sm" />
                      <div>
                        <p className="text-base font-semibold flex items-center gap-1.5">
                          @{selectedContent.username}
                          <TikTokIcon className="w-3.5 h-3.5 opacity-60" />
                        </p>
                        <p className="text-xs text-muted-foreground font-normal">#{selectedContent.rank} in classifica</p>
                      </div>
                    </div>
                  </div>
                </DialogTitle>
              </DialogHeader>

              {/* Video embed */}
              <div className="px-5 pb-3">
                <TikTokEmbed url={selectedContent.url} />
              </div>

              {/* Description */}
              {selectedContent.description && (
                <div className="px-5 pb-3">
                  <p className="text-sm text-muted-foreground bg-muted/20 p-3 rounded-lg">
                    {selectedContent.description}
                  </p>
                </div>
              )}

              {/* Metrics */}
              <div className="px-5 pb-3">
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: "Views", val: selectedContent.plays, icon: Eye, color: "text-blue-400" },
                    { label: "Likes", val: selectedContent.likes, icon: Heart, color: "text-rose-400" },
                    { label: "Commenti", val: selectedContent.comments, icon: MessageCircle, color: "text-amber-400" },
                    { label: "Condivisioni", val: selectedContent.shares, icon: Share2, color: "text-emerald-400" },
                  ].map(({ label, val, icon: Icon, color }) => (
                    <div key={label} className="text-center p-2.5 rounded-lg bg-muted/40">
                      <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
                      <p className="text-sm font-bold">{formatK(val)}</p>
                      <p className="text-[10px] text-muted-foreground">{label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI Analysis */}
              <div className="px-5 pb-3 space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  Analisi AI
                </h4>
                {analyzing ? (
                  <div className="flex items-center gap-2 py-8 justify-center text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" /> Analisi in corso...
                  </div>
                ) : analysis ? (
                  <div className="prose prose-sm prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap bg-muted/20 p-4 rounded-lg">
                    {analysis}
                  </div>
                ) : null}
              </div>

              {/* Actions */}
              <div className="px-5 pb-5 flex gap-2">
                <Button variant="outline" className="flex-1 gap-2" onClick={() => window.open(selectedContent.url, "_blank", "noopener,noreferrer")} data-testid="dialog-open-content">
                  <ExternalLink className="w-4 h-4" /> Apri su TikTok
                </Button>
                <Button className="flex-1 gap-2" onClick={() => { handleAddToBuilder(selectedContent); setSelectedContent(null); }} data-testid="dialog-add-builder">
                  <Zap className="w-4 h-4" /> Implementa nel Builder
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Refreshing overlay */}
      <AnimatePresence>
        {refreshing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center"
          >
            <Card className="p-8 text-center space-y-3 shadow-2xl border-primary/20">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Scraping Apify in corso...</p>
              <p className="text-sm text-muted-foreground">
                Analisi dei contenuti reali di {profiles.length} {profiles.length === 1 ? "profilo" : "profili"} competitor (ultimi 7 giorni)
              </p>
              <p className="text-xs text-muted-foreground/60">Potrebbe richiedere 30-60 secondi</p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
