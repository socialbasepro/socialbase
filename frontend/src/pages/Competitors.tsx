import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Plus, Trash2, Loader2, RefreshCw, Trophy, ExternalLink,
  Heart, MessageCircle, Play, Zap, Users,
  Bell, Clock, Mail, Settings2, Instagram, Scissors,
  Pencil, Check, X, Music, Eye, TrendingUp, Share2,
  Hash, FileText, MessageSquare, ChevronRight, Copy, CalendarCheck,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ── Types ── */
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

type ContentAndCut = { text: string; type: "content" | "cut" };
type AnalysisResult = {
  id?: string; hook: string; content_and_cuts: ContentAndCut[];
  cta: string; description: string; hashtags: string[];
  transcription: string; thumbnail_url: string; username: string;
  duration: number; video_url: string; direct_video_url?: string; platform: string;
  is_music_only: boolean; trend_name: string; music: string;
  copy: string; visual_concept: string;
  stats: { views: number; likes: number; comments: number; shares: number };
  title?: string; client_id?: string; created_at?: string;
};

/* ── Helpers ── */
function getVideoUrl(item: ContentItem): string {
  if (item.url && (item.url.includes("/video/") || item.url.includes("/reel/"))) return item.url;
  if (item.platform === "tiktok" && item.id && /^\d+$/.test(item.id))
    return `https://www.tiktok.com/@${item.username}/video/${item.id}`;
  if (item.platform === "instagram" && item.id)
    return `https://www.instagram.com/reel/${item.id}/`;
  return item.url;
}

function formatK(n: number): string {
  if (!n) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("it-IT");
}

