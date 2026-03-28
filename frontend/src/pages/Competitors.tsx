import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Trash2, Loader2, RefreshCw, Trophy, ExternalLink,
  Heart, MessageCircle, Share2, Zap, Users, Eye, Play,
  Bell, Clock, Mail, Settings2, Instagram,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

type CompetitorProfile = {
  id: string; client_id: string; username: string; platform: string;
  display_name: string; avatar_url: string | null;
  followers: string | null; following?: string | null;
  likes?: string | null; posts?: string | null;
  bio?: string | null; verified?: boolean; profile_link?: string;
};

type ContentItem = {
  rank: number; profile_id: string; username: string; platform: string;
  display_name: string; avatar_url: string | null;
  id: string; description: string; plays: number; likes: number;
  comments: number; shares: number; engagement: number;
  url: string; cover_url?: string | null; estimated?: boolean;
  created_at?: string; hashtags?: string[]; duration?: number;
};

type CompSettings = {
  auto_update_enabled: boolean;
  email_enabled: boolean;
  email_time: string;
  inapp_enabled: boolean;
};

function getVideoUrl(item: ContentItem): string {
  if (item.url && (item.url.includes("/video/") || item.url.includes("/reel/"))) return item.url;
  if (item.platform === "tiktok" && item.id && /^\d+$/.test(item.id))
    return `https://www.tiktok.com/@${item.username}/video/${item.id}`;
  if (item.platform === "instagram" && item.id)
    return `https://www.instagram.com/reel/${item.id}/`;
  return item.url;
}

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

function PlatformIcon({ platform, className }: { platform: string; className?: string }) {
  if (platform === "instagram") return <Instagram className={cn("text-pink-400", className)} />;
  return <TikTokIcon className={cn("text-white", className)} />;
}

function ProfileAvatar({ src, username, size = "md" }: { src: string | null; username: string; size?: "sm" | "md" | "lg" }) {
  const [f, setF] = useState(false);
  const s = { sm: "w-7 h-7", md: "w-10 h-10", lg: "w-14 h-14" };
  const fb = `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=1a1a1a&color=FFDA33&bold=true&size=128`;
  return <img src={f || !src ? fb : src} alt={username} className={cn(s[size], "rounded-full object-cover")} onError={() => setF(true)} />;
}

/* ---- MINI CONTENT CARD ---- */
function MiniContentCard({ item }: { item: ContentItem }) {
  const [imgFailed, setImgFailed] = useState(false);
  const videoUrl = getVideoUrl(item);
  return (
    <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="block group/mini" data-testid={`mini-card-${item.id}`}>
      <div className="relative aspect-[9/16] rounded-lg overflow-hidden bg-muted/30">
        {item.cover_url && !imgFailed ? (
          <img src={item.cover_url} alt="" className="w-full h-full object-cover group-hover/mini:scale-105 transition-transform" onError={() => setImgFailed(true)} loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><Play className="w-5 h-5 text-muted-foreground/30" /></div>
        )}
        <div className="absolute inset-0 bg-black/0 group-hover/mini:bg-black/30 transition-colors flex items-center justify-center opacity-0 group-hover/mini:opacity-100">
          <Play className="w-5 h-5 text-white fill-white" />
        </div>
        {item.plays > 0 && (
          <div className="absolute bottom-1 left-1 flex items-center gap-0.5 px-1 py-0.5 rounded bg-black/60 backdrop-blur-sm">
            <Play className="w-2.5 h-2.5 text-white fill-white" /><span className="text-[9px] font-semibold text-white">{formatK(item.plays)}</span>
          </div>
        )}
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-[9px] text-muted-foreground">
        <Heart className="w-2.5 h-2.5 text-rose-400" />{formatK(item.likes)}
        <MessageCircle className="w-2.5 h-2.5 text-amber-400 ml-1" />{formatK(item.comments)}
      </div>
    </a>
  );
}

