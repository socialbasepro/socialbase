import { useState, useEffect } from "react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { callBackendApi } from "@/lib/supabaseProxy";
import {
  Download, Trash2, ChevronDown, ChevronUp, Play, Music, Hash,
  FileText, Loader2, Video, MessageSquare, Target,
  Scissors, Eye, Sparkles,
} from "lucide-react";

interface Analysis {
  id: string;
  hook: string;
  content_and_cuts: { text: string; type: string }[];
  cta: string;
  description: string;
  hashtags: string[];
  thumbnail_url: string;
  username: string;
  duration: number;
  video_url: string;
  direct_video_url: string;
  platform: string;
  is_music_only: boolean;
  music: string;
  copy: string;
  visual_concept: string;
  title: string;
  created_at: string;
  client_id: string;
  stats?: { views: number; likes: number; comments: number; shares: number };
}

interface MyContent {
  hook: string;
  contentBlocks: string[];
  cta: string;
  hashtags: string;
  music: string;
  notes: string;
}

const EMPTY_CONTENT: MyContent = { hook: "", contentBlocks: [""], cta: "", hashtags: "", music: "", notes: "" };

export default function PEDWorkspace() {
  const { selectedClient } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [myContents, setMyContents] = useState<Record<string, MyContent>>({});

  useEffect(() => {
    if (!selectedClient?.id) return;
    setLoading(true);
    callBackendApi<{ analyses: Analysis[] }>(`/api/video/analyses/${selectedClient.id}`, {}, "GET")
      .then(data => {
        const list = data?.analyses || [];
        setAnalyses(list);
        const saved = localStorage.getItem(`ped-workspace-${selectedClient.id}`);
        if (saved) {
          try { setMyContents(JSON.parse(saved)); } catch {}
        }
      })
      .catch(() => toast({ title: "Errore", description: "Impossibile caricare le analisi", variant: "destructive" }))
      .finally(() => setLoading(false));
  }, [selectedClient?.id]);

  // Persist myContents to localStorage
  useEffect(() => {
    if (!selectedClient?.id) return;
    localStorage.setItem(`ped-workspace-${selectedClient.id}`, JSON.stringify(myContents));
  }, [myContents, selectedClient?.id]);

  const getMyContent = (id: string): MyContent => myContents[id] || { ...EMPTY_CONTENT };

  const updateMyContent = (id: string, field: keyof MyContent, value: string | string[]) => {
    setMyContents(prev => ({
      ...prev,
      [id]: { ...getMyContent(id), [field]: value },
    }));
  };

  const updateContentBlock = (id: string, idx: number, value: string) => {
    const mc = getMyContent(id);
    const blocks = [...mc.contentBlocks];
    blocks[idx] = value;
    updateMyContent(id, "contentBlocks", blocks);
  };

  const addContentBlock = (id: string) => {
    const mc = getMyContent(id);
    updateMyContent(id, "contentBlocks", [...mc.contentBlocks, ""]);
  };

  const removeAnalysis = (id: string) => {
    callBackendApi(`/api/video/analyses/${selectedClient?.id}/${id}`, {}, "DELETE")
      .then(() => {
        setAnalyses(prev => prev.filter(a => a.id !== id));
        setMyContents(prev => { const n = { ...prev }; delete n[id]; return n; });
        toast({ title: "Rimosso" });
      })
      .catch(() => toast({ title: "Errore", variant: "destructive" }));
  };

  const exportPDF = (analysis: Analysis) => {
    const mc = getMyContent(analysis.id);
    const inspoContent = analysis.content_and_cuts.filter(c => c.type === "content").map(c => c.text);

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PED - ${analysis.title}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #1a1a1a; padding: 32px; max-width: 1000px; margin: 0 auto; }
  h1 { font-size: 20px; margin-bottom: 4px; }
  .subtitle { color: #888; font-size: 12px; margin-bottom: 24px; }
  .columns { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
  .col { border: 1px solid #e0e0e0; border-radius: 12px; padding: 20px; }
  .col-title { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 2px solid #e0e0e0; }
  .col-left .col-title { color: #7c3aed; border-color: #7c3aed; }
  .col-right .col-title { color: #059669; border-color: #059669; }
  .field { margin-bottom: 14px; }
  .field-label { font-size: 11px; font-weight: 600; color: #888; text-transform: uppercase; letter-spacing: 0.3px; margin-bottom: 4px; }
  .field-value { font-size: 13px; line-height: 1.6; white-space: pre-wrap; }
  .field-empty { font-size: 13px; color: #ccc; font-style: italic; }
  .hashtags { color: #2563eb; font-size: 12px; }
  .meta { font-size: 11px; color: #888; margin-bottom: 16px; display: flex; gap: 12px; flex-wrap: wrap; }
  @media print { body { padding: 16px; } .col { break-inside: avoid; } }
</style></head><body>
<h1>PED - Workspace</h1>
<p class="subtitle">@${analysis.username} · ${analysis.platform} · ${new Date().toLocaleDateString("it-IT")}</p>
<div class="meta">
  <span>Durata: ${Math.floor(analysis.duration / 60)}:${String(analysis.duration % 60).padStart(2, "0")}</span>
  ${analysis.music ? `<span>Musica: ${analysis.music}</span>` : ""}
  ${analysis.stats ? `<span>${analysis.stats.views?.toLocaleString()} views</span>` : ""}
</div>
<div class="columns">
  <div class="col col-left">
    <div class="col-title">Ispirazione</div>
    <div class="field"><div class="field-label">Hook</div><div class="field-value">${analysis.hook || "-"}</div></div>
    ${inspoContent.map((c, i) => `<div class="field"><div class="field-label">Contenuto ${i + 1}</div><div class="field-value">${c}</div></div>`).join("")}
    <div class="field"><div class="field-label">CTA</div><div class="field-value">${analysis.cta || "-"}</div></div>
    <div class="field"><div class="field-label">Hashtag</div><div class="hashtags">${(analysis.hashtags || []).map(h => "#" + h).join(" ") || "-"}</div></div>
    ${analysis.music ? `<div class="field"><div class="field-label">Musica</div><div class="field-value">${analysis.music}</div></div>` : ""}
  </div>
  <div class="col col-right">
    <div class="col-title">Il Mio Contenuto</div>
    <div class="field"><div class="field-label">Hook</div><div class="${mc.hook ? "field-value" : "field-empty"}">${mc.hook || "Non compilato"}</div></div>
    ${mc.contentBlocks.map((b, i) => `<div class="field"><div class="field-label">Contenuto ${i + 1}</div><div class="${b ? "field-value" : "field-empty"}">${b || "Non compilato"}</div></div>`).join("")}
    <div class="field"><div class="field-label">CTA</div><div class="${mc.cta ? "field-value" : "field-empty"}">${mc.cta || "Non compilato"}</div></div>
    <div class="field"><div class="field-label">Hashtag</div><div class="${mc.hashtags ? "hashtags" : "field-empty"}">${mc.hashtags || "Non compilato"}</div></div>
    ${mc.music ? `<div class="field"><div class="field-label">Musica</div><div class="field-value">${mc.music}</div></div>` : ""}
    ${mc.notes ? `<div class="field"><div class="field-label">Note</div><div class="field-value">${mc.notes}</div></div>` : ""}
  </div>
</div>
</body></html>`;

    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) { w.onload = () => { setTimeout(() => { w.print(); URL.revokeObjectURL(url); }, 300); }; }
  };

  if (!selectedClient) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">PED</h1>
        <p className="text-muted-foreground text-sm">Seleziona un brand dal menu in alto per iniziare.</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" data-testid="ped-workspace-title">PED</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Workspace creativo — Contenuti integrati da Analizza con spazio per creare i tuoi.
        </p>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : analyses.length === 0 ? (
        <div className="text-center py-20 space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-primary/5 flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8 text-primary/30" />
          </div>
          <p className="text-muted-foreground">Nessuna analisi integrata</p>
          <p className="text-muted-foreground/60 text-xs max-w-md mx-auto">
            Vai su <strong>Analizza &gt; Analisi Video</strong> e clicca il pulsante <strong>PED</strong> per integrare un contenuto qui.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {analyses.map((a, i) => {
            const isOpen = expandedId === a.id;
            const mc = getMyContent(a.id);
            const inspoContent = a.content_and_cuts?.filter(c => c.type === "content") || [];

            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card className="overflow-hidden border-border/50 transition-shadow hover:shadow-md" data-testid={`ped-item-${a.id}`}>
                  {/* Header row — always visible */}
                  <div
                    className="flex items-center gap-3 p-3 cursor-pointer select-none"
                    onClick={() => setExpandedId(isOpen ? null : a.id)}
                    data-testid={`ped-toggle-${a.id}`}
                  >
                    {/* Thumbnail */}
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-muted">
                      {a.thumbnail_url ? (
                        <img src={a.thumbnail_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="w-5 h-5 text-muted-foreground/30" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">@{a.username}</p>
                      <p className="text-xs text-muted-foreground truncate">{a.hook?.slice(0, 80) || a.title?.slice(0, 80)}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Play className="w-2.5 h-2.5" />
                        {Math.floor(a.duration / 60)}:{String(a.duration % 60).padStart(2, "0")}
                      </Badge>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); exportPDF(a); }} data-testid={`pdf-${a.id}`} title="Scarica PDF">
                        <Download className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive/50 hover:text-destructive" onClick={(e) => { e.stopPropagation(); removeAnalysis(a.id); }} data-testid={`delete-ped-${a.id}`} title="Rimuovi">
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                      {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                    </div>
                  </div>

                  {/* Expanded: two-column workspace */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-border/30 p-4">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* LEFT — Ispirazione */}
                            <div className="space-y-4" data-testid={`inspo-col-${a.id}`}>
                              <div className="flex items-center gap-2 pb-2 border-b border-primary/20">
                                <Eye className="w-4 h-4 text-primary" />
                                <span className="text-sm font-semibold text-primary uppercase tracking-wide">Ispirazione</span>
                              </div>

                              {/* Video preview */}
                              {a.direct_video_url && (
                                <div className="rounded-xl overflow-hidden bg-black aspect-[9/16] max-h-[280px] w-auto mx-auto">
                                  <video
                                    src={a.direct_video_url}
                                    controls
                                    preload="metadata"
                                    playsInline
                                    className="w-full h-full object-contain"
                                    poster={a.thumbnail_url}
                                  />
                                </div>
                              )}

                              {/* Hook */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <MessageSquare className="w-3 h-3 text-primary/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">Hook</span>
                                </div>
                                <p className="text-sm leading-relaxed bg-muted/30 rounded-lg p-3">{a.hook || "—"}</p>
                              </div>

                              {/* Content blocks */}
                              {inspoContent.map((c, ci) => (
                                <div key={ci}>
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <FileText className="w-3 h-3 text-primary/60" />
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Contenuto {ci + 1}</span>
                                  </div>
                                  <p className="text-sm leading-relaxed bg-muted/30 rounded-lg p-3">{c.text}</p>
                                </div>
                              ))}

                              {/* CTA */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Target className="w-3 h-3 text-primary/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">CTA</span>
                                </div>
                                <p className="text-sm leading-relaxed bg-muted/30 rounded-lg p-3">{a.cta || "—"}</p>
                              </div>

                              {/* Hashtags */}
                              {a.hashtags?.length > 0 && (
                                <div>
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <Hash className="w-3 h-3 text-primary/60" />
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Hashtag</span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {a.hashtags.map(h => (
                                      <Badge key={h} variant="secondary" className="text-[10px]">#{h}</Badge>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Music */}
                              {a.music && (
                                <div>
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <Music className="w-3 h-3 text-primary/60" />
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Musica</span>
                                  </div>
                                  <p className="text-sm bg-muted/30 rounded-lg p-3">{a.music}</p>
                                </div>
                              )}
                            </div>

                            {/* RIGHT — Il mio contenuto */}
                            <div className="space-y-4" data-testid={`my-col-${a.id}`}>
                              <div className="flex items-center gap-2 pb-2 border-b border-emerald-500/20">
                                <Sparkles className="w-4 h-4 text-emerald-500" />
                                <span className="text-sm font-semibold text-emerald-500 uppercase tracking-wide">Il Mio Contenuto</span>
                              </div>

                              {/* My Hook */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <MessageSquare className="w-3 h-3 text-emerald-500/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">Il mio Hook</span>
                                </div>
                                <Textarea
                                  value={mc.hook}
                                  onChange={(e) => updateMyContent(a.id, "hook", e.target.value)}
                                  placeholder="Scrivi il tuo hook..."
                                  className="min-h-[60px] text-sm resize-none"
                                  data-testid={`my-hook-${a.id}`}
                                />
                              </div>

                              {/* My content blocks */}
                              {mc.contentBlocks.map((block, bi) => (
                                <div key={bi}>
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <FileText className="w-3 h-3 text-emerald-500/60" />
                                    <span className="text-[11px] font-semibold text-muted-foreground uppercase">Il mio Contenuto {bi + 1}</span>
                                  </div>
                                  <Textarea
                                    value={block}
                                    onChange={(e) => updateContentBlock(a.id, bi, e.target.value)}
                                    placeholder={`Scrivi il contenuto ${bi + 1}...`}
                                    className="min-h-[60px] text-sm resize-none"
                                    data-testid={`my-content-${a.id}-${bi}`}
                                  />
                                </div>
                              ))}
                              <Button variant="ghost" size="sm" className="text-xs gap-1 text-emerald-500" onClick={() => addContentBlock(a.id)}>
                                + Aggiungi blocco
                              </Button>

                              {/* My CTA */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Target className="w-3 h-3 text-emerald-500/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">La mia CTA</span>
                                </div>
                                <Textarea
                                  value={mc.cta}
                                  onChange={(e) => updateMyContent(a.id, "cta", e.target.value)}
                                  placeholder="Scrivi la tua call to action..."
                                  className="min-h-[50px] text-sm resize-none"
                                  data-testid={`my-cta-${a.id}`}
                                />
                              </div>

                              {/* My Hashtags */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Hash className="w-3 h-3 text-emerald-500/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">I miei Hashtag</span>
                                </div>
                                <Input
                                  value={mc.hashtags}
                                  onChange={(e) => updateMyContent(a.id, "hashtags", e.target.value)}
                                  placeholder="#hashtag1 #hashtag2 ..."
                                  className="text-sm"
                                  data-testid={`my-hashtags-${a.id}`}
                                />
                              </div>

                              {/* My Music */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Music className="w-3 h-3 text-emerald-500/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">La mia Musica</span>
                                </div>
                                <Input
                                  value={mc.music}
                                  onChange={(e) => updateMyContent(a.id, "music", e.target.value)}
                                  placeholder="Nome traccia audio..."
                                  className="text-sm"
                                  data-testid={`my-music-${a.id}`}
                                />
                              </div>

                              {/* Notes */}
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Scissors className="w-3 h-3 text-emerald-500/60" />
                                  <span className="text-[11px] font-semibold text-muted-foreground uppercase">Note / Appunti</span>
                                </div>
                                <Textarea
                                  value={mc.notes}
                                  onChange={(e) => updateMyContent(a.id, "notes", e.target.value)}
                                  placeholder="Appunti su tagli, timing, visual..."
                                  className="min-h-[50px] text-sm resize-none"
                                  data-testid={`my-notes-${a.id}`}
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
