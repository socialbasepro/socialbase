import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Trash2, Loader2, RefreshCw, Trophy, ExternalLink,
  Eye, Heart, MessageCircle, Share2, Play, TrendingUp,
  Zap, X, Crown, Medal, Award, ChevronRight,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

type CompetitorProfile = {
  id: string;
  client_id: string;
  username: string;
  platform: string;
  display_name: string;
  avatar_url: string | null;
  followers: string | null;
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
  thumbnail?: string | null;
  refreshed_at?: string;
};

const RANK_STYLES: Record<number, { bg: string; text: string; icon: typeof Crown }> = {
  1: { bg: "from-amber-500/20 to-yellow-500/10 border-amber-500/40", text: "text-amber-400", icon: Crown },
  2: { bg: "from-slate-300/15 to-slate-400/5 border-slate-400/30", text: "text-slate-300", icon: Medal },
  3: { bg: "from-orange-600/15 to-orange-700/5 border-orange-600/30", text: "text-orange-400", icon: Award },
};

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("it-IT");
}

export default function Competitors() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [ranking, setRanking] = useState<RankedContent[]>([]);
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingProfile, setAddingProfile] = useState(false);

  // Form state
  const [newUsername, setNewUsername] = useState("");
  const [newPlatform, setNewPlatform] = useState<string>("tiktok");
  const [showAddForm, setShowAddForm] = useState(false);

  // Analysis popup
  const [selectedContent, setSelectedContent] = useState<RankedContent | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analyzingContent, setAnalyzingContent] = useState(false);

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
      // first load, no data yet
    }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAddProfile = async () => {
    if (!clientId || !newUsername.trim()) return;
    setAddingProfile(true);
    try {
      await callBackendApi("/api/competitors/profiles", {
        client_id: clientId,
        username: newUsername.trim(),
        platform: newPlatform,
      });
      setNewUsername("");
      toast({ title: "Profilo aggiunto!" });
      await loadData();
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setAddingProfile(false);
  };

  const handleDeleteProfile = async (profileId: string) => {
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
      toast({ title: "Errore nell'aggiornamento", description: e.message, variant: "destructive" });
    }
    setRefreshing(false);
  };

  const handleAnalyze = async (content: RankedContent) => {
    setSelectedContent(content);
    setAnalysis(null);
    setAnalyzingContent(true);
    try {
      const result = await callBackendApi<{ analysis: string }>("/api/competitors/explain", {
        content_title: content.description || `Contenuto di @${content.username}`,
        content_description: content.description,
        metrics: {
          plays: content.plays,
          likes: content.likes,
          comments: content.comments,
          shares: content.shares,
          engagement: content.engagement,
        },
        rank: content.rank,
        platform: content.platform,
        niche: selectedClient?.name || "",
      });
      setAnalysis(result?.analysis || "Analisi non disponibile");
    } catch {
      setAnalysis("Impossibile generare l'analisi. Riprova.");
    }
    setAnalyzingContent(false);
  };

  const handleAddToBuilder = (content: RankedContent) => {
    // Store in sessionStorage for the Builder to pick up
    const existing = JSON.parse(sessionStorage.getItem("competitor_insights") || "[]");
    const already = existing.find((c: any) => c.url === content.url);
    if (already) {
      toast({ title: "Contenuto già aggiunto al Builder" });
      return;
    }
    existing.push({
      url: content.url,
      description: content.description,
      username: content.username,
      platform: content.platform,
      rank: content.rank,
      engagement: content.engagement,
      likes: content.likes,
      plays: content.plays,
    });
    sessionStorage.setItem("competitor_insights", JSON.stringify(existing));
    toast({ title: "Aggiunto al Builder!", description: `Vai al Builder per usare questo contenuto nella tua strategia.` });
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
    <div className="max-w-5xl mx-auto space-y-6" data-testid="competitors-page">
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
            Monitora i migliori contenuti dei tuoi competitor e costruisci la tua strategia
          </p>
        </div>
        <div className="flex items-center gap-2">
          {profiles.length > 0 && (
            <Button
              onClick={handleRefresh}
              disabled={refreshing}
              className="gap-2 rounded-full"
              data-testid="refresh-ranking-btn"
            >
              {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              <span className="hidden sm:inline">Aggiorna</span>
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setShowAddForm(!showAddForm)}
            className="gap-2 rounded-full"
            data-testid="add-profile-btn"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Aggiungi profilo</span>
          </Button>
        </div>
      </div>

      {/* Add Profile Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
            <Card className="p-4 border-primary/20">
              <div className="flex flex-col sm:flex-row gap-3">
                <Select value={newPlatform} onValueChange={setNewPlatform}>
                  <SelectTrigger className="w-full sm:w-[160px]" data-testid="platform-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tiktok">TikTok</SelectItem>
                    <SelectItem value="instagram">Instagram</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Username o link profilo (es. @username)"
                  className="flex-1"
                  data-testid="username-input"
                  onKeyDown={(e) => e.key === "Enter" && handleAddProfile()}
                />
                <Button
                  onClick={handleAddProfile}
                  disabled={addingProfile || !newUsername.trim()}
                  className="gap-2"
                  data-testid="connect-btn"
                >
                  {addingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  Connetti
                </Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Connected Profiles */}
      {profiles.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
          {profiles.map((p) => (
            <div
              key={p.id}
              className="shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full border border-border/60 bg-card text-sm group"
              data-testid={`profile-chip-${p.id}`}
            >
              <img
                src={p.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.username)}&background=random&color=fff&size=32`}
                alt={p.username}
                className="w-5 h-5 rounded-full object-cover"
              />
              <span className="font-medium">@{p.username}</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {p.platform === "tiktok" ? "TT" : "IG"}
              </Badge>
              {p.followers && <span className="text-xs text-muted-foreground">{p.followers}</span>}
              <button
                onClick={() => handleDeleteProfile(p.id)}
                className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                data-testid={`delete-profile-${p.id}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        /* Empty State */
        <Card className="p-12 text-center space-y-4 border-dashed">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
            <Trophy className="w-8 h-8 text-primary/50" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading font-semibold">Nessun competitor collegato</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Aggiungi i profili Instagram o TikTok dei tuoi competitor per analizzare i loro migliori contenuti
            </p>
          </div>
          <Button onClick={() => setShowAddForm(true)} className="gap-2 rounded-full" data-testid="empty-add-btn">
            <Plus className="w-4 h-4" /> Aggiungi il primo profilo
          </Button>
        </Card>
      ) : ranking.length === 0 ? (
        /* No ranking yet */
        <Card className="p-12 text-center space-y-4 border-dashed">
          <RefreshCw className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <div className="space-y-1">
            <h3 className="font-heading font-semibold">Classifica non ancora generata</h3>
            <p className="text-sm text-muted-foreground">
              Clicca "Aggiorna" per analizzare i contenuti dei {profiles.length} profili collegati
            </p>
          </div>
          <Button onClick={handleRefresh} disabled={refreshing} className="gap-2 rounded-full">
            {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Genera classifica
          </Button>
        </Card>
      ) : (
        /* Ranking */
        <div className="space-y-2" data-testid="ranking-list">
          {refreshedAt && (
            <p className="text-xs text-muted-foreground text-right">
              Ultimo aggiornamento: {new Date(refreshedAt).toLocaleString("it-IT")}
            </p>
          )}
          {ranking.map((item, i) => {
            const rankStyle = RANK_STYLES[item.rank];
            const isTopThree = item.rank <= 3;

            return (
              <motion.div
                key={`${item.id}-${item.rank}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                data-testid={`rank-card-${item.rank}`}
              >
                <Card
                  className={cn(
                    "overflow-hidden transition-all hover:shadow-md cursor-pointer border",
                    isTopThree
                      ? `bg-gradient-to-r ${rankStyle.bg}`
                      : "border-border/40 hover:border-border"
                  )}
                  onClick={() => handleAnalyze(item)}
                >
                  <div className="flex items-center gap-3 p-3 sm:p-4">
                    {/* Rank number */}
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-lg",
                      isTopThree ? `${rankStyle.text} bg-background/50` : "text-muted-foreground bg-muted/50"
                    )}>
                      {isTopThree ? (
                        <>
                          {item.rank === 1 && <Crown className="w-5 h-5" />}
                          {item.rank === 2 && <Medal className="w-5 h-5" />}
                          {item.rank === 3 && <Award className="w-5 h-5" />}
                        </>
                      ) : (
                        <span className="text-sm">{item.rank}</span>
                      )}
                    </div>

                    {/* Avatar */}
                    <img
                      src={item.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(item.username)}&background=random&color=fff&size=40`}
                      alt={item.username}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />

                    {/* Content info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-primary">@{item.username}</span>
                        <Badge variant="outline" className="text-[9px] px-1 py-0 border-border/50">
                          {item.platform === "tiktok" ? "TikTok" : "Instagram"}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium line-clamp-1 mt-0.5">
                        {item.description || "Contenuto senza descrizione"}
                      </p>
                    </div>

                    {/* Metrics */}
                    <div className="hidden sm:flex items-center gap-4 text-xs text-muted-foreground shrink-0">
                      {item.plays > 0 && (
                        <div className="flex items-center gap-1" title="Views">
                          <Play className="w-3.5 h-3.5" />
                          <span className="font-medium">{formatK(item.plays)}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1" title="Likes">
                        <Heart className="w-3.5 h-3.5 text-rose-400" />
                        <span className="font-medium">{formatK(item.likes)}</span>
                      </div>
                      <div className="flex items-center gap-1" title="Comments">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="font-medium">{formatK(item.comments)}</span>
                      </div>
                      {item.shares > 0 && (
                        <div className="flex items-center gap-1" title="Shares">
                          <Share2 className="w-3.5 h-3.5" />
                          <span className="font-medium">{formatK(item.shares)}</span>
                        </div>
                      )}
                    </div>

                    {/* Engagement total (mobile) */}
                    <div className="sm:hidden flex items-center gap-1 text-xs shrink-0">
                      <TrendingUp className="w-3.5 h-3.5 text-primary" />
                      <span className="font-bold text-primary">{formatK(item.engagement)}</span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-primary"
                        onClick={(e) => { e.stopPropagation(); handleAddToBuilder(item); }}
                        title="Aggiungi al Builder"
                        data-testid={`add-to-builder-${item.rank}`}
                      >
                        <Zap className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={(e) => { e.stopPropagation(); window.open(item.url, "_blank", "noopener,noreferrer"); }}
                        title="Apri contenuto"
                        data-testid={`open-content-${item.rank}`}
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Mobile metrics row */}
                  <div className="sm:hidden flex items-center gap-3 px-4 pb-3 text-xs text-muted-foreground">
                    {item.plays > 0 && (
                      <span className="flex items-center gap-1"><Play className="w-3 h-3" />{formatK(item.plays)}</span>
                    )}
                    <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-rose-400" />{formatK(item.likes)}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="w-3 h-3" />{formatK(item.comments)}</span>
                    {item.shares > 0 && (
                      <span className="flex items-center gap-1"><Share2 className="w-3 h-3" />{formatK(item.shares)}</span>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Analysis Dialog */}
      <Dialog open={!!selectedContent} onOpenChange={(open) => !open && setSelectedContent(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          {selectedContent && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {selectedContent.rank <= 3 ? (
                    <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", RANK_STYLES[selectedContent.rank]?.text || "text-muted-foreground")}>
                      {selectedContent.rank === 1 && <Crown className="w-5 h-5" />}
                      {selectedContent.rank === 2 && <Medal className="w-5 h-5" />}
                      {selectedContent.rank === 3 && <Award className="w-5 h-5" />}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center text-sm font-bold text-muted-foreground">
                      {selectedContent.rank}
                    </div>
                  )}
                  <div>
                    <p className="text-base font-semibold">#{selectedContent.rank} in classifica</p>
                    <p className="text-xs text-muted-foreground font-normal">
                      @{selectedContent.username} · {selectedContent.platform}
                    </p>
                  </div>
                </DialogTitle>
              </DialogHeader>

              {/* Metrics bar */}
              <div className="grid grid-cols-4 gap-2 py-3">
                {[
                  { label: "Views", value: selectedContent.plays, icon: Play, color: "text-blue-400" },
                  { label: "Likes", value: selectedContent.likes, icon: Heart, color: "text-rose-400" },
                  { label: "Commenti", value: selectedContent.comments, icon: MessageCircle, color: "text-amber-400" },
                  { label: "Condivisioni", value: selectedContent.shares, icon: Share2, color: "text-emerald-400" },
                ].map(({ label, value, icon: Icon, color }) => (
                  <div key={label} className="text-center p-2 rounded-lg bg-muted/50">
                    <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
                    <p className="text-sm font-bold">{formatK(value)}</p>
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>

              {/* Description */}
              {selectedContent.description && (
                <p className="text-sm text-muted-foreground bg-muted/30 p-3 rounded-lg italic">
                  "{selectedContent.description}"
                </p>
              )}

              {/* AI Analysis */}
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  Analisi AI
                </h4>
                {analyzingContent ? (
                  <div className="flex items-center gap-2 py-6 justify-center text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analisi in corso...
                  </div>
                ) : analysis ? (
                  <div className="prose prose-sm prose-invert max-w-none text-sm leading-relaxed whitespace-pre-wrap bg-muted/20 p-4 rounded-lg border border-border/30">
                    {analysis}
                  </div>
                ) : null}
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1 gap-2"
                  onClick={() => window.open(selectedContent.url, "_blank", "noopener,noreferrer")}
                  data-testid="dialog-open-content"
                >
                  <ExternalLink className="w-4 h-4" />
                  Apri contenuto
                </Button>
                <Button
                  className="flex-1 gap-2"
                  onClick={() => { handleAddToBuilder(selectedContent); setSelectedContent(null); }}
                  data-testid="dialog-add-to-builder"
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
            <Card className="p-8 text-center space-y-3 shadow-2xl">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Analisi in corso...</p>
              <p className="text-sm text-muted-foreground">Sto scaricando i contenuti da {profiles.length} profili</p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
