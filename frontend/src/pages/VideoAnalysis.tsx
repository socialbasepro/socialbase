import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Play, Loader2, ChevronRight, Hash, FileText, Scissors,
  MessageSquare, Zap, ExternalLink, Clock, Instagram, Youtube,
} from "lucide-react";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" />
    </svg>
  );
}

type ContentAndCut = { text: string; type: "content" | "cut" };
type AnalysisResult = {
  hook: string;
  content_and_cuts: ContentAndCut[];
  cta: string;
  description: string;
  hashtags: string[];
  transcription: string;
  thumbnail_url: string;
  username: string;
  duration: number;
};

type CompetitorVideo = {
  id: string; url: string; username: string; platform: string;
  description: string; cover_url: string | null;
  likes: number; plays: number; engagement: number;
};

export default function VideoAnalysis() {
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();

  const [urlInput, setUrlInput] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [panelOpen, setPanelOpen] = useState(true);

  // Competitor videos for selection
  const [competitorVideos, setCompetitorVideos] = useState<CompetitorVideo[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);

  // Load competitor videos
  useEffect(() => {
    if (!selectedClient?.id) return;
    setLoadingVideos(true);
    callBackendApi<{ ranking: CompetitorVideo[] }>(`/api/competitors/ranking/${selectedClient.id}`, {})
      .then(data => {
        setCompetitorVideos((data?.ranking || []).slice(0, 20));
      })
      .catch(() => {})
      .finally(() => setLoadingVideos(false));
  }, [selectedClient?.id]);

  const handleAnalyze = async (url: string) => {
    if (!url.trim()) return;
    setAnalyzing(true);
    setResult(null);
    setPanelOpen(true);
    setSelectedVideo(url);
    try {
      const platform = url.includes("instagram") ? "instagram" : url.includes("youtube") ? "youtube" : "tiktok";
      const data = await callBackendApi<AnalysisResult>("/api/video/analyze", {
        video_url: url.trim(),
        platform,
      });
      setResult(data);
      toast({ title: "Analisi completata!" });
    } catch (e: any) {
      toast({ title: "Errore analisi", description: e.message, variant: "destructive" });
    }
    setAnalyzing(false);
  };

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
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
    <div className="flex gap-4 h-[calc(100vh-80px)]" data-testid="video-analysis-page">
      {/* Left: Video selection + preview */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="h-9 w-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Scissors className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h1 className="text-xl font-heading font-bold" data-testid="video-analysis-title">Analisi Video</h1>
            <p className="text-muted-foreground text-sm">Estrai la struttura dei video: Hook, Contenuto, Tagli e CTA</p>
          </div>
        </div>

        {/* URL input */}
        <div className="flex gap-2 mb-4 shrink-0">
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

        {/* Video preview area */}
        <div className="flex-1 overflow-y-auto space-y-4">
          {/* Analyzing overlay */}
          {analyzing && (
            <Card className="p-8 text-center space-y-3">
              <Loader2 className="w-10 h-10 animate-spin text-primary mx-auto" />
              <p className="font-heading font-semibold">Analisi in corso...</p>
              <div className="text-sm text-muted-foreground space-y-1">
                <p>1. Download video</p>
                <p>2. Estrazione audio</p>
                <p>3. Trascrizione Whisper AI</p>
                <p>4. Analisi struttura con Claude</p>
              </div>
              <p className="text-xs text-muted-foreground/60">Potrebbe richiedere 30-90 secondi</p>
            </Card>
          )}

          {/* Result thumbnail/video */}
          {result && !analyzing && (
            <Card className="overflow-hidden">
              {result.thumbnail_url ? (
                <div className="relative aspect-video bg-muted">
                  <img src={result.thumbnail_url} alt="" className="w-full h-full object-cover" />
                  <div className="absolute bottom-2 left-2 flex items-center gap-2">
                    {result.username && (
                      <span className="px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs font-medium">
                        @{result.username}
                      </span>
                    )}
                    {result.duration > 0 && (
                      <span className="px-2 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-xs flex items-center gap-1">
                        <Clock className="w-3 h-3" />{formatDuration(result.duration)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="aspect-video bg-muted flex items-center justify-center">
                  <Play className="w-12 h-12 text-muted-foreground/30" />
                </div>
              )}
            </Card>
          )}

          {/* Competitor videos grid */}
          {!analyzing && !result && (
            <>
              <p className="text-sm font-medium text-muted-foreground">Oppure seleziona dai tuoi competitor:</p>
              {loadingVideos ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[1,2,3,4,5,6,7,8].map(i => <Skeleton key={i} className="aspect-[9/16] rounded-xl" />)}
                </div>
              ) : competitorVideos.length === 0 ? (
                <Card className="p-6 text-center border-dashed">
                  <p className="text-muted-foreground text-sm">Nessun video competitor disponibile. Aggiungi competitor nella pagina Competitors.</p>
                </Card>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3" data-testid="competitor-videos-grid">
                  {competitorVideos.map(v => (
                    <button
                      key={v.id}
                      onClick={() => { setUrlInput(v.url); handleAnalyze(v.url); }}
                      className={cn(
                        "relative aspect-[9/16] rounded-xl overflow-hidden bg-muted/30 group text-left transition-all border-2",
                        selectedVideo === v.url ? "border-primary" : "border-transparent hover:border-primary/30"
                      )}
                      data-testid={`comp-video-${v.id}`}
                    >
                      {v.cover_url ? (
                        <img src={v.cover_url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Play className="w-6 h-6 text-muted-foreground/30" /></div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-2">
                        <p className="text-[10px] text-white/80 font-medium">@{v.username}</p>
                        <p className="text-[9px] text-white/60">{v.likes > 0 ? `${(v.likes/1000).toFixed(1)}K` : ""}</p>
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                          <Scissors className="w-4 h-4 text-primary-foreground" />
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right: Analysis panel (collapsible) */}
      <AnimatePresence>
        {panelOpen && result && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 420, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="shrink-0 overflow-hidden"
          >
            <div className="w-[420px] h-full overflow-y-auto space-y-4 pl-4 border-l border-border/40">
              {/* Panel header */}
              <div className="flex items-center justify-between sticky top-0 bg-background/80 backdrop-blur-sm py-2 z-10">
                <h2 className="text-lg font-heading font-bold">Struttura Video</h2>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setPanelOpen(false)}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>

              {/* HOOK */}
              <Card className="p-4 border-amber-500/30 bg-amber-500/5">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-amber-500" />
                  <span className="text-sm font-bold text-amber-500 uppercase tracking-wider">Hook</span>
                </div>
                <p className="text-sm leading-relaxed" data-testid="analysis-hook">{result.hook || "—"}</p>
              </Card>

              {/* CONTENUTO E TAGLI */}
              <Card className="p-4 border-blue-500/30 bg-blue-500/5">
                <div className="flex items-center gap-2 mb-3">
                  <Scissors className="w-4 h-4 text-blue-500" />
                  <span className="text-sm font-bold text-blue-500 uppercase tracking-wider">Contenuto e Tagli</span>
                </div>
                <div className="space-y-1.5" data-testid="analysis-content">
                  {result.content_and_cuts.length > 0 ? result.content_and_cuts.map((item, i) => (
                    item.type === "cut" ? (
                      <div key={i} className="flex items-center gap-2 py-1">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest px-2">Taglio</span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                    ) : (
                      <p key={i} className="text-sm leading-relaxed pl-2 border-l-2 border-blue-500/30">{item.text}</p>
                    )
                  )) : (
                    <p className="text-sm text-muted-foreground">Nessun contenuto estratto</p>
                  )}
                </div>
              </Card>

              {/* CTA */}
              <Card className="p-4 border-green-500/30 bg-green-500/5">
                <div className="flex items-center gap-2 mb-2">
                  <MessageSquare className="w-4 h-4 text-green-500" />
                  <span className="text-sm font-bold text-green-500 uppercase tracking-wider">CTA</span>
                </div>
                <p className="text-sm leading-relaxed" data-testid="analysis-cta">{result.cta || "—"}</p>
              </Card>

              {/* Description */}
              {result.description && (
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-bold uppercase tracking-wider">Descrizione</span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed" data-testid="analysis-description">{result.description}</p>
                </Card>
              )}

              {/* Hashtags */}
              {result.hashtags.length > 0 && (
                <Card className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Hash className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-bold uppercase tracking-wider">Hashtag</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5" data-testid="analysis-hashtags">
                    {result.hashtags.map((h, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium">#{h}</span>
                    ))}
                  </div>
                </Card>
              )}

              {/* Full Transcription (collapsible) */}
              {result.transcription && (
                <details className="group">
                  <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-2 py-2">
                    <ChevronRight className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" />
                    Trascrizione completa
                  </summary>
                  <Card className="p-4 mt-1">
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap" data-testid="analysis-transcription">{result.transcription}</p>
                  </Card>
                </details>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Panel toggle button (when closed) */}
      {result && !panelOpen && (
        <button
          onClick={() => setPanelOpen(true)}
          className="fixed right-3 top-1/2 -translate-y-1/2 w-8 h-20 rounded-l-xl bg-card border border-border/50 flex items-center justify-center hover:bg-muted transition-colors z-20"
          data-testid="open-panel-btn"
        >
          <ChevronRight className="w-4 h-4 rotate-180" />
        </button>
      )}
    </div>
  );
}
