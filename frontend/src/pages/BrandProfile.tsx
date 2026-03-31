import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  User, TrendingUp, Target, BarChart3, FileText, Video, Users,
  Loader2, Edit3, Save, Globe, Eye, Heart, Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { resolveStorageUrl } from "@/integrations/supabase/client";

const EASE = [0.22, 1, 0.36, 1];

export default function BrandProfile() {
  const { selectedClient, socialAccounts } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const BACKEND = import.meta.env.VITE_BACKEND_URL || "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [brandName, setBrandName] = useState("");
  const [brandBirth, setBrandBirth] = useState("");
  const [brandDescription, setBrandDescription] = useState("");
  const [brandNiche, setBrandNiche] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [toneOfVoice, setToneOfVoice] = useState("");
  const [goals, setGoals] = useState("");

  const [stats, setStats] = useState({ posts_count: 0, projects_count: 0, competitors_count: 0, video_analyses: 0 });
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
      if (data.client?.logo_url) setClientLogo(resolveStorageUrl(data.client.logo_url));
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
    } catch {
      toast({ title: "Errore nel salvataggio", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const fmt = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return n.toString();
  };

  if (!selectedClient) {
    return (
      <div className="flex items-center justify-center h-[60vh]" data-testid="brand-profile-no-client">
        <p className="text-muted-foreground">Seleziona un brand per visualizzare il riepilogo.</p>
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

  const statCards = [
    { icon: FileText, label: "Post Creati", value: stats.posts_count, color: "#a78bfa" },
    { icon: BarChart3, label: "Progetti", value: stats.projects_count, color: "#38bdf8" },
    { icon: Users, label: "Competitor", value: stats.competitors_count, color: "#fb7185" },
    { icon: Video, label: "Video", value: stats.video_analyses, color: "#34d399" },
  ];

  const infoFields = [
    { label: "Nome Brand", value: brandName, setter: setBrandName, icon: User },
    { label: "Nicchia", value: brandNiche, setter: setBrandNiche, icon: Target },
    { label: "Data Nascita", value: brandBirth, setter: setBrandBirth, type: "date", icon: Activity },
    { label: "Target Audience", value: targetAudience, setter: setTargetAudience, icon: Users },
    { label: "Tono di Voce", value: toneOfVoice, setter: setToneOfVoice, icon: Heart },
    { label: "Obiettivi", value: goals, setter: setGoals, icon: TrendingUp },
  ];

  const totalActivity = stats.posts_count + stats.projects_count + stats.competitors_count + stats.video_analyses;

  return (
    <div className="riepilogo-space" data-testid="brand-profile-page">
      {/* ── Nebula background ── */}
      <div className="riepilogo-nebula" />

      <div className="relative z-10 max-w-6xl mx-auto px-4 py-8 space-y-10">

        {/* ═══ HERO: Planet + Brand Identity ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE }}
          className="flex flex-col items-center text-center"
        >
          {/* 3D Planet */}
          <div className="planet-container mb-6">
            <div className="planet-orbit planet-orbit-1" />
            <div className="planet-orbit planet-orbit-2" />
            <div className="planet-orbit planet-orbit-3" />
            <div className="planet-sphere">
              {clientLogo ? (
                <img src={clientLogo} alt={brandName} className="w-full h-full object-cover rounded-full" />
              ) : (
                <span className="text-5xl font-bold text-white/70 select-none">{(brandName || "B")[0]}</span>
              )}
            </div>
            {/* Orbiting stat dots */}
            {statCards.map((s, i) => (
              <div key={i} className={`planet-sat planet-sat-${i}`} style={{ "--sat-color": s.color } as React.CSSProperties}>
                <s.icon className="w-3 h-3" style={{ color: s.color }} />
              </div>
            ))}
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5, ease: EASE }}
            className="text-3xl sm:text-4xl lg:text-5xl font-heading font-bold text-white tracking-tight"
            data-testid="brand-name"
          >
            {brandName || selectedClient.name}
          </motion.h1>

          {brandNiche && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.5 }}
              className="text-sm text-cyan-300/50 mt-2 flex items-center gap-1.5 font-medium tracking-wide uppercase"
            >
              <Target className="w-3.5 h-3.5" /> {brandNiche}
            </motion.p>
          )}

          {brandDescription && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.55, duration: 0.5 }}
              className="text-sm text-white/25 mt-3 max-w-md leading-relaxed"
            >
              {brandDescription}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.4 }}
            className="mt-4"
          >
            {editing ? (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(false)} className="rounded-xl text-xs h-8 border-white/10 text-white/50 hover:text-white hover:bg-white/5">Annulla</Button>
                <Button size="sm" onClick={handleSave} disabled={saving} className="rounded-xl text-xs h-8 gap-1 bg-primary/80 hover:bg-primary border-0">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Salva
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="rounded-xl text-xs h-8 gap-1 border-white/8 text-white/40 hover:text-white hover:bg-white/5 hover:border-white/15" data-testid="edit-brand-btn">
                <Edit3 className="w-3 h-3" /> Modifica
              </Button>
            )}
          </motion.div>
        </motion.div>

        {/* ═══ SOCIAL ACCOUNTS (Orbiting chips) ═══ */}
        {socialAccounts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5, ease: EASE }}
            className="flex justify-center gap-3 flex-wrap"
          >
            {socialAccounts.map((acc, i) => (
              <motion.div
                key={i}
                whileHover={{ y: -3, scale: 1.04 }}
                className="glass-chip flex items-center gap-2 px-4 py-2"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400/50" />
                <span className="text-xs font-medium text-white/70">@{acc.username || acc.account_name}</span>
                <span className="text-[9px] text-white/25 capitalize">{acc.platform}</span>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* ═══ STATS ORBITAL GRID ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6, ease: EASE }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-4"
        >
          {statCards.map((s, i) => (
            <motion.div
              key={i}
              whileHover={{ y: -8, scale: 1.03 }}
              transition={{ type: "spring", stiffness: 300, damping: 20 }}
              className="glass-card group cursor-default relative overflow-hidden"
              data-testid={`stat-card-${i}`}
            >
              {/* Glow line at top */}
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${s.color}60, transparent)` }} />
              
              {/* Background glow */}
              <div className="absolute -top-10 -right-10 w-24 h-24 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500" style={{ background: `radial-gradient(circle, ${s.color}15, transparent)` }} />

              <div className="relative p-5">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3"
                  style={{ background: `${s.color}12`, border: `1px solid ${s.color}20`, boxShadow: `0 0 20px ${s.color}10` }}
                >
                  <s.icon className="w-5 h-5" style={{ color: s.color }} />
                </div>
                <p className="text-3xl font-bold text-white tracking-tight">{fmt(s.value)}</p>
                <p className="text-[11px] text-white/30 mt-1 font-medium uppercase tracking-wider">{s.label}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* ═══ BRAND INFO PANEL (Glass) ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.75, duration: 0.5, ease: EASE }}
          className="glass-card relative overflow-hidden"
        >
          {/* Subtle glow line */}
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: "linear-gradient(90deg, transparent, rgba(139,92,246,0.3), rgba(56,189,248,0.2), transparent)" }} />

          {/* Header */}
          <div className="px-6 py-4 flex items-center gap-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "rgba(139,92,246,0.1)", border: "1px solid rgba(139,92,246,0.15)" }}>
              <User className="w-3.5 h-3.5 text-primary" />
            </div>
            <span className="text-sm font-semibold text-white/70 tracking-wide">Informazioni Brand</span>
          </div>

          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {infoFields.map((f, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 + i * 0.05, duration: 0.3 }}
                  className="group"
                >
                  <label className="text-[10px] text-white/20 uppercase tracking-[0.15em] mb-1.5 flex items-center gap-1.5 font-medium">
                    <f.icon className="w-3 h-3 text-white/12" /> {f.label}
                  </label>
                  {editing ? (
                    <Input
                      type={f.type || "text"}
                      value={f.value}
                      onChange={e => f.setter(e.target.value)}
                      className="h-9 text-sm rounded-lg bg-white/[0.03] border-white/[0.06] focus:border-primary/50 text-white/80"
                    />
                  ) : (
                    <p className="text-sm text-white/50 group-hover:text-white/70 transition-colors duration-300 pl-0.5">{f.value || "—"}</p>
                  )}
                </motion.div>
              ))}
            </div>

            <div className="mt-6">
              <label className="text-[10px] text-white/20 uppercase tracking-[0.15em] mb-1.5 flex items-center gap-1.5 font-medium">
                <Eye className="w-3 h-3 text-white/12" /> Descrizione Brand
              </label>
              {editing ? (
                <Textarea
                  value={brandDescription}
                  onChange={e => setBrandDescription(e.target.value)}
                  className="text-sm min-h-[80px] resize-y rounded-lg bg-white/[0.03] border-white/[0.06] focus:border-primary/50 text-white/80"
                  placeholder="Descrivi il brand, la sua missione e i suoi valori..."
                />
              ) : (
                <p className="text-sm text-white/50 leading-relaxed pl-0.5">{brandDescription || "—"}</p>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
