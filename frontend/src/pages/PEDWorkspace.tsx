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
  Sparkles, ChevronDown, ChevronUp, Check, X, ExternalLink, Wand2,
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
  cuts: { text: string }[]; // content divided by cuts
  cta: string;
  hashtags: string;
  music: string;
  notes: string;
  createdAt: string;
}

const STORAGE_KEY = (clientId: string) => `ped-contents-${clientId}`;
const IMPORTS_KEY = (clientId: string) => `ped-imports-${clientId}`;

export default function PEDWorkspace() {
  const { selectedClient } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const { maxPedContents, planLabel, loading: planLoading } = usePlanLimits();
  const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(false);
  const [contents, setContents] = useState<UserContent[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [cardNotes, setCardNotes] = useState<Record<string, string>>({});
  const [rewritingId, setRewritingId] = useState<string | null>(null);
  const [rewriteResult, setRewriteResult] = useState<string | null>(null);

  // Load card notes from localStorage
  useEffect(() => {
    if (!selectedClient?.id) return;
    const saved = localStorage.getItem(`ped-card-notes-${selectedClient.id}`);
    if (saved) try { setCardNotes(JSON.parse(saved)); } catch {}
  }, [selectedClient?.id]);

  const updateCardNote = (id: string, text: string) => {
    setCardNotes(prev => {
      const updated = { ...prev, [id]: text };
      if (selectedClient?.id) localStorage.setItem(`ped-card-notes-${selectedClient.id}`, JSON.stringify(updated));
      return updated;
    });
  };

  // AI Rewrite function
  const handleAiRewrite = async (content: UserContent) => {
    if (!selectedClient?.id) return;
    setRewritingId(content.id);
    setRewriteResult(null);
    try {
      // Fetch brand profile
      const profileRes = await fetch(`${BACKEND}/api/brand-profile/${selectedClient.id}`);
      const profileData = await profileRes.json();
      const brandProfile = profileData.profile || { brand_name: selectedClient.name, brand_niche: selectedClient.niche };

      const analysis = getAnalysis(content.inspiredBy);

      const videoData = {
        description: analysis?.description || "",
        hook: content.hook,
        cuts: content.cuts,
        cta: content.cta,
        hashtags: content.hashtags,
        music: content.music,
      };

      const res = await fetch(`${BACKEND}/api/ai/ped-rewrite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_data: videoData, brand_profile: brandProfile, client_id: selectedClient.id }),
      });

      if (!res.ok) throw new Error("AI error");

      const reader = res.body?.getReader();
      if (!reader) return;

      let text = "";
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setRewriteResult(text);
      }
    } catch (e) {
      toast({ title: "Errore AI Rewrite", variant: "destructive" });
    } finally {
      setRewritingId(null);
    }
  };

  // Load imported analyses from localStorage (independent from Analisi Video DB)
  useEffect(() => {
    if (!selectedClient?.id) return;
    const loadImports = () => {
      const saved = localStorage.getItem(IMPORTS_KEY(selectedClient.id));
      if (saved) {
        try { setAnalyses(JSON.parse(saved)); } catch {}
      }
    };
    
    const saved = localStorage.getItem(IMPORTS_KEY(selectedClient.id));
    if (saved) {
      try { setAnalyses(JSON.parse(saved)); } catch {}
      setLoading(false);
    } else {
      // First time: migrate from API to localStorage, then they're independent
      setLoading(true);
      callBackendApi<{ analyses: Analysis[] }>(`/api/video/analyses/${selectedClient.id}`, {}, "GET")
        .then(data => {
          const imported = data?.analyses || [];
          setAnalyses(imported);
          localStorage.setItem(IMPORTS_KEY(selectedClient.id), JSON.stringify(imported));
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }

    // Reload on tab focus (when returning from Competitors after import)
    const onFocus = () => loadImports();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [selectedClient?.id]);

  // Load/save user contents from localStorage
  useEffect(() => {
    if (!selectedClient?.id) return;
    const saved = localStorage.getItem(STORAGE_KEY(selectedClient.id));
    if (saved) try {
      const parsed = JSON.parse(saved);
      // Migrate old format: body -> cuts
      const migrated = parsed.map((c: any) => {
        if (c.body !== undefined && !c.cuts) {
          return { ...c, cuts: [{ text: c.body || "" }], body: undefined };
        }
        if (!c.cuts) return { ...c, cuts: [{ text: "" }] };
        return c;
      });
      setContents(migrated);
    } catch {}
  }, [selectedClient?.id]);

  useEffect(() => {
    if (!selectedClient?.id) return;
    localStorage.setItem(STORAGE_KEY(selectedClient.id), JSON.stringify(contents));
  }, [contents, selectedClient?.id]);

  const getAnalysis = (id: string | null) => analyses.find(a => a.id === id);

  const removeAnalysis = (id: string) => {
    setAnalyses(prev => {
      const updated = prev.filter(a => a.id !== id);
      if (selectedClient?.id) localStorage.setItem(IMPORTS_KEY(selectedClient.id), JSON.stringify(updated));
      return updated;
    });
    toast({ title: "Video rimosso dal PED" });
  };

  const createContent = (analysisId: string | null) => {
    if (contents.length >= maxPedContents) {
      toast({ title: "Limite raggiunto", description: `Puoi creare max ${maxPedContents} contenuti per brand (${planLabel})`, variant: "destructive" });
      return;
    }
    const analysis = analysisId ? getAnalysis(analysisId) : null;
    // Build cuts from content_and_cuts, splitting at each "cut" type
    const rawCuts = analysis?.content_and_cuts || [];
    const cuts: { text: string }[] = [];
    let currentText = "";
    for (const item of rawCuts) {
      if (item.type === "cut") {
        cuts.push({ text: currentText.trim() });
        currentText = "";
      } else {
        currentText += (currentText ? "\n" : "") + item.text;
      }
    }
    if (currentText.trim()) cuts.push({ text: currentText.trim() });
    if (cuts.length === 0) cuts.push({ text: "" });

    const newContent: UserContent = {
      id: crypto.randomUUID(),
      inspiredBy: analysisId,
      hook: analysis?.hook || "",
      cuts,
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

  const updateCut = (contentId: string, cutIndex: number, text: string) => {
    setContents(prev => prev.map(c => {
      if (c.id !== contentId) return c;
      const newCuts = [...c.cuts];
      newCuts[cutIndex] = { text };
      return { ...c, cuts: newCuts };
    }));
  };

  const addCut = (contentId: string) => {
    setContents(prev => prev.map(c => {
      if (c.id !== contentId) return c;
      return { ...c, cuts: [...c.cuts, { text: "" }] };
    }));
  };

  const removeCut = (contentId: string, cutIndex: number) => {
    setContents(prev => prev.map(c => {
      if (c.id !== contentId) return c;
      if (c.cuts.length <= 1) return c; // keep at least 1
      return { ...c, cuts: c.cuts.filter((_, i) => i !== cutIndex) };
    }));
  };

  const deleteContent = (id: string) => {
    setContents(prev => prev.filter(c => c.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const exportPDF = async (content: UserContent) => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const analysis = getAnalysis(content.inspiredBy);
    const brand = selectedClient?.name || "Brand";
    const margin = 20;
    const pageW = 170; // usable width
    let y = 25;

    const addSection = (label: string, text: string) => {
      if (!text) return;
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text(label.toUpperCase(), margin, y);
      y += 5;
      doc.setFontSize(11);
      doc.setTextColor(30);
      const lines = doc.splitTextToSize(text, pageW);
      for (const line of lines) {
        if (y > 275) { doc.addPage(); y = 20; }
        doc.text(line, margin, y);
        y += 5.5;
      }
      y += 4;
    };

    doc.setFontSize(16);
    doc.setTextColor(30);
    doc.text(`${brand} — Contenuto PED`, margin, y);
    y += 7;
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`Creato il ${new Date(content.createdAt).toLocaleDateString("it-IT")}${analysis ? ` · Ispirato da @${analysis.username}` : ""}`, margin, y);
    y += 10;

    addSection("Hook", content.hook);
    content.cuts.forEach((cut, i) => addSection(`Taglio ${i + 1}`, cut.text));
    addSection("CTA", content.cta);
    addSection("Hashtag", content.hashtags);
    if (content.music) addSection("Musica", content.music);
    if (content.notes) addSection("Note", content.notes);

    doc.save(`PED_${brand}_${new Date(content.createdAt).toLocaleDateString("it-IT").replace(/\//g, "-")}.pdf`);
  };

  const exportAllPDF = async () => {
    if (contents.length === 0) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const brand = selectedClient?.name || "Brand";
    const margin = 20;
    const pageW = 170;

    contents.forEach((content, idx) => {
      if (idx > 0) doc.addPage();
      let y = 25;
      const analysis = getAnalysis(content.inspiredBy);

      const addSection = (label: string, text: string) => {
        if (!text) return;
        doc.setFontSize(9);
        doc.setTextColor(120);
        doc.text(label.toUpperCase(), margin, y);
        y += 5;
        doc.setFontSize(11);
        doc.setTextColor(30);
        const lines = doc.splitTextToSize(text, pageW);
        for (const line of lines) {
          if (y > 275) { doc.addPage(); y = 20; }
          doc.text(line, margin, y);
          y += 5.5;
        }
        y += 4;
      };

      doc.setFontSize(16);
      doc.setTextColor(30);
      doc.text(`${brand} — Contenuto ${idx + 1}/${contents.length}`, margin, y);
      y += 7;
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text(`Creato il ${new Date(content.createdAt).toLocaleDateString("it-IT")}${analysis ? ` · Ispirato da @${analysis.username}` : ""}`, margin, y);
      y += 10;

      addSection("Hook", content.hook);
      content.cuts.forEach((cut, i) => addSection(`Taglio ${i + 1}`, cut.text));
      addSection("CTA", content.cta);
      addSection("Hashtag", content.hashtags);
      if (content.music) addSection("Musica", content.music);
      if (content.notes) addSection("Note", content.notes);
    });

    doc.save(`PED_${brand}_Tutti.pdf`);
  };

  if (!selectedClient) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">PED</h1>
        <p className="text-muted-foreground text-sm">Seleziona un brand dal menu in alto per iniziare.</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-8">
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
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {analyses.slice(0, visibleCount).map(a => (
                <div key={a.id} className="relative group" data-testid={`import-card-${a.id}`}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-1 right-1 z-10 h-6 w-6 rounded-full bg-black/60 hover:bg-destructive text-white opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeAnalysis(a.id)}
                    data-testid={`remove-video-${a.id}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                  <Card className="overflow-hidden hover:shadow-md transition-shadow">
                    <div className="aspect-[9/16] bg-black relative overflow-hidden">
                      {a.direct_video_url ? (
                        <video
                          src={a.direct_video_url}
                          controls
                          preload="metadata"
                          playsInline
                          poster={a.thumbnail_url}
                          className="w-full h-full object-cover"
                        />
                      ) : a.thumbnail_url ? (
                        <img src={a.thumbnail_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Play className="w-6 h-6 text-white/30" /></div>
                      )}
                    </div>
                    <div className="p-2 flex items-center justify-between">
                      <p className="text-[11px] font-medium truncate flex-1">@{a.username}</p>
                      <div className="flex items-center gap-1 shrink-0">
                        {a.video_url && (
                          <a
                            href={a.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-muted-foreground hover:text-primary transition-colors"
                            onClick={e => e.stopPropagation()}
                            title="Apri su TikTok"
                            data-testid={`open-tiktok-${a.id}`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          className="text-muted-foreground hover:text-primary transition-colors"
                          onClick={() => setExpandedCard(expandedCard === a.id ? null : a.id)}
                          title="Aggiungi note"
                          data-testid={`expand-card-${a.id}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {expandedCard === a.id && (
                      <div className="px-2 pb-2" data-testid={`card-notes-${a.id}`}>
                        <textarea
                          className="w-full text-xs rounded-md border border-border/50 bg-muted/30 p-2 resize-y min-h-[60px] focus:outline-none focus:ring-1 focus:ring-primary/50"
                          placeholder="Scrivi le tue note qui..."
                          value={cardNotes[a.id] || ""}
                          onChange={e => updateCardNote(a.id, e.target.value)}
                          rows={3}
                        />
                      </div>
                    )}
                  </Card>
                </div>
              ))}
            </div>
            {analyses.length > visibleCount && (
              <div className="flex justify-center mt-4">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 rounded-full px-6"
                  onClick={() => setVisibleCount(prev => prev + 5)}
                  data-testid="load-more-videos-btn"
                >
                  <ChevronDown className="w-3.5 h-3.5" /> CARICA ALTRI
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* ─── SECTION 2: I miei contenuti ─── */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">I miei contenuti</h2>
          <div className="flex items-center gap-2">
            {contents.length > 0 && (
              <Button variant="outline" size="sm" className="gap-1.5 h-8 px-3 text-xs" onClick={exportAllPDF} data-testid="download-all-pdf-btn">
                <Download className="w-3 h-3" /> Scarica tutti PDF
              </Button>
            )}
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
                          <span>{content.cuts.length} {content.cuts.length === 1 ? "taglio" : "tagli"}</span>
                          {analysis && <span className="text-primary/60">Ispirato da @{analysis.username}</span>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary/50 hover:text-primary" onClick={(e) => { e.stopPropagation(); handleAiRewrite(content); }} title="AI Riscrivimi" disabled={rewritingId === content.id} data-testid={`ai-rewrite-${content.id}`}>
                          {rewritingId === content.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                        </Button>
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

                            {/* Hook */}
                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                <MessageSquare className="w-3 h-3" /> Hook
                              </label>
                              <Textarea
                                value={content.hook}
                                onChange={e => updateContent(content.id, "hook", e.target.value)}
                                placeholder="Scrivi il tuo hook accattivante..."
                                className="min-h-[60px] text-sm resize-y"
                                data-testid={`hook-${content.id}`}
                              />
                            </div>

                            {/* Cuts / Tagli */}
                            <div>
                              <div className="flex items-center justify-between mb-2">
                                <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
                                  <Pencil className="w-3 h-3" /> Tagli del video
                                </label>
                                <Button variant="outline" size="sm" className="h-6 px-2 text-[10px] gap-1" onClick={() => addCut(content.id)} data-testid={`add-cut-${content.id}`}>
                                  <Plus className="w-3 h-3" /> Aggiungi taglio
                                </Button>
                              </div>
                              <div className="space-y-2">
                                {content.cuts.map((cut, ci) => (
                                  <div key={ci} className="relative group/cut">
                                    <div className="flex items-center gap-1 mb-1">
                                      <span className="text-[10px] text-muted-foreground font-medium">Taglio {ci + 1}</span>
                                      {content.cuts.length > 1 && (
                                        <Button variant="ghost" size="icon" className="h-4 w-4 opacity-0 group-hover/cut:opacity-100 transition-opacity text-destructive/50 hover:text-destructive"
                                          onClick={() => removeCut(content.id, ci)} data-testid={`remove-cut-${content.id}-${ci}`}>
                                          <X className="w-3 h-3" />
                                        </Button>
                                      )}
                                    </div>
                                    <Textarea
                                      value={cut.text}
                                      onChange={e => updateCut(content.id, ci, e.target.value)}
                                      placeholder={`Scrivi il contenuto del taglio ${ci + 1}...`}
                                      className="min-h-[70px] text-sm resize-y"
                                      data-testid={`cut-${content.id}-${ci}`}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* CTA */}
                            <div>
                              <label className="text-[11px] uppercase font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                                <Target className="w-3 h-3" /> CTA
                              </label>
                              <Textarea
                                value={content.cta}
                                onChange={e => updateContent(content.id, "cta", e.target.value)}
                                placeholder="Call to action..."
                                className="min-h-[50px] text-sm resize-y"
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
                                placeholder="Appunti su timing, visual concept..."
                                className="min-h-[50px] text-sm resize-y"
                                data-testid={`notes-${content.id}`}
                              />
                            </div>

                            <div className="flex justify-end gap-2">
                              <Button size="sm" variant="outline" className="gap-1.5 rounded-full" onClick={(e) => { e.stopPropagation(); handleAiRewrite(content); }} disabled={rewritingId === content.id} data-testid={`ai-btn-${content.id}`}>
                                {rewritingId === content.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                                AI Riscrivimi
                              </Button>
                              <Button size="sm" className="gap-1.5 rounded-full" onClick={() => { setEditingId(null); toast({ title: "Salvato" }); }} data-testid={`save-${content.id}`}>
                                <Check className="w-3.5 h-3.5" /> Chiudi
                              </Button>
                            </div>

                            {/* AI Rewrite Result */}
                            {rewriteResult && editingId === content.id && (
                              <div className="border border-primary/20 rounded-xl p-4 bg-primary/[0.03]" data-testid={`ai-result-${content.id}`}>
                                <div className="flex items-center gap-2 mb-3">
                                  <Sparkles className="w-4 h-4 text-primary" />
                                  <span className="text-xs font-semibold text-primary">Strategia AI su misura</span>
                                </div>
                                <div className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">{rewriteResult}</div>
                              </div>
                            )}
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
