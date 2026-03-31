import { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  Users, Heart, Eye, Play, Upload, RefreshCw, Loader2,
  ExternalLink, CheckCircle2, AlertCircle, Video, Clock,
  MessageCircle, Share2, ChevronRight, X,
} from "lucide-react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { callBackendApi } from "@/lib/supabaseProxy";

const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V8.75a8.18 8.18 0 004.76 1.52V6.84a4.84 4.84 0 01-1-.15z" />
  </svg>
);

type TikTokUser = {
  display_name: string;
  username: string;
  avatar_url: string;
  bio: string;
  is_verified: boolean;
  follower_count: number;
  following_count: number;
  likes_count: number;
  video_count: number;
  profile_deep_link: string;
};

type TikTokVideo = {
  id: string;
  title: string;
  video_description: string;
  duration: number;
  cover_image_url: string;
  share_url: string;
  view_count: number;
  like_count: number;
  comment_count: number;
  share_count: number;
  create_time: number;
};

const fmt = (n: number) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
};

const fmtDuration = (sec: number) => {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

export default function TikTokDashboard() {
  const { socialAccounts } = useWorkspace();
  const { toast } = useToast();

  const ttAccount = (socialAccounts || []).find(
    (a: any) => a.platform === "tiktok" || a.provider === "tiktok"
  ) as any;

  const [user, setUser] = useState<TikTokUser | null>(null);
  const [videos, setVideos] = useState<TikTokVideo[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Upload state
  const [showUpload, setShowUpload] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [publishId, setPublishId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = useCallback(async () => {
    if (!ttAccount?.id) return;
    setLoadingProfile(true);
    try {
      const res = await fetch(`${BACKEND}/api/tiktok/user-info?account_id=${ttAccount.id}`);
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
      } else {
        toast({ title: "Errore profilo TikTok", description: data.error || "Errore sconosciuto", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Errore di rete", description: e.message, variant: "destructive" });
    } finally {
      setLoadingProfile(false);
    }
  }, [ttAccount?.id, toast]);

  const fetchVideos = useCallback(async (loadMore = false) => {
    if (!ttAccount?.id) return;
    setLoadingVideos(true);
    try {
      const res = await callBackendApi<{
        success: boolean;
        videos: TikTokVideo[];
        has_more: boolean;
        cursor: string | null;
        error?: string;
      }>("/api/tiktok/videos", {
        account_id: ttAccount.id,
        cursor: loadMore ? cursor : null,
        max_count: 12,
      });
      if (res.success) {
        setVideos(prev => loadMore ? [...prev, ...res.videos] : res.videos);
        setHasMore(res.has_more);
        setCursor(res.cursor);
      } else {
        toast({ title: "Errore video", description: res.error, variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setLoadingVideos(false);
    }
  }, [ttAccount?.id, cursor, toast]);

  useEffect(() => {
    if (ttAccount?.id) {
      fetchProfile();
      fetchVideos();
    }
  }, [ttAccount?.id]);

  const handleRefreshToken = async () => {
    if (!ttAccount?.id) return;
    setRefreshing(true);
    try {
      const res = await callBackendApi<{ success: boolean; error?: string }>(
        "/api/tiktok/refresh-token", { account_id: ttAccount.id }
      );
      if (res.success) {
        toast({ title: "Token aggiornato" });
        fetchProfile();
        fetchVideos();
      } else {
        toast({ title: "Errore refresh", description: res.error, variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setRefreshing(false);
    }
  };

  const handleUpload = async () => {
    if (!videoFile || !ttAccount?.id) return;
    setUploading(true);
    setUploadProgress(10);

    const formData = new FormData();
    formData.append("video", videoFile);
    formData.append("account_id", ttAccount.id);
    formData.append("title", caption);
    formData.append("privacy_level", "SELF_ONLY");

    try {
      setUploadProgress(30);
      const resp = await fetch(`${BACKEND}/api/tiktok/post-video`, {
        method: "POST",
        body: formData,
      });
      setUploadProgress(80);
      const data = await resp.json();
      setUploadProgress(100);

      if (data.success) {
        setPublishId(data.publish_id);
        toast({ title: "Video caricato!", description: data.message });
        setVideoFile(null);
        setCaption("");
        if (fileInputRef.current) fileInputRef.current.value = "";
      } else {
        toast({ title: "Errore upload", description: data.error, variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Errore di rete", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 2000);
    }
  };

  // No TikTok account connected
  if (!ttAccount) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4" data-testid="tiktok-no-account">
        <div className="w-20 h-20 rounded-2xl bg-foreground/5 flex items-center justify-center">
          <TikTokIcon className="w-10 h-10 text-muted-foreground" />
        </div>
        <h2 className="text-lg font-heading font-bold">Nessun account TikTok connesso</h2>
        <p className="text-sm text-muted-foreground text-center max-w-sm">
          Collega il tuo account TikTok dalla sezione Account per accedere alle analytics e pubblicare video.
        </p>
        <Button variant="outline" onClick={() => window.location.href = "/accounts"} data-testid="go-to-accounts-btn">
          Vai ad Account
        </Button>
      </div>
    );
  }

  const statCards = user ? [
    { label: "Follower", value: fmt(user.follower_count), icon: Users, color: "text-blue-500" },
    { label: "Like totali", value: fmt(user.likes_count), icon: Heart, color: "text-rose-500" },
    { label: "Video", value: fmt(user.video_count), icon: Play, color: "text-violet-500" },
    { label: "Seguiti", value: fmt(user.following_count), icon: Users, color: "text-emerald-500" },
  ] : [];

  return (
    <div className="space-y-5 sm:space-y-6" data-testid="tiktok-dashboard">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-foreground flex items-center justify-center">
            <TikTokIcon className="w-5 h-5 text-background" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-heading font-bold">TikTok Studio</h1>
            <p className="text-sm text-muted-foreground">Analytics e pubblicazione video</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefreshToken} disabled={refreshing} className="gap-2 rounded-xl text-xs" data-testid="refresh-token-btn">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Aggiorna token
          </Button>
          <Button size="sm" onClick={() => setShowUpload(!showUpload)} className="gap-2 rounded-xl text-xs" data-testid="upload-toggle-btn">
            <Upload className="w-3.5 h-3.5" />
            Pubblica video
          </Button>
        </div>
      </div>

      {/* Profile card */}
      {loadingProfile ? (
        <Card className="p-8 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </Card>
      ) : user ? (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-4 sm:p-5" data-testid="tiktok-profile-card">
            <div className="flex items-center gap-4 mb-5">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.display_name} className="w-16 h-16 sm:w-14 sm:h-14 rounded-full border-2 border-border object-cover" />
              ) : (
                <div className="w-16 h-16 sm:w-14 sm:h-14 rounded-full bg-muted flex items-center justify-center border-2 border-border">
                  <TikTokIcon className="w-7 h-7 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-heading font-bold text-lg truncate">{user.display_name}</h2>
                  {user.is_verified && <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0" />}
                </div>
                <p className="text-sm text-muted-foreground">@{user.username}</p>
                {user.bio && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{user.bio}</p>}
              </div>
              {user.profile_deep_link && (
                <a href={user.profile_deep_link} target="_blank" rel="noopener noreferrer" className="shrink-0">
                  <Button variant="ghost" size="icon" className="rounded-xl" data-testid="tiktok-profile-link">
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </a>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {statCards.map((s) => (
                <div key={s.label} className="p-3 rounded-xl bg-muted/50 text-center" data-testid={`stat-${s.label.toLowerCase().replace(" ", "-")}`}>
                  <s.icon className={`w-4 h-4 mx-auto mb-1 ${s.color}`} />
                  <p className="text-xl sm:text-lg font-bold font-heading">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      ) : null}

      {/* Upload panel */}
      <AnimatePresence>
        {showUpload && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <Card className="p-4 sm:p-5 space-y-4" data-testid="upload-panel">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-base flex items-center gap-2">
                  <Video className="w-4 h-4 text-primary" />
                  Pubblica su TikTok
                </h3>
                <button onClick={() => setShowUpload(false)} className="p-1 rounded-lg hover:bg-muted transition-colors">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* File input */}
              <div
                className="border-2 border-dashed border-border rounded-xl p-6 text-center cursor-pointer hover:border-primary/40 transition-colors"
                onClick={() => fileInputRef.current?.click()}
                data-testid="video-drop-zone"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/mov"
                  className="hidden"
                  onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                  data-testid="video-file-input"
                />
                {videoFile ? (
                  <div className="flex items-center justify-center gap-3">
                    <Video className="w-8 h-8 text-primary" />
                    <div className="text-left">
                      <p className="text-sm font-medium truncate max-w-[200px]">{videoFile.name}</p>
                      <p className="text-xs text-muted-foreground">{(videoFile.size / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setVideoFile(null); if (fileInputRef.current) fileInputRef.current.value = ""; }}
                      className="p-1 rounded hover:bg-muted"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Clicca per selezionare un video</p>
                    <p className="text-xs text-muted-foreground mt-1">MP4, WebM, MOV</p>
                  </>
                )}
              </div>

              {/* Caption */}
              <Textarea
                placeholder="Descrizione del video (hashtag, menzioni...)"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={2200}
                className="min-h-[80px] resize-none"
                data-testid="video-caption-input"
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Il video verrà pubblicato come "Solo io" (app non verificata)</span>
                </div>
                <span>{caption.length}/2200</span>
              </div>

              {/* Progress */}
              {uploadProgress > 0 && (
                <div className="space-y-1">
                  <Progress value={uploadProgress} className="h-2" />
                  <p className="text-xs text-muted-foreground text-center">
                    {uploadProgress < 100 ? "Caricamento in corso..." : "Completato!"}
                  </p>
                </div>
              )}

              {/* Publish ID result */}
              {publishId && (
                <div className="flex items-center gap-2 p-3 bg-emerald-500/10 rounded-xl text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Video inviato a TikTok (ID: {publishId})</span>
                </div>
              )}

              <Button
                className="w-full gap-2"
                onClick={handleUpload}
                disabled={!videoFile || uploading}
                data-testid="upload-video-btn"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "Caricamento..." : "Pubblica video"}
              </Button>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Videos section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-heading font-semibold text-base sm:text-sm flex items-center gap-2">
            <Play className="w-4 h-4 text-primary" />
            I tuoi video recenti
          </h3>
          <Button variant="ghost" size="sm" onClick={() => fetchVideos()} disabled={loadingVideos} className="text-xs gap-1" data-testid="refresh-videos-btn">
            <RefreshCw className={`w-3 h-3 ${loadingVideos ? "animate-spin" : ""}`} />
            Aggiorna
          </Button>
        </div>

        {loadingVideos && videos.length === 0 ? (
          <Card className="p-8 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </Card>
        ) : videos.length === 0 ? (
          <Card className="p-8 text-center">
            <Video className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Nessun video trovato</p>
            <p className="text-xs text-muted-foreground mt-1">
              I video appariranno qui dopo la connessione e l'autorizzazione.
            </p>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {videos.map((v, i) => (
                <motion.div
                  key={v.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <a
                    href={v.share_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                    data-testid={`video-card-${v.id}`}
                  >
                    <Card className="overflow-hidden hover:shadow-lg transition-shadow group">
                      {/* Thumbnail */}
                      <div className="relative aspect-[9/16] max-h-[200px] bg-muted overflow-hidden">
                        {v.cover_image_url ? (
                          <img src={v.cover_image_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Play className="w-8 h-8 text-muted-foreground" />
                          </div>
                        )}
                        <div className="absolute bottom-2 right-2 bg-black/70 backdrop-blur-sm rounded-md px-1.5 py-0.5 text-[10px] text-white font-mono">
                          {fmtDuration(v.duration)}
                        </div>
                      </div>
                      {/* Info */}
                      <div className="p-3">
                        <p className="text-xs font-medium line-clamp-2 leading-snug mb-2">
                          {v.title || v.video_description || "Video senza titolo"}
                        </p>
                        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-0.5"><Eye className="w-3 h-3" />{fmt(v.view_count)}</span>
                          <span className="flex items-center gap-0.5"><Heart className="w-3 h-3" />{fmt(v.like_count)}</span>
                          <span className="flex items-center gap-0.5"><MessageCircle className="w-3 h-3" />{fmt(v.comment_count)}</span>
                          <span className="flex items-center gap-0.5"><Share2 className="w-3 h-3" />{fmt(v.share_count)}</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-1.5 flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(v.create_time * 1000).toLocaleDateString("it-IT")}
                        </p>
                      </div>
                    </Card>
                  </a>
                </motion.div>
              ))}
            </div>

            {hasMore && (
              <div className="text-center mt-4">
                <Button variant="outline" size="sm" onClick={() => fetchVideos(true)} disabled={loadingVideos} className="gap-2 rounded-xl" data-testid="load-more-videos">
                  {loadingVideos ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  Carica altri video
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
