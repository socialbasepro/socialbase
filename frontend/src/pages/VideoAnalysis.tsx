import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Play, Loader2, Hash, FileText, Scissors,
  MessageSquare, Zap, Clock, Instagram,
  Trash2, Pencil, Check, X, Music, Eye,
  TrendingUp, Heart, MessageCircle, Share2,
  ChevronRight, ExternalLink, Users,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ── Types ── */
type ContentAndCut = { text: string; type: "content" | "cut" };

type AnalysisResult = {
  id?: string;
  hook: string;
  content_and_cuts: ContentAndCut[];
  cta: string;
  description: string;
  hashtags: string[];
  transcription: string;
  thumbnail_url: string;
  username: string;
  duration: number;
  video_url: string;
  platform: string;
  is_music_only: boolean;
  trend_name: string;
  music: string;
  copy: string;
  visual_concept: string;
  stats: { views: number; likes: number; comments: number; shares: number };
  title?: string;
  client_id?: string;
  created_at?: string;
};

type CompetitorProfile = {
  id: string; username: string; platform: string;
  display_name: string; avatar_url: string | null;
  followers: string | null; posts?: string | null;
  likes?: string | null; profile_link?: string;
};

type ContentItem = {
  id: string; profile_id: string; username: string; platform: string;
  description: string; plays: number; likes: number; comments: number;
  url: string; cover_url?: string | null; engagement: number;
};

/* ── Helpers ── */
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

function getVideoUrl(item: ContentItem): string {
  if (item.url && (item.url.includes("/video/") || item.url.includes("/reel/"))) return item.url;
  if (item.platform === "tiktok" && item.id && /^\d+$/.test(item.id))
    return `https://www.tiktok.com/@${item.username}/video/${item.id}`;
  if (item.platform === "instagram" && item.id)
    return `https://www.instagram.com/reel/${item.id}/`;
  return item.url;
}

function ProfileAvatar({ src, username }: { src: string | null; username: string }) {
  const [f, setF] = useState(false);
  const fb = `https://ui-avatars.com/api/?name=${encodeURIComponent(username)}&background=1a1a1a&color=FFDA33&bold=true&size=128`;
  return <img src={f || !src ? fb : src} alt={username} className="w-10 h-10 rounded-full object-cover" onError={() => setF(true)} />;
}