/* ---- PROFILE CARD with top 3 per platform ---- */
function EnhancedProfileCard({ profile, topContent, onDelete }: {
  profile: CompetitorProfile; topContent: ContentItem[]; onDelete: (id: string) => void;
}) {
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleImplementBuilder = () => {
    if (topContent.length === 0) return;
    const insights = topContent.slice(0, 3).map(item => ({
      url: getVideoUrl(item),
      description: item.description,
      username: item.username,
      platform: item.platform,
      engagement: item.engagement,
      likes: item.likes,
      plays: item.plays,
      cover_url: item.cover_url,
    }));
    sessionStorage.setItem("competitor_insights", JSON.stringify(insights));
    navigate("/builder");
  };

  const platformLabel = profile.platform === "instagram" ? "Instagram" : "TikTok";
  const platformColor = profile.platform === "instagram" ? "pink" : "cyan";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} layout>
      <Card className="p-4 transition-all hover:shadow-lg bg-card/80" data-testid={`profile-card-${profile.id}`}>
        {/* Profile Header */}
        <div className="flex items-start gap-3">
          <ProfileAvatar src={profile.avatar_url} username={profile.username} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm truncate">{profile.display_name}</h3>
              <Badge variant="outline" className={cn(
                "text-[9px] px-1.5 py-0",
                profile.platform === "instagram" ? "border-pink-500/40 text-pink-400" : "border-cyan-500/40 text-cyan-400"
              )}>
                <PlatformIcon platform={profile.platform} className="w-3 h-3 mr-1" />
                {platformLabel}
              </Badge>
              {profile.verified && <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/50 text-primary">Verificato</Badge>}
            </div>
            <span className="text-xs text-muted-foreground">@{profile.username}</span>
            <div className="flex items-center gap-4 mt-1.5">
              {profile.followers && <div><span className="text-sm font-bold">{profile.followers}</span><span className="text-[10px] text-muted-foreground ml-1">Follower</span></div>}
              {profile.posts && <div><span className="text-sm font-bold">{profile.posts}</span><span className="text-[10px] text-muted-foreground ml-1">Video</span></div>}
              {profile.likes && <div><span className="text-sm font-bold">{profile.likes}</span><span className="text-[10px] text-muted-foreground ml-1">Like</span></div>}
            </div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => window.open(profile.profile_link || `https://www.${profile.platform === 'instagram' ? 'instagram' : 'tiktok'}.com/@${profile.username}`, "_blank")}
              data-testid={`visit-profile-${profile.id}`}>
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(profile.id)} data-testid={`delete-profile-${profile.id}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Top 3 Content Preview */}
        {topContent.length > 0 ? (
          <div className="mt-3 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Top 3 della settimana</p>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-7 text-xs gap-1.5 rounded-full",
                  profile.platform === "instagram" ? "hover:bg-pink-500/10 hover:text-pink-400 hover:border-pink-500/30" : "hover:bg-cyan-500/10 hover:text-cyan-400 hover:border-cyan-500/30"
                )}
                onClick={handleImplementBuilder}
                data-testid={`implement-builder-${profile.id}`}
              >
                <Zap className="w-3 h-3" /> Implementa nel Builder
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {topContent.slice(0, 3).map((item) => (
                <MiniContentCard key={item.id} item={item} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-3 pt-3 border-t border-border/50 text-center py-3">
            <p className="text-[10px] text-muted-foreground">Nessun contenuto recente. Clicca "Aggiorna tutti" per analizzare.</p>
          </div>
        )}
      </Card>
    </motion.div>
  );
}

/* ===== MAIN PAGE ===== */
export default function Competitors() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();

  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [profileTopContent, setProfileTopContent] = useState<Record<string, ContentItem[]>>({});
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingProfile, setAddingProfile] = useState(false);
  const [linkInput, setLinkInput] = useState("");

  // Settings
  const [settings, setSettings] = useState<CompSettings>({ auto_update_enabled: false, email_enabled: false, email_time: "08:00", inapp_enabled: true });
  const [showSettings, setShowSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  const clientId = selectedClient?.id;

  const loadData = useCallback(async () => {
    if (!clientId) { setProfiles([]); setContent([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [profs, rank, sett] = await Promise.all([
        callBackendApi<CompetitorProfile[]>(`/api/competitors/profiles/list/${clientId}`, {}),
        callBackendApi<{ ranking: ContentItem[]; refreshed_at: string | null }>(`/api/competitors/ranking/${clientId}`, {}),
        callBackendApi<CompSettings>(`/api/competitors/settings/get/${clientId}`, {}),
      ]);
      setProfiles(profs || []);
      const allContent = rank?.ranking || [];
      setContent(allContent);
      setRefreshedAt(rank?.refreshed_at || null);
      if (sett) setSettings(sett);

      const grouped: Record<string, ContentItem[]> = {};
      for (const item of allContent) {
        if (!grouped[item.profile_id]) grouped[item.profile_id] = [];
        if (grouped[item.profile_id].length < 3) grouped[item.profile_id].push(item);
      }
      setProfileTopContent(grouped);
    } catch { /* first load */ }
    setLoading(false);
  }, [clientId]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleAddProfile = async () => {
    if (!clientId || !linkInput.trim()) return;
    if (!linkInput.includes("tiktok.com") && !linkInput.includes("instagram.com")) {
      toast({ title: "Link non valido", description: "Inserisci un link di un profilo TikTok o Instagram", variant: "destructive" });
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
      const result = await callBackendApi<{ ranking: ContentItem[]; total: number }>(`/api/competitors/refresh/${clientId}`, {});
      const allContent = result?.ranking || [];
      setContent(allContent);
      setRefreshedAt(new Date().toISOString());
      const grouped: Record<string, ContentItem[]> = {};
      for (const item of allContent) {
        if (!grouped[item.profile_id]) grouped[item.profile_id] = [];
        if (grouped[item.profile_id].length < 3) grouped[item.profile_id].push(item);
      }
      setProfileTopContent(grouped);
      toast({ title: `${result?.total || 0} contenuti analizzati con Apify.` });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setRefreshing(false);
  };

  const handleSaveSettings = async () => {
    if (!clientId) return;
    setSavingSettings(true);
    try {
      await callBackendApi("/api/competitors/settings/save", { client_id: clientId, ...settings });
      toast({ title: "Impostazioni salvate!" });
      setShowSettings(false);
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setSavingSettings(false);
  };

  // Separate profiles by platform
  const tiktokProfiles = profiles.filter(p => p.platform === "tiktok");
  const instagramProfiles = profiles.filter(p => p.platform === "instagram");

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
    <div className="max-w-[1600px] mx-auto space-y-5" data-testid="competitors-page">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold flex items-center gap-3" data-testid="competitors-title">
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center"><Trophy className="w-5 h-5 text-primary" /></div>
            Competitors
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Monitora i migliori contenuti TikTok e Instagram dei tuoi competitor.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowSettings(true)} data-testid="settings-btn">
            <Settings2 className="w-3.5 h-3.5" /> Notifiche
          </Button>
          {profiles.length > 0 && (
            <Button onClick={handleRefresh} disabled={refreshing} size="sm" className="gap-2 rounded-full" data-testid="refresh-btn">
              {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              {refreshing ? "Analisi..." : "Aggiorna tutti"}
            </Button>
          )}
        </div>
      </div>

      {/* Add Profile Input */}
      <Card className="p-4 border-primary/20 bg-card/80">
        <div className="flex items-center gap-2 mb-2">
          <TikTokIcon className="w-4 h-4 text-white" />
          <Instagram className="w-4 h-4 text-pink-400" />
          <span className="text-sm font-medium">Aggiungi un profilo competitor</span>
        </div>
        <div className="flex gap-2">
          <Input value={linkInput} onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Incolla il link del profilo TikTok o Instagram"
            className="flex-1" data-testid="link-input"
            onKeyDown={(e) => e.key === "Enter" && handleAddProfile()} />
          <Button onClick={handleAddProfile} disabled={addingProfile || !linkInput.trim()} className="gap-2 shrink-0" data-testid="connect-btn">
            {addingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Connetti
          </Button>
        </div>
      </Card>

      {/* Auto-update badge */}
      {settings.auto_update_enabled && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20">
          <Bell className="w-4 h-4 text-primary" />
          <span className="text-xs text-primary font-medium">Aggiornamento automatico attivo</span>
          {settings.email_enabled && <span className="text-xs text-muted-foreground ml-2">Email alle {settings.email_time}</span>}
        </div>
      )}

      {refreshedAt && (
        <p className="text-xs text-muted-foreground">Ultimo aggiornamento: {new Date(refreshedAt).toLocaleString("it-IT")} - {content.length} contenuti</p>
      )}

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      ) : profiles.length === 0 ? (
        <Card className="p-10 text-center space-y-3 border-dashed">
          <Users className="w-10 h-10 text-muted-foreground/30 mx-auto" />
          <p className="text-muted-foreground text-sm">Nessun competitor aggiunto. Incolla un link TikTok o Instagram qui sopra per iniziare.</p>
        </Card>
      ) : (
        <div className="space-y-8">
          {/* TikTok Section */}
          {tiktokProfiles.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <TikTokIcon className="w-5 h-5 text-white" />
                <h2 className="text-base font-semibold">TikTok</h2>
                <Badge variant="outline" className="text-[10px] border-cyan-500/30 text-cyan-400">{tiktokProfiles.length} profili</Badge>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="tiktok-profiles-grid">
                <AnimatePresence>
                  {tiktokProfiles.map(p => (
                    <EnhancedProfileCard key={p.id} profile={p} topContent={profileTopContent[p.id] || []} onDelete={handleDelete} />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )}

          {/* Instagram Section */}
          {instagramProfiles.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-3">
                <Instagram className="w-5 h-5 text-pink-400" />
                <h2 className="text-base font-semibold">Instagram</h2>
                <Badge variant="outline" className="text-[10px] border-pink-500/30 text-pink-400">{instagramProfiles.length} profili</Badge>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="instagram-profiles-grid">
                <AnimatePresence>
                  {instagramProfiles.map(p => (
                    <EnhancedProfileCard key={p.id} profile={p} topContent={profileTopContent[p.id] || []} onDelete={handleDelete} />
                  ))}
                </AnimatePresence>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ---- SETTINGS DIALOG ---- */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bell className="w-5 h-5 text-primary" /> Impostazioni Notifiche</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Aggiornamento automatico</p>
                <p className="text-xs text-muted-foreground">Analizza automaticamente i contenuti ogni giorno</p>
              </div>
              <Switch checked={settings.auto_update_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, auto_update_enabled: v }))} data-testid="toggle-auto-update" />
            </div>
            {settings.auto_update_enabled && (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-muted-foreground" />
                    <div><p className="text-sm font-medium">Notifiche in-app</p><p className="text-xs text-muted-foreground">Ricevi notifiche nell'app</p></div>
                  </div>
                  <Switch checked={settings.inapp_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, inapp_enabled: v }))} data-testid="toggle-inapp" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <div><p className="text-sm font-medium">Notifiche email</p><p className="text-xs text-muted-foreground">Ricevi un riepilogo via email</p></div>
                  </div>
                  <Switch checked={settings.email_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, email_enabled: v }))} data-testid="toggle-email" />
                </div>
                {settings.email_enabled && (
                  <div className="flex items-center gap-3 pl-6">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">Orario invio:</span>
                    <Input type="time" value={settings.email_time} onChange={(e) => setSettings(s => ({ ...s, email_time: e.target.value }))} className="w-28" data-testid="email-time-input" />
                  </div>
                )}
              </>
            )}
            <Button onClick={handleSaveSettings} disabled={savingSettings} className="w-full gap-2" data-testid="save-settings-btn">
              {savingSettings ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings2 className="w-4 h-4" />}
              Salva impostazioni
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Refreshing overlay */}
      <AnimatePresence>
        {refreshing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center">
            <Card className="p-8 text-center space-y-3 shadow-2xl border-primary/20">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Scraping Apify in corso...</p>
              <p className="text-sm text-muted-foreground">Analisi di {profiles.length} profili competitor</p>
              <p className="text-xs text-muted-foreground/60">Potrebbe richiedere 30-120 secondi</p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
