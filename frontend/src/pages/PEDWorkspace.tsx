import { useState, useEffect } from "react";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { callBackendApi } from "@/lib/supabaseProxy";
import {
  Download, Trash2, Play, Music, Hash, Plus,
  Loader2, Video, MessageSquare, Target, Pencil,
  Sparkles, ChevronDown, ChevronUp, Check, X,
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
  title: string;
  created_at: string;
  client_id: string;
}

interface UserContent {
  id: string;
  inspiredBy: string | null; // analysis ID
  hook: string;
  body: string;
  cta: string;
  hashtags: string;
  music: string;
  notes: string;
  createdAt: string;
}

const STORAGE_KEY = (clientId: string) => `ped-contents-${clientId}`;

export default function PEDWorkspace() {
  const { selectedClient } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const { maxPedContents, planLabel, loading: planLoading } = usePlanLimits();

  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [contents, setContents] = useState<UserContent[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [expandedAnalysis, setExpandedAnalysis] = useState<string | null>(null);

  // Load analyses
  useEffect(() => {
    if (!selectedClient?.id) return;
    setLoading(true);
    callBackendApi<{ analyses: Analysis[] }>(`/api/video/analyses/${selectedClient.id}`, {}, "GET")
      .then(data => setAnalyses(data?.analyses || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedClient?.id]);

  // Load/save user contents from localStorage
  useEffect(() => {
    if (!selectedClient?.id) return;
    const saved = localStorage.getItem(STORAGE_KEY(selectedClient.id));
    if (saved) try { setContents(JSON.parse(saved)); } catch {}
  }, [selectedClient?.id]);

  useEffect(() => {
    if (!selectedClient?.id) return;
    localStorage.setItem(STORAGE_KEY(selectedClient.id), JSON.stringify(contents));
  }, [contents, selectedClient?.id]);

  const getAnalysis = (id: string | null) => analyses.find(a => a.id === id);

  const createContent = (analysisId: string | null) => {
    if (contents.length >= maxPedContents) {
      toast({ title: "Limite raggiunto", description: `Puoi creare max ${maxPedContents} contenuti per brand (${planLabel})`, variant: "destructive" });
      return;
    }
    const analysis = analysisId ? getAnalysis(analysisId) : null;
    const contentBlocks = analysis?.content_and_cuts?.filter(c => c.type === "content").map(c => c.text) || [];

    const newContent: UserContent = {
      id: crypto.randomUUID(),
      inspiredBy: analysisId,
      hook: analysis?.hook || "",
      body: contentBlocks.join("\n\n") || "",
      cta: analysis?.cta || "",
      hashtags: analysis?.hashtags?.map(h => `#${h}`).join(" ") || "",
      music: analysis?.music || "",
      notes: "",
      createdAt: new Date().toISOString(),
    };
    setContents(prev => [newContent, ...prev]);
    setEditingId(newContent.id);
    setShowPicker(false);
  };

  const updateContent = (id: string, field: keyof UserContent, value: string) => {
    setContents(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const deleteContent = (id: string) => {
    setContents(prev => prev.filter(c => c.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const exportPDF = (content: UserContent) => {
    const analysis = getAnalysis(content.inspiredBy);
    const brand = selectedClient?.name || "Brand";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PED - ${brand}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 40px; max-width: 700px; margin: 0 auto; color: #1a1a1a; }
  h1 { font-size: 18px; margin-bottom: 4px; }
  .sub { font-size: 12px; color: #888; margin-bottom: 24px; }
  .section { margin-bottom: 20px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700; color: #888; margin-bottom: 6px; }
  .value { font-size: 14px; line-height: 1.7; white-space: pre-wrap; background: #f8f8f8; border-radius: 8px; padding: 12px; }
  .hashtags { color: #2563eb; }
  .inspo { font-size: 11px; color: #999; margin-top: 20px; padding-top: 12px; border-top: 1px solid #eee; }
  @media print { body { padding: 20px; } }
</style></head><body>
<h1>${brand} — Contenuto PED</h1>
<p class="sub">Creato il ${new Date(content.createdAt).toLocaleDateString("it-IT")}${analysis ? ` · Ispirato da @${analysis.username}` : ""}</p>
<div class="section"><div class="label">Hook</div><div class="value">${content.hook || "—"}</div></div>
<div class="section"><div class="label">Contenuto</div><div class="value">${content.body || "—"}</div></div>
<div class="section"><div class="label">CTA</div><div class="value">${content.cta || "—"}</div></div>
<div class="section"><div class="label">Hashtag</div><div class="value hashtags">${content.hashtags || "—"}</div></div>
${content.music ? `<div class="section"><div class="label">Musica</div><div class="value">${content.music}</div></div>` : ""}
${content.notes ? `<div class="section"><div class="label">Note</div><div class="value">${content.notes}</div></div>` : ""}
${analysis ? `<div class="inspo">Ispirato da: @${analysis.username} · ${analysis.platform} · "${analysis.hook?.slice(0, 60)}..."</div>` : ""}
</body></html>`;
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) w.onload = () => setTimeout(() => { w.print(); URL.revokeObjectURL(url); }, 300);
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
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" data-testid="ped-workspace-title">PED</h1>
        <p className="text-muted-foreground text-sm mt-1">Crea contenuti ispirandoti ai video analizzati.</p>
      </div>

      {/* ─── SECTION 1: Video importati ─── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Video importati</h2>
          <Badge variant="outline" className="text-[10px]">{analyses.length} video</Badge>
        </div>

        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : analyses.length === 0 ? (
          <Card className="p-6 text-center border-dashed">
            <Video className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Nessun video importato</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Vai su <strong>Analizza &gt; Analisi Video</strong> e clicca <strong>PED</strong> per importare.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {analyses.map(a => (
              <Card
                key={a.id}
                className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow group"
                onClick={() => setExpandedAnalysis(expandedAnalysis === a.id ? null : a.id)}
                data-testid={`import-card-${a.id}`}
              >
                <div className="aspect-[9/16] max-h-[160px] bg-black relative overflow-hidden">
                  {a.thumbnail_url ? (
                    <img src={a.thumbnail_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><Play className="w-6 h-6 text-white/30" /></div>
                  )}
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                    <p className="text-[10px] text-white font-medium truncate">@{a.username}</p>
                    <p className="text-[9px] text-white/60">{Math.floor(a.duration / 60)}:{String(a.duration % 60).padStart(2, "0")}</p>
                  </div>
                </div>
                <div className="p-2">
                  <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">{a.hook?.slice(0, 80) || a.title?.slice(0, 80)}</p>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Expanded analysis detail */}
        <AnimatePresence>
          {expandedAnalysis && (() => {
            const a = getAnalysis(expandedAnalysis);
            if (!a) return null;
            const contentBlocks = a.content_and_cuts?.filter(c => c.type === "content") || [];
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <Card className="mt-3 p-4 border-primary/20 bg-primary/[0.02]" data-testid={`analysis-detail-${a.id}`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] gap-1"><Play className="w-2.5 h-2.5" /> @{a.username}</Badge>
                      {a.music && <Badge variant="secondary" className="text-[10px] gap-1"><Music className="w-2.5 h-2.5" /> {a.music.slice(0, 30)}</Badge>}
                    </div>
                    <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setExpandedAnalysis(null)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {a.direct_video_url && (
                      <div className="rounded-lg overflow-hidden bg-black aspect-[9/16] max-h-[220px] mx-auto w-full sm:w-auto">
                        <video src={a.direct_video_url} controls preload="metadata" playsInline poster={a.thumbnail_url} className="w-full h-full object-contain" />
                      </div>
                    )}
                    <div className="space-y-3 text-sm">
                      <div><span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">Hook</span><p className="bg-muted/40 rounded-md p-2 text-xs leading-relaxed">{a.hook || "—"}</p></div>
                      {contentBlocks.map((c, i) => (
                        <div key={i}><span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">Contenuto {i + 1}</span><p className="bg-muted/40 rounded-md p-2 text-xs leading-relaxed">{c.text}</p></div>
                      ))}
                      <div><span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">CTA</span><p className="bg-muted/40 rounded-md p-2 text-xs leading-relaxed">{a.cta || "—"}</p></div>
                      {a.hashtags?.length > 0 && (
                        <div className="flex flex-wrap gap-1">{a.hashtags.map(h => <Badge key={h} variant="secondary" className="text-[10px]">#{h}</Badge>)}</div>
                      )}
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </div>

      {/* ─── SECTION 2: I miei contenuti ─── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">I miei contenuti</h2>
          <div className="flex items-center gap-2">
            {!planLoading && <span className="text-[10px] text-muted-foreground">{contents.length}/{maxPedContents} ({planLabel})</span>}
            <Button size="sm" className="gap-1.5 rounded-full h-8 px-4" onClick={() => setShowPicker(true)} disabled={contents.length >= maxPedContents} data-testid="create-content-btn">
              <Plus className="w-3.5 h-3.5" /> Crea contenuto
            </Button>
          </div>
        </div>

        {/* Picker: choose inspiration source */}
        <AnimatePresence>
          {showPicker && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
              <Card className="p-4 mb-4 border-primary/30 bg-primary/[0.02]" data-testid="inspiration-picker">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-medium">Scegli un'ispirazione oppure inizia da zero</p>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={() => setShowPicker(false)}><X className="w-3.5 h-3.5" /></Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-3">
                  {analyses.map(a => (
                    <button
                      key={a.id}
                      className="flex items-center gap-2 p-2 rounded-lg border border-border/50 hover:border-primary/50 hover:bg-primary/5 transition-all text-left"
                      onClick={() => createContent(a.id)}
                      data-testid={`pick-${a.id}`}
                    >
                      <div className="w-10 h-10 rounded-md overflow-hidden bg-black shrink-0">
                        {a.thumbnail_url ? <img src={a.thumbnail_url} alt="" className="w-full h-full object-cover" /> : <Play className="w-4 h-4 text-white/30 m-auto mt-3" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium truncate">@{a.username}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{a.hook?.slice(0, 40)}</p>
                      </div>
                      <Sparkles className="w-3 h-3 text-primary/40 shrink-0" />
                    </button>
                  ))}
                </div>

                <Button variant="outline" size="sm" className="w-full gap-2 text-xs" onClick={() => createContent(null)} data-testid="create-blank-btn">
                  <Plus className="w-3 h-3" /> Crea da zero (senza ispirazione)
                </Button>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Content list */}
        {contents.length === 0 && !showPicker ? (
          <Card className="p-8 text-center border-dashed">
            <Sparkles className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Nessun contenuto creato</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Clicca "Crea contenuto" per iniziare. Puoi usare i video importati come ispirazione.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {contents.map((content, idx) => {
              const isEditing = editingId === content.id;
              const analysis = getAnalysis(content.inspiredBy);

              return (
                <motion.div key={content.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.03 }}>
                  <Card className="overflow-hidden border-border/50 hover:shadow-md transition-shadow" data-testid={`content-${content.id}`}>
                    {/* Header */}
                    <div
                      className="flex items-center gap-3 p-3 cursor-pointer"
                      onClick={() => setEditingId(isEditing ? null : content.id)}
                    >
                      {/* Inspiration thumbnail */}
                      <div className="w-10 h-10 rounded-lg overflow-hidden bg-muted shrink-0">
                        {analysis?.thumbnail_url ? (
                          <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><MessageSquare className="w-4 h-4 text-muted-foreground/30" /></div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-clamp-1">{content.hook || "Contenuto senza hook"}</p>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted-foreground">
                          <span>{new Date(content.createdAt).toLocaleDateString("it-IT")}</span>
                          {analysis && <span className="text-primary/60">Ispirato da @{analysis.username}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); exportPDF(content); }} title="Scarica PDF" data-testid={`pdf-${content.id}`}>
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive/50 hover:text-destructive" onClick={(e) => { e.stopPropagation(); deleteContent(content.id); }} title="Elimina" data-testid={`delete-${content.id}`}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                        {isEditing ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </div>

                    {/* Editing form */}
                    <AnimatePresence>
                      {isEditing && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-border/30 p-4 space-y-4">
                            {/* Inspiration badge */}
                            {analysis && (
                              <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/5 border border-primary/10">
                                <div className="w-8 h-8 rounded overflow-hidden bg-black shrink-0">
                                  {analysis.thumbnail_url && <img src={analysis.thumbnail_url} alt="" className="w-full h-full object-cover" />}
                                </div>
                                <div className="text-xs">
                                  <span className="text-primary font-medium">Ispirato da @{analysis.username}</span>
                                  <p className="text-muted-foreground truncate">{analysis.hook?.slice(0, 60)}</p>
                                </div>
                              </div>
                            )}

                            {/* Form fields */}
                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                <MessageSquare className="w-3 h-3" /> Il mio Hook
                              </label>
                              <Textarea
                                value={content.hook}
                                onChange={e => updateContent(content.id, "hook", e.target.value)}
                                placeholder="Scrivi il tuo hook accattivante..."
                                className="min-h-[60px] text-sm resize-none"
                                data-testid={`hook-${content.id}`}
                              />
                            </div>

                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                <Pencil className="w-3 h-3" /> Il mio Contenuto
                              </label>
                              <Textarea
                                value={content.body}
                                onChange={e => updateContent(content.id, "body", e.target.value)}
                                placeholder="Scrivi il corpo del contenuto..."
                                className="min-h-[100px] text-sm resize-none"
                                data-testid={`body-${content.id}`}
                              />
                            </div>

                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                <Target className="w-3 h-3" /> La mia CTA
                              </label>
                              <Textarea
                                value={content.cta}
                                onChange={e => updateContent(content.id, "cta", e.target.value)}
                                placeholder="Call to action..."
                                className="min-h-[50px] text-sm resize-none"
                                data-testid={`cta-${content.id}`}
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                  <Hash className="w-3 h-3" /> Hashtag
                                </label>
                                <Input
                                  value={content.hashtags}
                                  onChange={e => updateContent(content.id, "hashtags", e.target.value)}
                                  placeholder="#hashtag1 #hashtag2"
                                  className="text-sm"
                                  data-testid={`hashtags-${content.id}`}
                                />
                              </div>
                              <div>
                                <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                  <Music className="w-3 h-3" /> Musica
                                </label>
                                <Input
                                  value={content.music}
                                  onChange={e => updateContent(content.id, "music", e.target.value)}
                                  placeholder="Nome traccia audio..."
                                  className="text-sm"
                                  data-testid={`music-${content.id}`}
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground mb-1 block">Note / Appunti</label>
                              <Textarea
                                value={content.notes}
                                onChange={e => updateContent(content.id, "notes", e.target.value)}
                                placeholder="Appunti su tagli, timing, visual concept..."
                                className="min-h-[50px] text-sm resize-none"
                                data-testid={`notes-${content.id}`}
                              />
                            </div>

                            <div className="flex justify-end">
                              <Button size="sm" className="gap-1.5 rounded-full" onClick={() => { setEditingId(null); toast({ title: "Salvato" }); }} data-testid={`save-${content.id}`}>
                                <Check className="w-3.5 h-3.5" /> Chiudi
                              </Button>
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
    </div>
  );
}
