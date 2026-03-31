import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, TrendingUp, Target, BarChart3, FileText, Video, Users,
  ChevronDown, Sparkles, Save, Loader2, Edit3, CheckCircle2,
  Activity, Zap, Eye, Heart, MessageSquare, Share2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase, resolveStorageUrl } from "@/integrations/supabase/client";

const EASE = [0.22, 1, 0.36, 1];
const fadeUp = { hidden: { opacity: 0, y: 30 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } } };
const stagger = { visible: { transition: { staggerChildren: 0.08 } } };

type Recommendation = { title: string; description: string; priority: string; category: string };

export default function BrandProfile() {
  const { selectedClient, socialAccounts } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // Brand profile fields
  const [brandName, setBrandName] = useState("");
  const [brandBirth, setBrandBirth] = useState("");
  const [brandDescription, setBrandDescription] = useState("");
  const [brandNiche, setBrandNiche] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [toneOfVoice, setToneOfVoice] = useState("");
  const [goals, setGoals] = useState("");

  // Data from backend
  const [stats, setStats] = useState({ posts_count: 0, projects_count: 0, competitors_count: 0, video_analyses: 0 });
  const [score, setScore] = useState<number | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [openRec, setOpenRec] = useState<number | null>(null);
  const [clientLogo, setClientLogo] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!selectedClient) return;
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND}/api/brand-profile/${selectedClient.id}`);
      const data = await res.json();

      const p = data.profile || {};
      setBrandName(p.brand_name || selectedClient.name || "");
      setBrandBirth(p.brand_birth || "");
      setBrandDescription(p.brand_description || "");
      setBrandNiche(p.brand_niche || selectedClient.niche || "");
      setTargetAudience(p.target_audience || "");
      setToneOfVoice(p.tone_of_voice || "");
      setGoals(p.goals || "");
      setStats(data.stats || {});

      // Get client logo
      if (data.client?.logo_url) {
        setClientLogo(resolveStorageUrl(data.client.logo_url));
      }
    } catch (e) {
      console.error("Error loading brand profile:", e);
    } finally {
      setLoading(false);
    }
  }, [selectedClient, BACKEND]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const handleSave = async () => {
    if (!selectedClient) return;
    setSaving(true);
    try {
      await fetch(`${BACKEND}/api/brand-profile/${selectedClient.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brand_name: brandName, brand_birth: brandBirth, brand_description: brandDescription, brand_niche: brandNiche, target_audience: targetAudience, tone_of_voice: toneOfVoice, goals }),
      });
      toast({ title: "Profilo salvato" });
      setEditing(false);
    } catch (e) {
      toast({ title: "Errore nel salvataggio", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const loadRecommendations = async () => {
    if (!selectedClient) return;
    setLoadingRecs(true);
    try {
      const socialData: Record<string, any> = {};
      for (const acc of socialAccounts) {
        socialData[acc.platform] = {
          username: acc.username || acc.account_name,
          platform: acc.platform,
          connected: true,
        };
      }

      const res = await fetch(`${BACKEND}/api/ai/brand-recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand_profile: { brand_name: brandName, brand_niche: brandNiche, brand_description: brandDescription, target_audience: targetAudience, tone_of_voice: toneOfVoice, goals },
          stats,
          social_data: socialData,
        }),
      });
      const data = await res.json();
      setScore(data.score || 50);
      setRecommendations(data.recommendations || []);
    } catch (e) {
      toast({ title: "Errore AI", variant: "destructive" });
    } finally {
      setLoadingRecs(false);
    }
  };

  const formatNumber = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return n.toString();
  };

  const scoreColor = (s: number) => {
    if (s >= 80) return "text-emerald-400";
    if (s >= 60) return "text-violet-400";
    if (s >= 40) return "text-amber-400";
    return "text-rose-400";
  };

  const priorityColor = (p: string) => {
    if (p === "alta") return "bg-rose-500/15 text-rose-400";
    if (p === "media") return "bg-amber-500/15 text-amber-400";
    return "bg-emerald-500/15 text-emerald-400";
  };

  const categoryIcon = (c: string) => {
    if (c === "contenuti") return FileText;
    if (c === "engagement") return Heart;
    if (c === "crescita") return TrendingUp;
    return Target;
  };

  if (!selectedClient) {
    return (
      <div className="flex items-center justify-center h-[60vh]" data-testid="brand-profile-no-client">
        <p className="text-muted-foreground">Seleziona un brand per visualizzare il profilo.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <motion.div initial="hidden" animate="visible" variants={stagger} className="space-y-6 max-w-6xl mx-auto" data-testid="brand-profile-page">
      {/* ─── HEADER ─── */}
      <motion.div variants={fadeUp} className="flex items-start gap-5">
        {/* Avatar */}
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500/20 to-rose-500/20 border border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
          {clientLogo ? (
            <img src={clientLogo} alt={brandName} className="w-full h-full object-cover" />
          ) : (
            <span className="text-3xl font-bold text-white/40">{(brandName || "B")[0]}</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight truncate">{brandName || selectedClient.name}</h1>
            {score !== null && (
              <div className={`flex items-center gap-1 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] ${scoreColor(score)}`}>
                <Activity className="w-3.5 h-3.5" />
                <span className="text-sm font-bold">{score}%</span>
              </div>
            )}
          </div>
          {brandNiche && <p className="text-sm text-muted-foreground mt-1">{brandNiche}</p>}
          {brandDescription && <p className="text-xs text-muted-foreground/60 mt-1 line-clamp-2">{brandDescription}</p>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {editing ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setEditing(false)} className="rounded-xl text-xs h-8">Annulla</Button>
              <Button size="sm" onClick={handleSave} disabled={saving} className="rounded-xl text-xs h-8 gap-1">
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Salva
              </Button>
            </>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="rounded-xl text-xs h-8 gap-1" data-testid="edit-brand-btn">
              <Edit3 className="w-3 h-3" /> Modifica
            </Button>
          )}
        </div>
      </motion.div>

      {/* ─── SOCIAL ACCOUNTS CONNECTED ─── */}
      {socialAccounts.length > 0 && (
        <motion.div variants={fadeUp} className="flex gap-3 flex-wrap">
          {socialAccounts.map((acc, i) => (
            <div key={i} className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${acc.platform === "tiktok" ? "bg-[#FF0050]/15" : "bg-gradient-to-br from-purple-500/15 to-pink-500/15"}`}>
                <span className="text-xs font-bold">{acc.platform === "tiktok" ? "TT" : "IG"}</span>
              </div>
              <div>
                <p className="text-xs font-medium">@{acc.username || acc.account_name}</p>
                <p className="text-[10px] text-muted-foreground capitalize">{acc.platform}</p>
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {/* ─── STATS CARDS ─── */}
      <motion.div variants={fadeUp} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: FileText, label: "Post Creati", value: stats.posts_count, color: "text-violet-400 bg-violet-500/10" },
          { icon: BarChart3, label: "Progetti Builder", value: stats.projects_count, color: "text-blue-400 bg-blue-500/10" },
          { icon: Users, label: "Competitor", value: stats.competitors_count, color: "text-rose-400 bg-rose-500/10" },
          { icon: Video, label: "Video Analizzati", value: stats.video_analyses, color: "text-emerald-400 bg-emerald-500/10" },
        ].map((s, i) => (
          <Card key={i} className="bg-white/[0.02] border-white/[0.06]">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${s.color}`}>
                  <s.icon className="w-3.5 h-3.5" />
                </div>
              </div>
              <p className="text-2xl font-bold tracking-tight">{formatNumber(s.value)}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {/* ─── BRAND INFO (Editable) ─── */}
      <motion.div variants={fadeUp}>
        <Card className="bg-white/[0.02] border-white/[0.06]">
          <CardContent className="p-5 space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <User className="w-4 h-4 text-primary" /> Informazioni Brand
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Nome Brand</label>
                {editing ? <Input value={brandName} onChange={e => setBrandName(e.target.value)} className="h-9 text-sm" /> : <p className="text-sm text-foreground/80">{brandName || "—"}</p>}
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Data Nascita</label>
                {editing ? <Input type="date" value={brandBirth} onChange={e => setBrandBirth(e.target.value)} className="h-9 text-sm" /> : <p className="text-sm text-foreground/80">{brandBirth || "—"}</p>}
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Nicchia</label>
                {editing ? <Input value={brandNiche} onChange={e => setBrandNiche(e.target.value)} className="h-9 text-sm" /> : <p className="text-sm text-foreground/80">{brandNiche || "—"}</p>}
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Target Audience</label>
                {editing ? <Input value={targetAudience} onChange={e => setTargetAudience(e.target.value)} className="h-9 text-sm" /> : <p className="text-sm text-foreground/80">{targetAudience || "—"}</p>}
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Tono di Voce</label>
                {editing ? <Input value={toneOfVoice} onChange={e => setToneOfVoice(e.target.value)} className="h-9 text-sm" placeholder="Es: professionale, amichevole, ironico..." /> : <p className="text-sm text-foreground/80">{toneOfVoice || "—"}</p>}
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Obiettivi</label>
                {editing ? <Input value={goals} onChange={e => setGoals(e.target.value)} className="h-9 text-sm" placeholder="Es: crescita follower, vendita prodotti..." /> : <p className="text-sm text-foreground/80">{goals || "—"}</p>}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1.5 block">Descrizione Brand</label>
              {editing ? <Textarea value={brandDescription} onChange={e => setBrandDescription(e.target.value)} className="text-sm min-h-[80px] resize-y" placeholder="Descrivi il brand, la sua missione e i suoi valori..." /> : <p className="text-sm text-foreground/80">{brandDescription || "—"}</p>}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ─── AI RECOMMENDATIONS ─── */}
      <motion.div variants={fadeUp}>
        <Card className="bg-white/[0.02] border-white/[0.06]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> Consigli AI
              </h3>
              <Button size="sm" onClick={loadRecommendations} disabled={loadingRecs} className="rounded-xl text-xs h-8 gap-1" data-testid="ai-recommendations-btn">
                {loadingRecs ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                {loadingRecs ? "Analisi..." : "Genera consigli"}
              </Button>
            </div>

            {recommendations.length === 0 && !loadingRecs && (
              <p className="text-sm text-muted-foreground text-center py-8">
                Clicca "Genera consigli" per ricevere raccomandazioni AI personalizzate per il tuo brand.
              </p>
            )}

            {loadingRecs && (
              <div className="flex items-center justify-center py-8">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">L'AI sta analizzando il tuo brand...</span>
                </div>
              </div>
            )}

            {recommendations.length > 0 && (
              <div className="space-y-2">
                {recommendations.map((rec, i) => {
                  const Icon = categoryIcon(rec.category);
                  return (
                    <div key={i} className="border border-white/[0.06] rounded-xl overflow-hidden">
                      <button
                        onClick={() => setOpenRec(openRec === i ? null : i)}
                        className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-white/[0.02] transition-colors"
                        data-testid={`rec-${i}`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{rec.title}</p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${priorityColor(rec.priority)}`}>
                          {rec.priority}
                        </span>
                        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${openRec === i ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence>
                        {openRec === i && (
                          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                            <p className="px-3.5 pb-3.5 text-sm text-muted-foreground leading-relaxed">{rec.description}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