function formatDuration(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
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

/* ── Mini Content Card ── */
function MiniContentCard({ item, onAnalyze, analyzing }: {
  item: ContentItem;
  onAnalyze?: (url: string) => void;
  analyzing?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const { toast } = useToast();
  const videoUrl = getVideoUrl(item);
  const isInstagram = item.platform === "instagram";

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(videoUrl);
    toast({ title: "Link copiato!" });
  };

  return (
    <div className="block group/mini" data-testid={`mini-card-${item.id}`}>
      <div className="relative aspect-[9/16] rounded-lg overflow-hidden bg-muted/30">
        {item.cover_url && !imgFailed ? (
          <img src={item.cover_url} alt="" className="w-full h-full object-cover group-hover/mini:scale-105 transition-transform" onError={() => setImgFailed(true)} loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-muted/20 to-muted/40">
            <Play className="w-5 h-5 text-muted-foreground/30" />
          </div>
        )}
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover/mini:bg-black/40 transition-colors flex flex-col items-center justify-center gap-1.5 opacity-0 group-hover/mini:opacity-100">
          {isInstagram ? (
            <button onClick={handleCopyUrl} className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-[10px] font-medium hover:bg-white/30 transition-colors">
              <Copy className="w-3 h-3" /> Copia link
            </button>
          ) : (
            <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 px-2 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-[10px] font-medium hover:bg-white/30 transition-colors">
              <Play className="w-3 h-3 fill-white" /> Apri
            </a>
          )}
          {onAnalyze && (
            <button
              onClick={() => onAnalyze(videoUrl)}
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-primary/80 backdrop-blur-sm text-primary-foreground text-[10px] font-medium hover:bg-primary transition-colors"
              disabled={analyzing}
              data-testid={`analyze-mini-${item.id}`}
            >
              {analyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Scissors className="w-3 h-3" />} Analizza
            </button>
          )}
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
    </div>
  );
}

/* ── Profile Card ── */
function EnhancedProfileCard({ profile, topContent, onDelete, onRefreshProfile, refreshingProfile, onAnalyzeVideo, analyzingVideo }: {
  profile: CompetitorProfile; topContent: ContentItem[]; onDelete: (id: string) => void;
  onRefreshProfile: (profileId: string) => void; refreshingProfile: string | null;
  onAnalyzeVideo?: (url: string) => void; analyzingVideo?: boolean;
}) {
  const { toast } = useToast();
  const isRefreshing = refreshingProfile === profile.id;
  const isInstagram = profile.platform === "instagram";

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} layout>
      <Card className="p-4 transition-all hover:shadow-lg bg-card/80" data-testid={`profile-card-${profile.id}`}>
        <div className="flex items-start gap-3">
          <ProfileAvatar src={profile.avatar_url} username={profile.username} size="lg" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm truncate">{profile.display_name}</h3>
              {profile.verified && <Badge variant="outline" className="text-[9px] px-1 py-0 border-primary/50 text-primary">Verificato</Badge>}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <PlatformIcon platform={profile.platform} className="w-3.5 h-3.5" />
              <span className="text-xs text-muted-foreground">@{profile.username}</span>
            </div>
            <div className="flex items-center gap-4 mt-1.5">
              {profile.followers && <div><span className="text-sm font-bold">{profile.followers}</span><span className="text-[10px] text-muted-foreground ml-1">Follower</span></div>}
              {profile.posts && <div><span className="text-sm font-bold">{profile.posts}</span><span className="text-[10px] text-muted-foreground ml-1">Video</span></div>}
              {profile.likes && <div><span className="text-sm font-bold">{profile.likes}</span><span className="text-[10px] text-muted-foreground ml-1">Like</span></div>}
            </div>
          </div>
          <div className="flex flex-col gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => onRefreshProfile(profile.id)} disabled={isRefreshing}
              title="Aggiorna questo profilo" data-testid={`refresh-profile-${profile.id}`}>
              {isRefreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => {
                if (isInstagram) {
                  navigator.clipboard.writeText(profile.profile_link || `https://www.instagram.com/${profile.username}`);
                  toast({ title: "Link profilo copiato!" });
                } else {
                  window.open(profile.profile_link || `https://www.tiktok.com/@${profile.username}`, "_blank");
                }
              }}
              data-testid={`visit-profile-${profile.id}`}
              title={isInstagram ? "Copia link profilo" : "Apri profilo"}>
              {isInstagram ? <Copy className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
              onClick={() => onDelete(profile.id)} data-testid={`delete-profile-${profile.id}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Top 3 Content */}
        {topContent.length > 0 ? (
          <div className="mt-3 pt-3 border-t border-border/50">
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-2">Top 3 della settimana</p>
            <div className="grid grid-cols-3 gap-2">
              {topContent.slice(0, 3).map((item) => (
                <MiniContentCard key={item.id} item={item} onAnalyze={onAnalyzeVideo} analyzing={analyzingVideo} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-3 pt-3 border-t border-border/50 text-center py-3">
            <p className="text-[10px] text-muted-foreground">Nessun contenuto recente.</p>
            <Button variant="outline" size="sm" className="mt-2 text-xs gap-1.5" onClick={() => onRefreshProfile(profile.id)} disabled={isRefreshing}>
              {isRefreshing ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />} Aggiorna
            </Button>
          </div>
        )}
      </Card>
    </motion.div>
  );
}

/* ── Analysis Accordion Item (Two-Column Layout) ── */
function AnalysisAccordionItem({ analysis, onDelete, onRename }: {
  analysis: AnalysisResult;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(analysis.title || "");

  const handleSaveTitle = () => {
    if (editTitle.trim() && analysis.id) {
      onRename(analysis.id, editTitle.trim());
    }
    setEditing(false);
  };

  /* Analysis content (left side) */
  const AnalysisContent = () => (
    <div className="space-y-3 flex-1 min-w-0">
      {analysis.is_music_only ? (
        <>
          {analysis.trend_name && (
            <Card className="p-3 border-purple-500/30 bg-purple-500/5">
              <div className="flex items-center gap-2 mb-1"><TrendingUp className="w-3.5 h-3.5 text-purple-500" /><span className="text-[10px] font-bold text-purple-500 uppercase tracking-wider">Trend</span></div>
              <p className="text-sm font-medium">{analysis.trend_name}</p>
            </Card>
          )}
          {analysis.music && (
            <Card className="p-3 border-pink-500/30 bg-pink-500/5">
              <div className="flex items-center gap-2 mb-1"><Music className="w-3.5 h-3.5 text-pink-500" /><span className="text-[10px] font-bold text-pink-500 uppercase tracking-wider">Musica</span></div>
              <p className="text-sm">{analysis.music}</p>
            </Card>
          )}
          {(analysis.copy || analysis.description) && (
            <Card className="p-3">
              <div className="flex items-center gap-2 mb-1"><FileText className="w-3.5 h-3.5 text-muted-foreground" /><span className="text-[10px] font-bold uppercase tracking-wider">Copy</span></div>
              <p className="text-xs text-muted-foreground leading-relaxed">{analysis.copy || analysis.description}</p>
            </Card>
          )}
          {analysis.visual_concept && (
            <Card className="p-3 border-amber-500/30 bg-amber-500/5">
              <div className="flex items-center gap-2 mb-1"><Zap className="w-3.5 h-3.5 text-amber-500" /><span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">Concept Visivo</span></div>
              <p className="text-xs leading-relaxed">{analysis.visual_concept}</p>
            </Card>
          )}
          {analysis.hook && (
            <Card className="p-3 border-amber-500/30 bg-amber-500/5">
              <div className="flex items-center gap-2 mb-1"><Zap className="w-3.5 h-3.5 text-amber-500" /><span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">Hook</span></div>
              <p className="text-xs leading-relaxed">{analysis.hook}</p>
            </Card>
          )}
          {analysis.cta && (
            <Card className="p-3 border-green-500/30 bg-green-500/5">
              <div className="flex items-center gap-2 mb-1"><MessageSquare className="w-3.5 h-3.5 text-green-500" /><span className="text-[10px] font-bold text-green-500 uppercase tracking-wider">CTA</span></div>
              <p className="text-xs leading-relaxed">{analysis.cta}</p>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card className="p-3 border-amber-500/30 bg-amber-500/5">
            <div className="flex items-center gap-2 mb-1"><Zap className="w-3.5 h-3.5 text-amber-500" /><span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider">Hook</span></div>
            <p className="text-xs leading-relaxed">{analysis.hook || "—"}</p>
          </Card>
          {analysis.content_and_cuts.length > 0 && (
            <Card className="p-3 border-blue-500/30 bg-blue-500/5">
              <div className="flex items-center gap-2 mb-2"><Scissors className="w-3.5 h-3.5 text-blue-500" /><span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">Contenuto e Tagli</span></div>
              <div className="space-y-1">
                {analysis.content_and_cuts.map((item, i) => (
                  item.type === "cut" ? (
                    <div key={i} className="flex items-center gap-2 py-1">
                      <Scissors className="w-3 h-3 text-muted-foreground/60 shrink-0" />
                      <span className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">Taglio</span>
                    </div>
                  ) : (
                    <p key={i} className="text-[11px] leading-relaxed pl-2 border-l-2 border-blue-500/30">{item.text}</p>
                  )
                ))}
              </div>
            </Card>
          )}
          <Card className="p-3 border-green-500/30 bg-green-500/5">
            <div className="flex items-center gap-2 mb-1"><MessageSquare className="w-3.5 h-3.5 text-green-500" /><span className="text-[10px] font-bold text-green-500 uppercase tracking-wider">CTA</span></div>
            <p className="text-xs leading-relaxed">{analysis.cta || "—"}</p>
          </Card>
          {analysis.music && (
            <Card className="p-3 border-pink-500/30 bg-pink-500/5">
              <div className="flex items-center gap-2 mb-1"><Music className="w-3.5 h-3.5 text-pink-500" /><span className="text-[10px] font-bold text-pink-500 uppercase tracking-wider">Musica</span></div>
              <p className="text-xs">{analysis.music}</p>
            </Card>
          )}
          {analysis.description && (
            <Card className="p-3">
              <div className="flex items-center gap-2 mb-1"><FileText className="w-3.5 h-3.5 text-muted-foreground" /><span className="text-[10px] font-bold uppercase tracking-wider">Descrizione</span></div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">{analysis.description}</p>
            </Card>
          )}
        </>
      )}

      {/* Hashtags */}
      {analysis.hashtags.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-1"><Hash className="w-3 h-3 text-muted-foreground" /><span className="text-[10px] font-bold uppercase tracking-wider">Hashtag</span></div>
          <div className="flex flex-wrap gap-1">{analysis.hashtags.map((h, i) => <span key={i} className="px-1.5 py-0.5 rounded-full bg-muted text-[9px] font-medium">#{h}</span>)}</div>
        </div>
      )}

      {/* Transcription */}
      {analysis.transcription && !analysis.is_music_only && (
        <details className="group">
          <summary className="cursor-pointer text-[10px] font-medium text-muted-foreground hover:text-foreground flex items-center gap-1 py-1">
            <ChevronRight className="w-3 h-3 group-open:rotate-90 transition-transform" /> Trascrizione completa
          </summary>
          <Card className="p-2 mt-1"><p className="text-[10px] text-muted-foreground leading-relaxed whitespace-pre-wrap">{analysis.transcription}</p></Card>
        </details>
      )}
    </div>
  );

  /* Video preview (right side) — thumbnail only, no autoplay */
  const VideoPreview = () => (
    <div className="w-[280px] shrink-0 space-y-3">
      <div className="relative aspect-[9/16] rounded-xl overflow-hidden bg-muted">
        {analysis.thumbnail_url ? (
          <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><Play className="w-8 h-8 text-muted-foreground/30" /></div>
        )}
        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
          <span className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm text-white text-[10px] font-medium">@{analysis.username}</span>
          {analysis.duration > 0 && (
            <span className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm text-white text-[10px] flex items-center gap-0.5">
              <Clock className="w-2.5 h-2.5" />{formatDuration(analysis.duration)}
            </span>
          )}
        </div>
        <a href={analysis.video_url} target="_blank" rel="noopener noreferrer" className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center hover:bg-black/70 transition-colors">
          <ExternalLink className="w-3 h-3 text-white" />
        </a>
      </div>

      {/* Stats */}
      {analysis.stats && (analysis.stats.views > 0 || analysis.stats.likes > 0) && (
        <div className="space-y-1.5 px-1">
          {analysis.stats.views > 0 && <div className="flex items-center gap-1.5 text-[10px]"><Eye className="w-3 h-3 text-blue-400" /><span className="font-semibold">{formatK(analysis.stats.views)}</span><span className="text-muted-foreground">views</span></div>}
          {analysis.stats.likes > 0 && <div className="flex items-center gap-1.5 text-[10px]"><Heart className="w-3 h-3 text-rose-400" /><span className="font-semibold">{formatK(analysis.stats.likes)}</span><span className="text-muted-foreground">likes</span></div>}
          {analysis.stats.comments > 0 && <div className="flex items-center gap-1.5 text-[10px]"><MessageCircle className="w-3 h-3 text-amber-400" /><span className="font-semibold">{formatK(analysis.stats.comments)}</span><span className="text-muted-foreground">commenti</span></div>}
          {analysis.stats.shares > 0 && <div className="flex items-center gap-1.5 text-[10px]"><Share2 className="w-3 h-3 text-green-400" /><span className="font-semibold">{formatK(analysis.stats.shares)}</span><span className="text-muted-foreground">condivisioni</span></div>}
        </div>
      )}
    </div>
  );

  return (
    <AccordionItem value={analysis.id || ""} className="border border-border/40 rounded-xl mb-3 overflow-hidden bg-card/60" data-testid={`saved-analysis-${analysis.id}`}>
      <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
          <div className="w-10 h-14 rounded-lg overflow-hidden bg-muted/30 shrink-0 relative">
            {analysis.thumbnail_url ? (
              <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center"><Play className="w-3.5 h-3.5 text-muted-foreground/30" /></div>
            )}
            <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-0.5 py-px">
              <PlatformIcon platform={analysis.platform} className="w-2.5 h-2.5 mx-auto" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="h-7 text-xs"
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveTitle(); if (e.key === "Escape") setEditing(false); }} autoFocus />
                <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={handleSaveTitle}><Check className="w-3 h-3 text-green-500" /></Button>
                <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setEditing(false)}><X className="w-3 h-3" /></Button>
              </div>
            ) : (
              <p className="text-sm font-medium truncate">{analysis.title || `@${analysis.username}`}</p>
            )}
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[10px] text-muted-foreground">@{analysis.username}</span>
              {analysis.duration > 0 && <span className="text-[10px] text-muted-foreground">{formatDuration(analysis.duration)}</span>}
              {analysis.is_music_only && <Music className="w-3 h-3 text-purple-400" />}
              {analysis.created_at && <span className="text-[10px] text-muted-foreground">{new Date(analysis.created_at).toLocaleDateString("it-IT")}</span>}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-primary/10 text-primary text-[10px] font-medium hover:bg-primary/20 transition-colors"
              onClick={() => {
                const pedData = {
                  copy: analysis.is_music_only
                    ? [analysis.copy || analysis.description, analysis.hook, analysis.cta].filter(Boolean).join("\n\n")
                    : [analysis.hook, ...(analysis.content_and_cuts || []).filter(c => c.type === "content").map(c => c.text), analysis.cta].filter(Boolean).join("\n\n"),
                  hashtags: analysis.hashtags || [],
                  description: analysis.description || "",
                  music: analysis.music || "",
                  platform: analysis.platform,
                  source_url: analysis.video_url,
                  media_urls: analysis.direct_video_url ? [analysis.direct_video_url] : [],
                  cover_url: analysis.thumbnail_url || null,
                };
                sessionStorage.setItem("ped_prefill", JSON.stringify(pedData));
                window.location.href = "/ped?action=new";
              }}
              data-testid={`integrate-ped-header-${analysis.id}`}
            >
              <CalendarCheck className="w-3 h-3" />
              <span className="hidden sm:inline">PED</span>
            </button>
            <div role="button" tabIndex={0} className="inline-flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent cursor-pointer" onClick={() => { setEditTitle(analysis.title || ""); setEditing(true); }} data-testid={`rename-analysis-${analysis.id}`}>
              <Pencil className="w-3 h-3 text-muted-foreground" />
            </div>
            <div role="button" tabIndex={0} className="inline-flex items-center justify-center h-7 w-7 rounded-md hover:bg-accent cursor-pointer" onClick={() => analysis.id && onDelete(analysis.id)} data-testid={`delete-analysis-${analysis.id}`}>
              <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
            </div>
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        {/* Two-column: analysis LEFT, video RIGHT */}
        <div className="flex gap-4">
          <AnalysisContent />
          <VideoPreview />
        </div>
        {/* Integra nel PED */}
        <div className="mt-4 pt-3 border-t border-border/30 flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-2 text-xs"
            onClick={() => {
              const pedData = {
                copy: analysis.is_music_only
                  ? [analysis.copy || analysis.description, analysis.hook, analysis.cta].filter(Boolean).join("\n\n")
                  : [analysis.hook, ...(analysis.content_and_cuts || []).filter(c => c.type === "content").map(c => c.text), analysis.cta].filter(Boolean).join("\n\n"),
                hashtags: analysis.hashtags || [],
                description: analysis.description || "",
                music: analysis.music || "",
                platform: analysis.platform,
                source_url: analysis.video_url,
                media_urls: analysis.direct_video_url ? [analysis.direct_video_url] : [],
                cover_url: analysis.thumbnail_url || null,
              };
              sessionStorage.setItem("ped_prefill", JSON.stringify(pedData));
              window.location.href = "/ped?action=new";
            }}
            data-testid={`integrate-ped-${analysis.id}`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Integra nel PED
          </Button>
          <span className="text-[10px] text-muted-foreground">Usa questa analisi come base per un nuovo post</span>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

/* ===== MAIN PAGE ===== */
export default function Competitors() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Main tab: tiktok | instagram | analysis
  const initialTab = searchParams.get("tab") === "analysis" ? "analysis" : "tiktok";
  const [currentTab, setCurrentTab] = useState<"tiktok" | "instagram" | "analysis">(initialTab as any);

  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [content, setContent] = useState<ContentItem[]>([]);
  const [profileTopContent, setProfileTopContent] = useState<Record<string, ContentItem[]>>({});
  const [refreshedAt, setRefreshedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingProfile, setRefreshingProfile] = useState<string | null>(null);
  const [addingProfile, setAddingProfile] = useState(false);
  const [linkInput, setLinkInput] = useState("");

  // Settings
  const [settings, setSettings] = useState<CompSettings>({ auto_update_enabled: false, email_enabled: false, email_time: "08:00", inapp_enabled: true });
  const [showSettings, setShowSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Video Analysis state
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [loadingAnalyses, setLoadingAnalyses] = useState(false);
  const [analyzingVideo, setAnalyzingVideo] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState("");

  const clientId = selectedClient?.id;
  const autoAnalyzeRef = useRef(false);

  // Handle ?tab= and ?url= params
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "analysis") {
      setCurrentTab("analysis");
    }
    const urlParam = searchParams.get("url");
    if (urlParam && clientId && !autoAnalyzeRef.current) {
      autoAnalyzeRef.current = true;
      setCurrentTab("analysis");
      setVideoUrlInput(urlParam);
      setSearchParams({}, { replace: true });
      handleAnalyzeVideo(urlParam);
    }
  }, [searchParams, clientId]);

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

  const loadAnalyses = useCallback(async () => {
    if (!clientId) return;
    setLoadingAnalyses(true);
    try {
      const data = await callBackendApi<{ analyses: AnalysisResult[] }>(`/api/video/analyses/${clientId}`, {}, "GET");
      setAnalyses(data?.analyses || []);
    } catch { /* ignore */ }
    setLoadingAnalyses(false);
  }, [clientId]);

  useEffect(() => { loadData(); loadAnalyses(); }, [loadData, loadAnalyses]);

  const handleAddProfile = async () => {
    if (!clientId || !linkInput.trim()) return;
    const isIgTab = currentTab === "instagram";
    const expectedDomain = isIgTab ? "instagram.com" : "tiktok.com";
    if (!linkInput.includes(expectedDomain)) {
      toast({ title: "Link non valido", description: `Inserisci un link di un profilo ${isIgTab ? "Instagram" : "TikTok"}`, variant: "destructive" });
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

  const handleRefreshAll = async () => {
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
      toast({ title: `${result?.total || 0} contenuti analizzati.` });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setRefreshing(false);
  };

  const handleRefreshProfile = async (profileId: string) => {
    setRefreshingProfile(profileId);
    try {
      const result = await callBackendApi<{ content: ContentItem[]; total: number }>(`/api/competitors/refresh-profile/${profileId}`, {});
      const newTop = result?.content || [];
      setProfileTopContent(prev => ({ ...prev, [profileId]: newTop }));
      toast({ title: `${result?.total || 0} contenuti aggiornati per questo profilo.` });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setRefreshingProfile(null);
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

  // Video analysis handlers
  const handleAnalyzeVideo = async (url: string) => {
    if (!url.trim() || !clientId) return;
    setAnalyzingVideo(true);
    setCurrentTab("analysis");
    try {
      const platform = url.includes("instagram") ? "instagram" : url.includes("youtube") ? "youtube" : "tiktok";
      await callBackendApi<AnalysisResult>("/api/video/analyze", {
        video_url: url.trim(), platform, client_id: clientId,
      });
      toast({ title: "Analisi completata e salvata!" });
      setVideoUrlInput("");
      await loadAnalyses();
    } catch (e: any) {
      toast({ title: "Errore analisi", description: e.message, variant: "destructive" });
    }
    setAnalyzingVideo(false);
  };

  const handleDeleteAnalysis = async (id: string) => {
    try {
      await callBackendApi(`/api/video/analyses/${id}`, {}, "DELETE");
      setAnalyses(prev => prev.filter(a => a.id !== id));
      toast({ title: "Analisi eliminata" });
    } catch (e: any) { toast({ title: "Errore", description: e.message, variant: "destructive" }); }
  };

  const handleRenameAnalysis = async (id: string, title: string) => {
    try {
      await callBackendApi(`/api/video/analyses/${id}`, { title }, "PUT");
      setAnalyses(prev => prev.map(a => a.id === id ? { ...a, title } : a));
      toast({ title: "Titolo aggiornato" });
    } catch (e: any) { toast({ title: "Errore", description: e.message, variant: "destructive" }); }
  };

  // Filtered data
  const isPlatformTab = currentTab === "tiktok" || currentTab === "instagram";
  const filteredProfiles = isPlatformTab ? profiles.filter(p => p.platform === currentTab) : [];
  const tiktokCount = profiles.filter(p => p.platform === "tiktok").length;
  const igCount = profiles.filter(p => p.platform === "instagram").length;
  const platformLabel = currentTab === "tiktok" ? "TikTok" : currentTab === "instagram" ? "Instagram" : "";

  if (!selectedClient) {
    return (
      <div className="max-w-4xl mx-auto flex items-center justify-center py-20">
        <Card className="p-8 text-center space-y-3 border-dashed">
          <Trophy className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-muted-foreground">Seleziona un brand per iniziare</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-5" data-testid="competitors-page">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-heading font-bold" data-testid="competitors-title">Analizza</h1>
            <p className="text-muted-foreground text-sm">Monitora competitor e analizza i video.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isPlatformTab && (
            <>
              <Button variant="outline" size="sm" className="gap-2" onClick={() => setShowSettings(true)} data-testid="settings-btn">
                <Settings2 className="w-3.5 h-3.5" /> Notifiche
              </Button>
              {filteredProfiles.length > 0 && (
                <Button onClick={handleRefreshAll} disabled={refreshing} size="sm" className="gap-2 rounded-full" data-testid="refresh-all-btn">
                  {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  {refreshing ? "Analisi..." : "Aggiorna tutti"}
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tab Toggle: TikTok | Instagram | Analisi Video */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50 w-fit" data-testid="platform-toggle">
        <button
          onClick={() => setCurrentTab("tiktok")}
          className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
            currentTab === "tiktok" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          data-testid="toggle-tiktok"
        >
          <TikTokIcon className="w-4 h-4" /> TikTok
          {tiktokCount > 0 && <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", currentTab === "tiktok" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>{tiktokCount}</span>}
        </button>
        <button
          onClick={() => setCurrentTab("instagram")}
          className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
            currentTab === "instagram" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          data-testid="toggle-instagram"
        >
          <Instagram className="w-4 h-4 text-pink-400" /> Instagram
          {igCount > 0 && <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", currentTab === "instagram" ? "bg-pink-500/15 text-pink-400" : "bg-muted text-muted-foreground")}>{igCount}</span>}
        </button>
        <button
          onClick={() => setCurrentTab("analysis")}
          className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
            currentTab === "analysis" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
          data-testid="toggle-analysis"
        >
          <Scissors className="w-4 h-4" /> Analisi Video
          {analyses.length > 0 && <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", currentTab === "analysis" ? "bg-amber-500/15 text-amber-500" : "bg-muted text-muted-foreground")}>{analyses.length}</span>}
        </button>
      </div>

      {/* TAB CONTENT */}
      <AnimatePresence mode="wait">
        {isPlatformTab ? (
          <motion.div key={currentTab} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {/* Add Profile */}
            <Card className={cn("p-4 bg-card/80 mb-4", currentTab === "tiktok" ? "border-cyan-500/20" : "border-pink-500/20")}>
              <div className="flex items-center gap-2 mb-2">
                <PlatformIcon platform={currentTab} className="w-4 h-4" />
                <span className="text-sm font-medium">Aggiungi un profilo {platformLabel} competitor</span>
              </div>
              <div className="flex gap-2">
                <Input value={linkInput} onChange={(e) => setLinkInput(e.target.value)}
                  placeholder={`Incolla il link del profilo ${platformLabel} (es: https://www.${currentTab === "tiktok" ? "tiktok" : "instagram"}.com/@username)`}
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
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 mb-4">
                <Bell className="w-4 h-4 text-primary" />
                <span className="text-xs text-primary font-medium">Aggiornamento automatico attivo</span>
                {settings.email_enabled && <span className="text-xs text-muted-foreground ml-2">Email alle {settings.email_time}</span>}
              </div>
            )}

            {refreshedAt && <p className="text-xs text-muted-foreground mb-4">Ultimo aggiornamento: {new Date(refreshedAt).toLocaleString("it-IT")}</p>}

            {/* Profiles */}
            {loading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">{[1,2,3,4].map(i => <Skeleton key={i} className="h-56 rounded-xl" />)}</div>
            ) : filteredProfiles.length === 0 ? (
              <Card className="p-10 text-center space-y-3 border-dashed">
                <Users className="w-10 h-10 text-muted-foreground/30 mx-auto" />
                <p className="text-muted-foreground text-sm">Nessun competitor {platformLabel} aggiunto. Incolla un link qui sopra per iniziare.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="profiles-grid">
                <AnimatePresence>
                  {filteredProfiles.map(p => (
                    <EnhancedProfileCard
                      key={p.id}
                      profile={p}
                      topContent={profileTopContent[p.id] || []}
                      onDelete={handleDelete}
                      onRefreshProfile={handleRefreshProfile}
                      refreshingProfile={refreshingProfile}
                      onAnalyzeVideo={handleAnalyzeVideo}
                      analyzingVideo={analyzingVideo}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        ) : (
          /* ANALISI VIDEO TAB */
          <motion.div key="analysis" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {/* URL input */}
            <div className="flex gap-2 mb-4">
              <Input value={videoUrlInput} onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="Incolla link video TikTok, Instagram o YouTube..."
                className="flex-1" data-testid="video-url-input"
                onKeyDown={(e) => e.key === "Enter" && handleAnalyzeVideo(videoUrlInput)} />
              <Button onClick={() => handleAnalyzeVideo(videoUrlInput)} disabled={analyzingVideo || !videoUrlInput.trim()} className="gap-2 shrink-0" data-testid="analyze-btn">
                {analyzingVideo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
                Analizza
              </Button>
            </div>

            {/* Analyzing overlay */}
            {analyzingVideo && (
              <Card className="p-6 text-center space-y-3 border-primary/20 mb-4">
                <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
                <p className="font-heading font-semibold">Analisi in corso...</p>
                <div className="text-xs text-muted-foreground space-y-0.5">
                  <p>1. Download video</p><p>2. Estrazione audio</p>
                  <p>3. Trascrizione Whisper AI</p><p>4. Analisi struttura con Claude</p>
                </div>
                <p className="text-[10px] text-muted-foreground/60">Potrebbe richiedere 30-90 secondi</p>
              </Card>
            )}

            {/* Saved Analyses */}
            {loadingAnalyses ? (
              <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}</div>
            ) : analyses.length === 0 && !analyzingVideo ? (
              <Card className="p-8 text-center border-dashed space-y-2">
                <Scissors className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                <p className="text-muted-foreground text-sm">Nessuna analisi effettuata.</p>
                <p className="text-muted-foreground text-xs">Incolla un link sopra o seleziona un video dai competitor (tab TikTok/Instagram).</p>
              </Card>
            ) : (
              <Accordion type="single" collapsible data-testid="analyses-accordion">
                {analyses.map(analysis => (
                  <AnalysisAccordionItem key={analysis.id} analysis={analysis} onDelete={handleDeleteAnalysis} onRename={handleRenameAnalysis} />
                ))}
              </Accordion>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Bell className="w-5 h-5 text-primary" /> Impostazioni Notifiche</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="flex items-center justify-between">
              <div><p className="text-sm font-medium">Aggiornamento automatico</p><p className="text-xs text-muted-foreground">Analizza automaticamente ogni giorno</p></div>
              <Switch checked={settings.auto_update_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, auto_update_enabled: v }))} data-testid="toggle-auto-update" />
            </div>
            {settings.auto_update_enabled && (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><Bell className="w-4 h-4 text-muted-foreground" /><div><p className="text-sm font-medium">Notifiche in-app</p></div></div>
                  <Switch checked={settings.inapp_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, inapp_enabled: v }))} data-testid="toggle-inapp" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-muted-foreground" /><div><p className="text-sm font-medium">Notifiche email</p></div></div>
                  <Switch checked={settings.email_enabled} onCheckedChange={(v) => setSettings(s => ({ ...s, email_enabled: v }))} data-testid="toggle-email" />
                </div>
                {settings.email_enabled && (
                  <div className="flex items-center gap-3 pl-6">
                    <Clock className="w-4 h-4 text-muted-foreground" /><span className="text-sm">Orario:</span>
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
              <p className="text-sm text-muted-foreground">Analisi dei profili {platformLabel}</p>
              <p className="text-xs text-muted-foreground/60">Potrebbe richiedere 30-120 secondi</p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