/* ── Mini Video Card (inside profile accordion) ── */
function VideoSelectCard({ item, onAnalyze, analyzing }: {
  item: ContentItem; onAnalyze: (url: string) => void; analyzing: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const videoUrl = getVideoUrl(item);

  return (
    <div className="relative group/vc" data-testid={`video-select-${item.id}`}>
      <div className="relative aspect-[9/16] rounded-lg overflow-hidden bg-muted/30">
        {item.cover_url && !imgFailed ? (
          <img src={item.cover_url} alt="" className="w-full h-full object-cover" onError={() => setImgFailed(true)} loading="lazy" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><Play className="w-5 h-5 text-muted-foreground/30" /></div>
        )}
        {item.plays > 0 && (
          <div className="absolute bottom-1 left-1 flex items-center gap-0.5 px-1 py-0.5 rounded bg-black/60 backdrop-blur-sm">
            <Play className="w-2.5 h-2.5 text-white fill-white" /><span className="text-[9px] font-semibold text-white">{formatK(item.plays)}</span>
          </div>
        )}
        {/* Overlay: Analizza button */}
        <div className="absolute inset-0 bg-black/0 group-hover/vc:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover/vc:opacity-100">
          <Button
            size="sm"
            className="gap-1.5 text-xs rounded-full shadow-lg"
            onClick={(e) => { e.stopPropagation(); onAnalyze(videoUrl); }}
            disabled={analyzing}
            data-testid={`analyze-video-btn-${item.id}`}
          >
            {analyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Scissors className="w-3 h-3" />}
            Analizza
          </Button>
        </div>
      </div>
      <div className="mt-1 flex items-center gap-1.5 text-[9px] text-muted-foreground">
        <Heart className="w-2.5 h-2.5 text-rose-400" />{formatK(item.likes)}
        <MessageCircle className="w-2.5 h-2.5 text-amber-400 ml-1" />{formatK(item.comments)}
      </div>
    </div>
  );
}

/* ── Saved Analysis Accordion Item ── */
function AnalysisAccordionItem({ analysis, onDelete, onRename }: {
  analysis: AnalysisResult;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(analysis.title || "");
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleSaveTitle = () => {
    if (editTitle.trim() && analysis.id) {
      onRename(analysis.id, editTitle.trim());
    }
    setEditing(false);
  };

  return (
    <AccordionItem value={analysis.id || ""} className="border border-border/40 rounded-xl mb-3 overflow-hidden bg-card/60" data-testid={`saved-analysis-${analysis.id}`}>
      <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-muted/30 transition-colors">
        <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
          {/* Thumbnail preview */}
          <div className="w-12 h-16 rounded-lg overflow-hidden bg-muted/30 shrink-0 relative">
            {analysis.thumbnail_url ? (
              <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center"><Play className="w-4 h-4 text-muted-foreground/30" /></div>
            )}
            <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-0.5 py-px">
              <PlatformIcon platform={analysis.platform} className="w-2.5 h-2.5 mx-auto" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            {editing ? (
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <Input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="h-7 text-xs"
                  onKeyDown={(e) => { if (e.key === "Enter") handleSaveTitle(); if (e.key === "Escape") setEditing(false); }}
                  autoFocus
                />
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
          {/* Actions */}
          <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditTitle(analysis.title || ""); setEditing(true); }} data-testid={`rename-analysis-${analysis.id}`}>
              <Pencil className="w-3 h-3 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => analysis.id && onDelete(analysis.id)} data-testid={`delete-analysis-${analysis.id}`}>
              <Trash2 className="w-3 h-3 text-muted-foreground hover:text-destructive" />
            </Button>
          </div>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        {/* Video preview */}
        {analysis.thumbnail_url && (
          <div className="relative aspect-video rounded-xl overflow-hidden bg-muted mb-4">
            <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />
            <div className="absolute bottom-2 left-2 flex items-center gap-2">
              {analysis.username && (
                <span className="px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs font-medium">@{analysis.username}</span>
              )}
              {analysis.duration > 0 && (
                <span className="px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs flex items-center gap-1">
                  <Clock className="w-3 h-3" />{formatDuration(analysis.duration)}
                </span>
              )}
            </div>
            <a href={analysis.video_url} target="_blank" rel="noopener noreferrer" className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center hover:bg-black/70 transition-colors">
              <ExternalLink className="w-3.5 h-3.5 text-white" />
            </a>
          </div>
        )}

        {/* Stats bar */}
        {analysis.stats && (analysis.stats.views > 0 || analysis.stats.likes > 0) && (
          <div className="flex items-center gap-4 mb-4 px-3 py-2 rounded-lg bg-muted/40">
            {analysis.stats.views > 0 && <div className="flex items-center gap-1.5 text-xs"><Eye className="w-3.5 h-3.5 text-blue-400" /><span className="font-semibold">{formatK(analysis.stats.views)}</span><span className="text-muted-foreground">views</span></div>}
            {analysis.stats.likes > 0 && <div className="flex items-center gap-1.5 text-xs"><Heart className="w-3.5 h-3.5 text-rose-400" /><span className="font-semibold">{formatK(analysis.stats.likes)}</span></div>}
            {analysis.stats.comments > 0 && <div className="flex items-center gap-1.5 text-xs"><MessageCircle className="w-3.5 h-3.5 text-amber-400" /><span className="font-semibold">{formatK(analysis.stats.comments)}</span></div>}
            {analysis.stats.shares > 0 && <div className="flex items-center gap-1.5 text-xs"><Share2 className="w-3.5 h-3.5 text-green-400" /><span className="font-semibold">{formatK(analysis.stats.shares)}</span></div>}
          </div>
        )}

        {/* Content: Music-only vs Spoken */}
        {analysis.is_music_only ? (
          <div className="space-y-3">
            {/* Trend */}
            {analysis.trend_name && (
              <Card className="p-3 border-purple-500/30 bg-purple-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <TrendingUp className="w-4 h-4 text-purple-500" />
                  <span className="text-xs font-bold text-purple-500 uppercase tracking-wider">Trend</span>
                </div>
                <p className="text-sm font-medium" data-testid="trend-name">{analysis.trend_name}</p>
              </Card>
            )}
            {/* Music */}
            {analysis.music && (
              <Card className="p-3 border-pink-500/30 bg-pink-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <Music className="w-4 h-4 text-pink-500" />
                  <span className="text-xs font-bold text-pink-500 uppercase tracking-wider">Musica</span>
                </div>
                <p className="text-sm" data-testid="music-info">{analysis.music}</p>
              </Card>
            )}
            {/* Copy */}
            {(analysis.copy || analysis.description) && (
              <Card className="p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-bold uppercase tracking-wider">Copy</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed" data-testid="copy-text">{analysis.copy || analysis.description}</p>
              </Card>
            )}
            {/* Visual Concept */}
            {analysis.visual_concept && (
              <Card className="p-3 border-amber-500/30 bg-amber-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">Concept Visivo</span>
                </div>
                <p className="text-sm leading-relaxed">{analysis.visual_concept}</p>
              </Card>
            )}
            {/* Hook if present */}
            {analysis.hook && (
              <Card className="p-3 border-amber-500/30 bg-amber-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">Hook</span>
                </div>
                <p className="text-sm leading-relaxed">{analysis.hook}</p>
              </Card>
            )}
            {/* CTA */}
            {analysis.cta && (
              <Card className="p-3 border-green-500/30 bg-green-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <MessageSquare className="w-4 h-4 text-green-500" />
                  <span className="text-xs font-bold text-green-500 uppercase tracking-wider">CTA</span>
                </div>
                <p className="text-sm leading-relaxed">{analysis.cta}</p>
              </Card>
            )}
          </div>
        ) : (
          /* Spoken video analysis */
          <div className="space-y-3">
            {/* Hook */}
            <Card className="p-3 border-amber-500/30 bg-amber-500/5">
              <div className="flex items-center gap-2 mb-1.5">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">Hook</span>
              </div>
              <p className="text-sm leading-relaxed" data-testid="analysis-hook">{analysis.hook || "—"}</p>
            </Card>

            {/* Content and Cuts */}
            {analysis.content_and_cuts.length > 0 && (
              <Card className="p-3 border-blue-500/30 bg-blue-500/5">
                <div className="flex items-center gap-2 mb-2">
                  <Scissors className="w-4 h-4 text-blue-500" />
                  <span className="text-xs font-bold text-blue-500 uppercase tracking-wider">Contenuto e Tagli</span>
                </div>
                <div className="space-y-1" data-testid="analysis-content">
                  {analysis.content_and_cuts.map((item, i) => (
                    item.type === "cut" ? (
                      <div key={i} className="flex items-center gap-2 py-0.5">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest px-2">Taglio</span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                    ) : (
                      <p key={i} className="text-xs leading-relaxed pl-2 border-l-2 border-blue-500/30">{item.text}</p>
                    )
                  ))}
                </div>
              </Card>
            )}

            {/* CTA */}
            <Card className="p-3 border-green-500/30 bg-green-500/5">
              <div className="flex items-center gap-2 mb-1.5">
                <MessageSquare className="w-4 h-4 text-green-500" />
                <span className="text-xs font-bold text-green-500 uppercase tracking-wider">CTA</span>
              </div>
              <p className="text-sm leading-relaxed" data-testid="analysis-cta">{analysis.cta || "—"}</p>
            </Card>

            {/* Music if available on spoken video too */}
            {analysis.music && (
              <Card className="p-3 border-pink-500/30 bg-pink-500/5">
                <div className="flex items-center gap-2 mb-1.5">
                  <Music className="w-4 h-4 text-pink-500" />
                  <span className="text-xs font-bold text-pink-500 uppercase tracking-wider">Musica</span>
                </div>
                <p className="text-sm">{analysis.music}</p>
              </Card>
            )}

            {/* Description */}
            {analysis.description && (
              <Card className="p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-bold uppercase tracking-wider">Descrizione</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">{analysis.description}</p>
              </Card>
            )}
          </div>
        )}

        {/* Hashtags (common to both) */}
        {analysis.hashtags.length > 0 && (
          <div className="mt-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Hash className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs font-bold uppercase tracking-wider">Hashtag</span>
            </div>
            <div className="flex flex-wrap gap-1.5" data-testid="analysis-hashtags">
              {analysis.hashtags.map((h, i) => (
                <span key={i} className="px-2 py-0.5 rounded-full bg-muted text-[10px] font-medium">#{h}</span>
              ))}
            </div>
          </div>
        )}

        {/* Full Transcription (collapsible) */}
        {analysis.transcription && !analysis.is_music_only && (
          <details className="group mt-3">
            <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 py-2">
              <ChevronRight className="w-3 h-3 group-open:rotate-90 transition-transform" />
              Trascrizione completa
            </summary>
            <Card className="p-3 mt-1">
              <p className="text-[11px] text-muted-foreground leading-relaxed whitespace-pre-wrap">{analysis.transcription}</p>
            </Card>
          </details>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

/* ===== MAIN PAGE ===== */
export default function VideoAnalysis() {
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [urlInput, setUrlInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<"competitors" | "analyses">("competitors");

  // Competitor profiles + content
  const [profiles, setProfiles] = useState<CompetitorProfile[]>([]);
  const [profileContent, setProfileContent] = useState<Record<string, ContentItem[]>>({});
  const [loadingProfiles, setLoadingProfiles] = useState(false);

  // Saved analyses
  const [analyses, setAnalyses] = useState<AnalysisResult[]>([]);
  const [loadingAnalyses, setLoadingAnalyses] = useState(false);

  const clientId = selectedClient?.id;
  const autoAnalyzeRef = useRef(false);

  // Load competitor profiles and their top content
  const loadCompetitors = useCallback(async () => {
    if (!clientId) return;
    setLoadingProfiles(true);
    try {
      const [profs, rank] = await Promise.all([
        callBackendApi<CompetitorProfile[]>(`/api/competitors/profiles/list/${clientId}`, {}),
        callBackendApi<{ ranking: ContentItem[] }>(`/api/competitors/ranking/${clientId}`, {}),
      ]);
      setProfiles(profs || []);
      const allContent = rank?.ranking || [];
      const grouped: Record<string, ContentItem[]> = {};
      for (const item of allContent) {
        if (!grouped[item.profile_id]) grouped[item.profile_id] = [];
        if (grouped[item.profile_id].length < 3) grouped[item.profile_id].push(item);
      }
      setProfileContent(grouped);
    } catch { /* ignore */ }
    setLoadingProfiles(false);
  }, [clientId]);

  // Load saved analyses
  const loadAnalyses = useCallback(async () => {
    if (!clientId) return;
    setLoadingAnalyses(true);
    try {
      const data = await callBackendApi<{ analyses: AnalysisResult[] }>(`/api/video/analyses/${clientId}`, {}, "GET");
      setAnalyses(data?.analyses || []);
    } catch { /* ignore */ }
    setLoadingAnalyses(false);
  }, [clientId]);

  useEffect(() => {
    loadCompetitors();
    loadAnalyses();
  }, [loadCompetitors, loadAnalyses]);

  // Auto-analyze from URL param (coming from Competitors page)
  useEffect(() => {
    const urlParam = searchParams.get("url");
    if (urlParam && clientId && !autoAnalyzeRef.current) {
      autoAnalyzeRef.current = true;
      setUrlInput(urlParam);
      setSearchParams({}, { replace: true });
      handleAnalyze(urlParam);
    }
  }, [searchParams, clientId]);

  const handleAnalyze = async (url: string) => {
    if (!url.trim() || !clientId) return;
    setAnalyzing(true);
    // Switch to analyses tab to show progress
    setActiveTab("analyses");
    try {
      const platform = url.includes("instagram") ? "instagram" : url.includes("youtube") ? "youtube" : "tiktok";
      await callBackendApi<AnalysisResult>("/api/video/analyze", {
        video_url: url.trim(),
        platform,
        client_id: clientId,
      });
      toast({ title: "Analisi completata e salvata!" });
      setUrlInput("");
      await loadAnalyses();
    } catch (e: any) {
      toast({ title: "Errore analisi", description: e.message, variant: "destructive" });
    }
    setAnalyzing(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await callBackendApi(`/api/video/analyses/${id}`, {}, "DELETE");
      setAnalyses(prev => prev.filter(a => a.id !== id));
      toast({ title: "Analisi eliminata" });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
  };

  const handleRename = async (id: string, title: string) => {
    try {
      await callBackendApi(`/api/video/analyses/${id}`, { title }, "PUT");
      setAnalyses(prev => prev.map(a => a.id === id ? { ...a, title } : a));
      toast({ title: "Titolo aggiornato" });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
  };

  if (!selectedClient) {
    return (
      <div className="flex items-center justify-center py-20">
        <Card className="p-8 text-center space-y-3 border-dashed">
          <Scissors className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-muted-foreground">Seleziona un brand per analizzare i video</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto space-y-5" data-testid="video-analysis-page">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
          <Scissors className="w-5 h-5 text-amber-500" />
        </div>
        <div>
          <h1 className="text-xl font-heading font-bold" data-testid="video-analysis-title">Analisi Video</h1>
          <p className="text-muted-foreground text-sm">Estrai la struttura dei video: Hook, Contenuto, Tagli e CTA</p>
        </div>
      </div>

      {/* URL input */}
      <div className="flex gap-2">
        <Input
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Incolla link video TikTok, Instagram o YouTube..."
          className="flex-1"
          data-testid="video-url-input"
          onKeyDown={(e) => e.key === "Enter" && handleAnalyze(urlInput)}
        />
        <Button onClick={() => handleAnalyze(urlInput)} disabled={analyzing || !urlInput.trim()} className="gap-2 shrink-0" data-testid="analyze-btn">
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
          Analizza
        </Button>
      </div>

      {/* Analyzing overlay */}
      <AnimatePresence>
        {analyzing && (
          <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card className="p-6 text-center space-y-3 border-primary/20">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Analisi in corso...</p>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <p>1. Download video</p>
                <p>2. Estrazione audio</p>
                <p>3. Trascrizione Whisper AI</p>
                <p>4. Analisi struttura con Claude</p>
              </div>
              <p className="text-[10px] text-muted-foreground/60">Potrebbe richiedere 30-90 secondi</p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tab Toggle */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50 w-fit" data-testid="analysis-tabs">
        <button
          onClick={() => setActiveTab("competitors")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
            activeTab === "competitors" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="tab-competitors"
        >
          <Users className="w-4 h-4" />
          Competitors
          {profiles.length > 0 && <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", activeTab === "competitors" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>{profiles.length}</span>}
        </button>
        <button
          onClick={() => setActiveTab("analyses")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
            activeTab === "analyses" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="tab-analyses"
        >
          <FileText className="w-4 h-4" />
          Analisi Effettuate
          {analyses.length > 0 && <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full", activeTab === "analyses" ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>{analyses.length}</span>}
        </button>
      </div>

      {/* Tab Content */}
      <AnimatePresence mode="wait">
        {activeTab === "competitors" ? (
          <motion.div key="competitors" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.15 }}>
            <p className="text-sm font-medium text-muted-foreground mb-3">Seleziona un video dai tuoi competitor per analizzarlo:</p>

            {loadingProfiles ? (
              <div className="space-y-4">
                {[1, 2].map(i => <Skeleton key={i} className="h-48 rounded-xl" />)}
              </div>
            ) : profiles.length === 0 ? (
              <Card className="p-8 text-center border-dashed space-y-2">
                <Users className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                <p className="text-muted-foreground text-sm">Nessun competitor aggiunto.</p>
                <p className="text-muted-foreground text-xs">Vai alla pagina Competitors per aggiungere profili da monitorare.</p>
              </Card>
            ) : (
              <div className="space-y-4" data-testid="competitor-profiles-list">
                {profiles.map(profile => {
                  const topContent = profileContent[profile.id] || [];
                  return (
                    <Card key={profile.id} className="p-4 bg-card/80" data-testid={`comp-profile-${profile.id}`}>
                      {/* Profile header */}
                      <div className="flex items-center gap-3 mb-3">
                        <ProfileAvatar src={profile.avatar_url} username={profile.username} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <PlatformIcon platform={profile.platform} className="w-4 h-4" />
                            <h3 className="font-semibold text-sm truncate">{profile.display_name}</h3>
                          </div>
                          <div className="flex items-center gap-3 mt-0.5">
                            <span className="text-xs text-muted-foreground">@{profile.username}</span>
                            {profile.followers && <span className="text-xs"><span className="font-semibold">{profile.followers}</span> <span className="text-muted-foreground">follower</span></span>}
                          </div>
                        </div>
                      </div>

                      {/* Top 3 videos */}
                      {topContent.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {topContent.map(item => (
                            <VideoSelectCard key={item.id} item={item} onAnalyze={handleAnalyze} analyzing={analyzing} />
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-3">Nessun contenuto. Aggiorna il profilo nella pagina Competitors.</p>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div key="analyses" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.15 }}>
            {loadingAnalyses ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
              </div>
            ) : analyses.length === 0 ? (
              <Card className="p-8 text-center border-dashed space-y-2">
                <Scissors className="w-8 h-8 text-muted-foreground/30 mx-auto" />
                <p className="text-muted-foreground text-sm">Nessuna analisi effettuata.</p>
                <p className="text-muted-foreground text-xs">Incolla un link sopra o seleziona un video dai competitor.</p>
              </Card>
            ) : (
              <Accordion type="single" collapsible className="space-y-0" data-testid="analyses-accordion">
                {analyses.map(analysis => (
                  <AnalysisAccordionItem
                    key={analysis.id}
                    analysis={analysis}
                    onDelete={handleDelete}
                    onRename={handleRename}
                  />
                ))}
              </Accordion>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
