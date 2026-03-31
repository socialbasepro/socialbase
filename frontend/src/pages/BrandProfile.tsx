import { useState, useEffect, useCallback, useRef } from "react";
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
import { supabase, resolveStorageUrl } from "@/integrations/supabase/client";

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

  // Mouse tracking for 3D tilt
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setMousePos({ x, y });
  };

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
    { icon: FileText, label: "Post Creati", value: stats.posts_count, gradient: "from-violet-500 to-fuchsia-500", shadow: "rgba(139, 92, 246, 0.3)" },
    { icon: BarChart3, label: "Progetti", value: stats.projects_count, gradient: "from-blue-500 to-cyan-500", shadow: "rgba(59, 130, 246, 0.3)" },
    { icon: Users, label: "Competitor", value: stats.competitors_count, gradient: "from-rose-500 to-orange-500", shadow: "rgba(244, 63, 94, 0.3)" },
    { icon: Video, label: "Video", value: stats.video_analyses, gradient: "from-emerald-500 to-teal-500", shadow: "rgba(16, 185, 129, 0.3)" },
  ];

  const infoFields = [
    { label: "Nome Brand", value: brandName, setter: setBrandName, icon: User },
    { label: "Nicchia", value: brandNiche, setter: setBrandNiche, icon: Target },
    { label: "Data Nascita", value: brandBirth, setter: setBrandBirth, type: "date", icon: Activity },
    { label: "Target Audience", value: targetAudience, setter: setTargetAudience, icon: Users },
    { label: "Tono di Voce", value: toneOfVoice, setter: setToneOfVoice, icon: Heart },
    { label: "Obiettivi", value: goals, setter: setGoals, icon: TrendingUp },
  ];

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMousePos({ x: 0, y: 0 })}
      className="max-w-6xl mx-auto space-y-8 pb-12"
      style={{ perspective: "1200px" }}
      data-testid="brand-profile-page"
    >
      {/* ─── HERO 3D CARD ─── */}
      <motion.div
        initial={{ opacity: 0, y: 40, rotateX: 8 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.7, ease: EASE }}
        style={{
          transform: `rotateY(${mousePos.x * 4}deg) rotateX(${-mousePos.y * 4}deg)`,
          transformStyle: "preserve-3d",
          transition: "transform 0.1s ease-out",
        }}
        className="relative rounded-3xl overflow-hidden"
      >
        {/* Layered background */}
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600/20 via-fuchsia-600/10 to-transparent" />
        <div className="absolute inset-0" style={{ background: "rgba(14, 14, 14, 0.75)", backdropFilter: "blur(40px) saturate(180%)" }} />
        <div className="absolute inset-0 border border-white/[0.08] rounded-3xl pointer-events-none" />
        
        {/* Floating glow orbs */}
        <div className="absolute -top-20 -right-20 w-60 h-60 bg-violet-500/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-fuchsia-500/10 rounded-full blur-3xl" />

        <div className="relative z-10 p-8 sm:p-10 flex flex-col sm:flex-row items-start gap-6">
          {/* 3D Avatar */}
          <motion.div
            style={{ transform: "translateZ(40px)" }}
            className="w-24 h-24 rounded-2xl overflow-hidden shrink-0 ring-2 ring-white/10 shadow-2xl"
          >
            {clientLogo ? (
              <img src={clientLogo} alt={brandName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30 flex items-center justify-center">
                <span className="text-4xl font-bold text-white/50">{(brandName || "B")[0]}</span>
              </div>
            )}
          </motion.div>

          <div className="flex-1 min-w-0" style={{ transform: "translateZ(20px)" }}>
            <h1 className="text-3xl sm:text-4xl font-heading font-bold text-white tracking-tight" data-testid="brand-name">
              {brandName || selectedClient.name}
            </h1>
            {brandNiche && (
              <p className="text-sm text-white/40 mt-1.5 flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5" /> {brandNiche}
              </p>
            )}
            {brandDescription && (
              <p className="text-sm text-white/30 mt-2 line-clamp-2 max-w-xl leading-relaxed">{brandDescription}</p>
            )}
          </div>

          <div className="shrink-0" style={{ transform: "translateZ(30px)" }}>
            {editing ? (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(false)} className="rounded-xl text-xs h-8 border-white/10 text-white/60 hover:text-white hover:bg-white/5">Annulla</Button>
                <Button size="sm" onClick={handleSave} disabled={saving} className="rounded-xl text-xs h-8 gap-1 bg-primary/80 hover:bg-primary border-0">
                  {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} Salva
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setEditing(true)} className="rounded-xl text-xs h-8 gap-1 border-white/10 text-white/60 hover:text-white hover:bg-white/5" data-testid="edit-brand-btn">
                <Edit3 className="w-3 h-3" /> Modifica
              </Button>
            )}
          </div>
        </div>
      </motion.div>

      {/* ─── SOCIAL ACCOUNTS ─── */}
      {socialAccounts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.5, ease: EASE }}
          className="flex gap-3 flex-wrap"
        >
          {socialAccounts.map((acc, i) => (
            <motion.div
              key={i}
              whileHover={{ y: -3, scale: 1.02 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-white/[0.06]"
              style={{
                background: "rgba(18, 18, 18, 0.6)",
                backdropFilter: "blur(16px)",
                boxShadow: "0 4px 20px rgba(0,0,0,0.3)",
              }}
            >
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${acc.platform === "tiktok" ? "bg-[#FF0050]/15" : "bg-gradient-to-br from-purple-500/15 to-pink-500/15"}`}>
                <Globe className="w-3.5 h-3.5 text-white/50" />
              </div>
              <div>
                <p className="text-xs font-medium text-white/80">@{acc.username || acc.account_name}</p>
                <p className="text-[10px] text-white/30 capitalize">{acc.platform}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* ─── 3D STATS GRID ─── */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.5, ease: EASE }}
        className="grid grid-cols-2 sm:grid-cols-4 gap-4"
        style={{ perspective: "800px" }}
      >
        {statCards.map((s, i) => (
          <motion.div
            key={i}
            whileHover={{ y: -6, rotateX: -3, rotateY: 2, scale: 1.03 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="relative rounded-2xl overflow-hidden cursor-default"
            style={{
              background: "rgba(18, 18, 18, 0.65)",
              backdropFilter: "blur(24px) saturate(150%)",
              border: "1px solid rgba(255,255,255,0.06)",
              boxShadow: `0 8px 32px ${s.shadow}, 0 2px 8px rgba(0,0,0,0.3)`,
              transformStyle: "preserve-3d",
            }}
            data-testid={`stat-card-${i}`}
          >
            {/* Gradient accent bar */}
            <div className={`h-1 bg-gradient-to-r ${s.gradient}`} />
            
            <div className="p-5">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${s.gradient} flex items-center justify-center mb-3 shadow-lg`}
                style={{ boxShadow: `0 4px 16px ${s.shadow}`, transform: "translateZ(10px)" }}
              >
                <s.icon className="w-5 h-5 text-white" />
              </div>
              <p className="text-3xl font-bold text-white tracking-tight" style={{ transform: "translateZ(5px)" }}>{fmt(s.value)}</p>
              <p className="text-xs text-white/35 mt-1 font-medium">{s.label}</p>
            </div>
          </motion.div>
        ))}
      </motion.div>

      {/* ─── BRAND INFO 3D CARD ─── */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.5, ease: EASE }}
        className="relative rounded-2xl overflow-hidden"
        style={{
          background: "rgba(18, 18, 18, 0.55)",
          backdropFilter: "blur(24px) saturate(150%)",
          border: "1px solid rgba(255,255,255,0.06)",
          boxShadow: "0 8px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.04)",
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 flex items-center gap-2" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
          <User className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-white/80">Informazioni Brand</span>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {infoFields.map((f, i) => (
              <motion.div
                key={i}
                whileHover={!editing ? { x: 4 } : undefined}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="group"
              >
                <label className="text-[10px] text-white/25 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-medium">
                  <f.icon className="w-3 h-3 text-white/15" /> {f.label}
                </label>
                {editing ? (
                  <Input
                    type={f.type || "text"}
                    value={f.value}
                    onChange={e => f.setter(e.target.value)}
                    className="h-9 text-sm rounded-lg bg-white/[0.04] border-white/[0.08] focus:border-primary/50 text-white/80"
                  />
                ) : (
                  <p className="text-sm text-white/60 group-hover:text-white/80 transition-colors">{f.value || "—"}</p>
                )}
              </motion.div>
            ))}
          </div>

          <div className="mt-5">
            <label className="text-[10px] text-white/25 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-medium">
              <Eye className="w-3 h-3 text-white/15" /> Descrizione Brand
            </label>
            {editing ? (
              <Textarea
                value={brandDescription}
                onChange={e => setBrandDescription(e.target.value)}
                className="text-sm min-h-[80px] resize-y rounded-lg bg-white/[0.04] border-white/[0.08] focus:border-primary/50 text-white/80"
                placeholder="Descrivi il brand, la sua missione e i suoi valori..."
              />
            ) : (
              <p className="text-sm text-white/60 leading-relaxed">{brandDescription || "—"}</p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
