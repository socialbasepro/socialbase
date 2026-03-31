import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useInView, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowRight, Video, Scissors, Calendar, Sparkles,
  BarChart3, Users, ChevronDown,
  FileText, Download, Shield, CheckCircle2, Clock,
  Hash, Music, Play, User,
} from "lucide-react";

/* ─── Animations ─── */
const EASE = [0.22, 1, 0.36, 1] as const;
const DUR = 0.7;
const fadeUp = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: DUR, ease: EASE } },
};
const stagger = { visible: { transition: { staggerChildren: 0.12 } } };

function Section({ children, className = "", id }: { children: React.ReactNode; className?: string; id?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.section ref={ref} id={id} initial="hidden" animate={inView ? "visible" : "hidden"} variants={stagger} className={className}>
      {children}
    </motion.section>
  );
}

function Counter({ value, suffix = "" }: { value: number; suffix?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (!inView) return;
    let start = 0;
    const step = Math.max(1, Math.floor(value / 40));
    const id = setInterval(() => {
      start += step;
      if (start >= value) { setCount(value); clearInterval(id); }
      else setCount(start);
    }, 30);
    return () => clearInterval(id);
  }, [inView, value]);
  return <span ref={ref}>{count}{suffix}</span>;
}

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/[0.06]">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-6 text-left group">
        <span className="text-base sm:text-lg font-medium text-white/90 group-hover:text-white transition-colors pr-4">{q}</span>
        <ChevronDown className={`w-5 h-5 text-white/30 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
            <p className="pb-6 text-sm sm:text-base text-white/40 leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TabBar({ tabs, active, onChange }: { tabs: string[]; active: number; onChange: (i: number) => void }) {
  return (
    <div className="flex justify-center">
      <div className="inline-flex gap-1 p-1.5 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
        {tabs.map((t, i) => (
          <button key={i} onClick={() => onChange(i)} className={`px-5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-300 ${active === i ? "bg-violet-500/15 text-violet-300" : "text-white/30 hover:text-white/60"}`}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── DYNAMIC MOCKUPS ─── */

function AnalysisMockup({ tab }: { tab: number }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div key={tab} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.3, ease: EASE }}>
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 bg-white/[0.02] border-b border-white/[0.06]">
            <div className="flex gap-1.5">
              <div className="w-2 h-2 rounded-full bg-violet-400/40" />
              <div className="w-2 h-2 rounded-full bg-white/10" />
              <div className="w-2 h-2 rounded-full bg-white/10" />
            </div>
            <div className="flex-1 mx-4">
              <div className="h-5 rounded bg-white/[0.03] max-w-[180px] mx-auto flex items-center justify-center">
                <span className="text-[9px] text-white/15">socialbase.pro/analisi</span>
              </div>
            </div>
          </div>

          {tab === 0 && (
            <div className="p-5 space-y-3">
              {["Hook", "Taglio 1", "Taglio 2", "CTA"].map((label, i) => (
                <div key={label} className="rounded-lg bg-white/[0.03] p-4 border border-white/[0.05]">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-3 h-3 text-violet-400/50" />
                    <p className="text-[10px] uppercase tracking-[0.2em] text-violet-400/50">{label}</p>
                  </div>
                  <div className="h-3 bg-white/[0.05] rounded-full w-full" />
                  {i < 2 && <div className="h-3 bg-white/[0.03] rounded-full w-3/4 mt-2" />}
                </div>
              ))}
            </div>
          )}

          {tab === 1 && (
            <div className="p-5 space-y-3">
              {[
                { time: "0:00 - 0:03", label: "Hook", color: "text-violet-400 bg-violet-500/10" },
                { time: "0:03 - 0:12", label: "Taglio 1", color: "text-blue-400 bg-blue-500/10" },
                { time: "0:12 - 0:25", label: "Taglio 2", color: "text-cyan-400 bg-cyan-500/10" },
                { time: "0:25 - 0:30", label: "CTA", color: "text-rose-400 bg-rose-500/10" },
              ].map((cut, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg bg-white/[0.03] p-3.5 border border-white/[0.05]">
                  <Play className="w-3.5 h-3.5 text-white/20" />
                  <span className="text-[11px] text-white/30 font-mono w-20">{cut.time}</span>
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${cut.color}`}>{cut.label}</span>
                  <div className="flex-1 h-2 bg-white/[0.03] rounded-full ml-2">
                    <div className="h-2 bg-white/[0.06] rounded-full" style={{ width: `${[30, 65, 85, 100][i]}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 2 && (
            <div className="p-5 space-y-4">
              <div className="rounded-lg bg-white/[0.02] border border-white/[0.05] p-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-violet-400/50" />
                    <span className="text-xs text-white/50 font-medium">analisi_video.pdf</span>
                  </div>
                  <span className="text-[10px] text-white/20">2.4 MB</span>
                </div>
                <div className="space-y-2.5">
                  {[1, 0.85, 0.7, 0.9, 0.6].map((w, i) => (
                    <div key={i} className="h-2.5 bg-white/[0.04] rounded" style={{ width: `${w * 100}%` }} />
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <div className="flex-1 rounded-lg bg-violet-500/10 border border-violet-500/20 p-3 text-center">
                  <span className="text-[10px] text-violet-300 font-medium">Singolo PDF</span>
                </div>
                <div className="flex-1 rounded-lg bg-rose-500/10 border border-rose-500/20 p-3 text-center">
                  <span className="text-[10px] text-rose-300 font-medium">Tutti i PDF</span>
                </div>
              </div>
            </div>
          )}

          {tab === 3 && (
            <div className="p-5 space-y-3">
              {["Brand Studio", "FitLife Pro", "TechReview IT"].map((brand, i) => (
                <div key={i} className={`flex items-center gap-3 rounded-lg p-3.5 border transition-colors ${i === 0 ? "bg-violet-500/10 border-violet-500/20" : "bg-white/[0.02] border-white/[0.05]"}`}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${i === 0 ? "bg-violet-500/20 text-violet-300" : "bg-white/[0.06] text-white/30"}`}>
                    {brand[0]}
                  </div>
                  <div className="flex-1">
                    <span className={`text-xs font-medium ${i === 0 ? "text-violet-300" : "text-white/50"}`}>{brand}</span>
                    <p className="text-[10px] text-white/20">{[12, 8, 5][i]} contenuti attivi</p>
                  </div>
                  {i === 0 && <span className="text-[9px] px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300">Attivo</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function PedMockup({ tab }: { tab: number }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div key={tab} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.3, ease: EASE }}>
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3 bg-white/[0.02] border-b border-white/[0.06]">
            <div className="flex gap-1.5">
              <div className="w-2 h-2 rounded-full bg-rose-400/40" />
              <div className="w-2 h-2 rounded-full bg-white/10" />
              <div className="w-2 h-2 rounded-full bg-white/10" />
            </div>
            <div className="flex-1 mx-4">
              <div className="h-5 rounded bg-white/[0.03] max-w-[200px] mx-auto flex items-center justify-center">
                <span className="text-[9px] text-white/15">socialbase.pro/{["ped", "pubblicazioni", "workflow", "team"][tab]}</span>
              </div>
            </div>
          </div>

          {tab === 0 && (
            <div className="p-5 space-y-3">
              {["Contenuto 1", "Contenuto 2"].map((label, i) => (
                <div key={i} className="rounded-lg bg-white/[0.03] p-4 border border-white/[0.05]">
                  <p className="text-xs text-white/50 mb-3 font-medium">{label}</p>
                  <div className="space-y-2">
                    {["Hook", "Taglio 1", "CTA"].map((cut, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <span className="text-[9px] text-violet-400/40 w-12 uppercase tracking-wider">{cut}</span>
                        <div className="flex-1 h-6 bg-white/[0.03] rounded border border-white/[0.04]" />
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5 mt-3">
                    <Hash className="w-3 h-3 text-white/15" />
                    <Music className="w-3 h-3 text-white/15" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 1 && (
            <div className="p-5">
              <div className="grid grid-cols-7 gap-1 mb-4">
                {["L", "M", "M", "G", "V", "S", "D"].map((d, i) => (
                  <div key={i} className="text-center text-[9px] text-white/25 py-1 font-medium">{d}</div>
                ))}
                {Array.from({ length: 28 }, (_, i) => (
                  <div key={i} className={`text-center text-[10px] py-2 rounded-lg ${[3, 7, 12, 15, 20, 24].includes(i) ? "bg-violet-500/15 text-violet-300 font-semibold" : "text-white/20"}`}>
                    {i + 1}
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {[
                  { label: "Reel TikTok", status: "Approvato", color: "bg-emerald-500/15 text-emerald-400" },
                  { label: "Carosello IG", status: "In attesa", color: "bg-amber-500/15 text-amber-400" },
                  { label: "Story promo", status: "Bozza", color: "bg-white/[0.06] text-white/30" },
                ].map((post, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-white/[0.02] p-3.5 border border-white/[0.05]">
                    <span className="text-xs text-white/50">{post.label}</span>
                    <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${post.color}`}>{post.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 2 && (
            <div className="p-5 space-y-3">
              {[
                { user: "Marco R.", action: "ha approvato", item: "Reel TikTok #12", time: "2 min fa", approved: true },
                { user: "Sara L.", action: "ha commentato", item: "Story promo #8", time: "15 min fa", approved: false },
                { user: "Luca B.", action: "ha approvato", item: "Carosello #5", time: "1 ora fa", approved: true },
              ].map((a, i) => (
                <div key={i} className="flex items-start gap-3 rounded-lg bg-white/[0.03] p-3.5 border border-white/[0.05]">
                  <div className="w-7 h-7 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0">
                    <User className="w-3.5 h-3.5 text-white/30" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-white/60"><span className="text-white/80 font-medium">{a.user}</span> {a.action} <span className="text-violet-300/70">{a.item}</span></p>
                    <p className="text-[10px] text-white/20 mt-0.5">{a.time}</p>
                  </div>
                  {a.approved && <CheckCircle2 className="w-4 h-4 text-emerald-400/60 shrink-0 mt-0.5" />}
                </div>
              ))}
            </div>
          )}

          {tab === 3 && (
            <div className="p-5 space-y-3">
              {[
                { name: "Marco Rossi", role: "Admin", color: "bg-violet-500/15 text-violet-300" },
                { name: "Sara Lombardi", role: "Editor", color: "bg-blue-500/15 text-blue-300" },
                { name: "Luca Bianchi", role: "Viewer", color: "bg-white/[0.06] text-white/40" },
              ].map((member, i) => (
                <div key={i} className="flex items-center gap-3 rounded-lg bg-white/[0.03] p-3.5 border border-white/[0.05]">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500/20 to-rose-500/20 flex items-center justify-center">
                    <span className="text-xs font-medium text-white/60">{member.name.split(" ").map(n => n[0]).join("")}</span>
                  </div>
                  <div className="flex-1">
                    <span className="text-xs text-white/70 font-medium">{member.name}</span>
                    <p className="text-[10px] text-white/25">Ultimo accesso: oggi</p>
                  </div>
                  <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${member.color}`}>{member.role}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

/* ─── Data ─── */
const analysisTabs = [
  { label: "Analisi AI", title: "Analisi automatica con AI", desc: "Inserisci un link TikTok e Claude Opus 4.6 estrae hook, tagli, CTA, hashtag e musica. Tutto in pochi secondi.", icon: Sparkles },
  { label: "Video Cuts", title: "Struttura per tagli", desc: "Ogni video viene scomposto in segmenti: Hook, Taglio 1, 2, 3... e CTA finale. La struttura perfetta per replicare i contenuti vincenti.", icon: Scissors },
  { label: "Export PDF", title: "Esporta in un click", desc: "Scarica l'analisi completa in PDF. Singolo contenuto o l'intero piano editoriale in un unico file.", icon: Download },
  { label: "Multi-Brand", title: "Gestisci piu brand", desc: "Ogni brand ha il proprio workspace. Analisi, contenuti e team separati ma gestiti da un'unica dashboard.", icon: Users },
];

const pedTabs = [
  { label: "PED Workspace", title: "Il tuo spazio creativo", desc: "Importa le ispirazioni dall'analisi competitor e crea contenuti strutturati. Ogni post e organizzato per tagli con textarea ridimensionabili.", icon: FileText },
  { label: "Pubblicazioni", title: "Calendario editoriale", desc: "Pianifica, approva e pubblica. Ogni post passa da bozza a revisione, approvazione e pubblicazione con un workflow chiaro.", icon: Calendar },
  { label: "Approvazioni", title: "Workflow di team", desc: "Assegna task, gestisci approvazioni con un click, e ricevi notifiche email automatiche quando qualcuno commenta o approva.", icon: Shield },
  { label: "Collaboratori", title: "Team collaborativo", desc: "Invita il team, definisci ruoli e permessi. Ogni collaboratore vede solo cio che deve vedere.", icon: Users },
];

const stats = [
  { value: 6, suffix: "+", label: "Funzionalita AI" },
  { value: 100, suffix: "%", label: "Analisi automatizzata" },
  { value: 30, suffix: "+", label: "Contenuti per brand" },
  { value: 5, suffix: "s", label: "Tempo medio analisi" },
];

const faqs = [
  { q: "Cosa posso fare con SocialBase?", a: "Analizzare i video dei competitor TikTok con AI, creare contenuti strutturati per tagli, gestire il piano editoriale con approvazioni, e collaborare con il team. Tutto in un'unica piattaforma." },
  { q: "Quale AI utilizza SocialBase?", a: "Claude Opus 4.6 di Anthropic, una delle AI piu avanzate disponibili. Viene utilizzata per l'analisi video, la generazione di contenuti, la brand identity e i suggerimenti strategici." },
  { q: "Posso gestire piu brand?", a: "Si. Ogni brand ha il proprio workspace con analisi, contenuti e team separati, tutti gestibili da un'unica dashboard." },
  { q: "Come funziona l'analisi video?", a: "Inserisci il link di un video TikTok e l'AI analizza automaticamente la struttura: hook, tagli del contenuto, CTA, hashtag e musica. Il risultato e pronto in pochi secondi." },
  { q: "Posso esportare i contenuti?", a: "Si. Puoi scaricare singoli contenuti o l'intero piano editoriale in formato PDF con un click." },
  { q: "Il piano gratuito cosa include?", a: "Accesso completo alla piattaforma con crediti AI inclusi. I piani premium offrono piu crediti, piu brand e funzionalita avanzate." },
];

export default function Landing() {
  const { user } = useAuth();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 120]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);

  const [analysisTab, setAnalysisTab] = useState(0);
  const [pedTab, setPedTab] = useState(0);
  const activeAnalysis = analysisTabs[analysisTab];
  const activePed = pedTabs[pedTab];

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden selection:bg-violet-500/20">

      {/* ─── FLOATING NAV ─── */}
      <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-4 px-4">
        <motion.nav initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }} className="bg-[#111]/80 backdrop-blur-2xl border border-white/[0.06] rounded-2xl px-5 h-14 flex items-center gap-6 max-w-3xl w-full">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-white to-white/60 flex items-center justify-center">
              <span className="text-[#0a0a0a] font-black text-[11px]">S</span>
            </div>
            <span className="text-sm font-semibold tracking-tight">SocialBase</span>
          </Link>
          <div className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {["Funzionalita", "FAQ"].map((item, i) => (
              <a key={i} href={`#${["features", "faq"][i]}`} className="px-3 py-1.5 text-[13px] text-white/40 hover:text-white/80 transition-colors rounded-lg">{item}</a>
            ))}
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm" className="rounded-xl bg-white text-[#0a0a0a] hover:bg-white/90 px-4 h-9 text-xs font-semibold">
                  Dashboard <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/auth"><Button variant="ghost" size="sm" className="text-white/50 hover:text-white hover:bg-white/5 rounded-xl px-3 h-9 text-xs">Accedi</Button></Link>
                <Link to="/auth"><Button size="sm" className="rounded-xl bg-white text-[#0a0a0a] hover:bg-white/90 px-4 h-9 text-xs font-semibold" data-testid="nav-cta-btn">Inizia gratis</Button></Link>
              </>
            )}
          </div>
        </motion.nav>
      </div>

      {/* ─── HERO ─── */}
      <div ref={heroRef} className="relative min-h-screen flex items-center justify-center pt-20">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full bg-violet-600/[0.06] blur-[150px]" />
          <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full bg-rose-600/[0.04] blur-[120px]" />
        </div>
        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative z-10 text-center px-6 max-w-4xl mx-auto">
          <motion.p initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR, ease: EASE, delay: 0.1 }} className="text-[11px] font-semibold tracking-[0.25em] uppercase text-white/30 mb-8">
            Social Media Management Platform
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR, ease: EASE, delay: 0.2 }} className="text-5xl sm:text-6xl lg:text-[5.5rem] font-bold leading-[1] tracking-tight">
            La tua <em className="not-italic bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent font-light italic">base</em> per
            <br />
            il <em className="not-italic bg-gradient-to-r from-violet-400 to-rose-400 bg-clip-text text-transparent italic">social</em> management
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR, ease: EASE, delay: 0.4 }} className="mt-8 text-base sm:text-lg text-white/40 max-w-xl mx-auto leading-relaxed">
            Analizza i competitor, crea contenuti con AI, gestisci il piano editoriale e collabora con il team. Tutto in un'unica piattaforma.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: DUR, ease: EASE, delay: 0.6 }} className="mt-10">
            <Link to="/auth">
              <button data-testid="hero-cta-btn" className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-white text-[#0a0a0a] text-base font-semibold hover:bg-white/90 transition-all duration-300">
                Inizia gratis <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </motion.div>
        </motion.div>
      </div>

      {/* ─── SHOWCASE 1: Analisi Video ─── */}
      <Section className="py-32" id="features">
        <div className="max-w-6xl mx-auto px-6">
          <motion.div variants={fadeUp} className="text-center mb-16">
            <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-violet-400/60 mb-4">Analisi Competitor</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Analizza i video.
              <br />
              <span className="text-white/30">Crea contenuti vincenti.</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <motion.div variants={fadeUp} className="flex flex-col justify-center min-h-[220px]">
              <AnimatePresence mode="wait">
                <motion.div key={analysisTab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE }}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
                      <activeAnalysis.icon className="w-5 h-5 text-violet-400" />
                    </div>
                    <h3 className="text-xl font-semibold">{activeAnalysis.title}</h3>
                  </div>
                  <p className="text-base text-white/40 leading-relaxed mb-6">{activeAnalysis.desc}</p>
                  <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-400 hover:text-violet-300 transition-colors">
                    Scopri di piu <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              </AnimatePresence>
            </motion.div>

            <motion.div variants={fadeUp}>
              <AnalysisMockup tab={analysisTab} />
            </motion.div>
          </div>

          <motion.div variants={fadeUp} className="mt-12">
            <TabBar tabs={analysisTabs.map(t => t.label)} active={analysisTab} onChange={setAnalysisTab} />
          </motion.div>
        </div>
      </Section>

      {/* ─── SHOWCASE 2: Piano Editoriale ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-6xl mx-auto px-6">
          <motion.div variants={fadeUp} className="text-center mb-16">
            <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-rose-400/60 mb-4">Piano Editoriale</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Pianifica. Approva.
              <br />
              <span className="text-white/30">Pubblica.</span>
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <motion.div variants={fadeUp} className="order-2 lg:order-1">
              <PedMockup tab={pedTab} />
            </motion.div>

            <motion.div variants={fadeUp} className="order-1 lg:order-2 flex flex-col justify-center min-h-[220px]">
              <AnimatePresence mode="wait">
                <motion.div key={pedTab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE }}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                      <activePed.icon className="w-5 h-5 text-rose-400" />
                    </div>
                    <h3 className="text-xl font-semibold">{activePed.title}</h3>
                  </div>
                  <p className="text-base text-white/40 leading-relaxed mb-6">{activePed.desc}</p>
                  <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-medium text-rose-400 hover:text-rose-300 transition-colors">
                    Scopri di piu <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          <motion.div variants={fadeUp} className="mt-12">
            <TabBar tabs={pedTabs.map(t => t.label)} active={pedTab} onChange={setPedTab} />
          </motion.div>
        </div>
      </Section>

      {/* ─── STATS ─── */}
      <Section className="py-24 border-y border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <motion.div key={i} variants={fadeUp} className="text-center">
                <p className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight"><Counter value={s.value} suffix={s.suffix} /></p>
                <p className="mt-2 text-sm text-white/30 tracking-wide">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── FEATURES GRID ─── */}
      <Section className="py-32">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div variants={fadeUp} className="mb-16 text-center">
            <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-white/25 mb-4">Tutto incluso</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">Quello che serve. Nient'altro.</h2>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/[0.04] rounded-2xl overflow-hidden">
            {[
              { icon: Video, title: "Analisi Video TikTok", desc: "Estrai hook, tagli, CTA, hashtag e musica con un link." },
              { icon: Scissors, title: "PED Workspace", desc: "Crea contenuti strutturati per tagli. Esporta in PDF." },
              { icon: Calendar, title: "Pubblicazioni", desc: "Piano editoriale con approvazioni e programmazione." },
              { icon: Sparkles, title: "AI Claude Opus", desc: "Generazione contenuti e brand identity con AI avanzata." },
              { icon: BarChart3, title: "Dashboard", desc: "Metriche, insight e suggerimenti strategici AI." },
              { icon: Users, title: "Team & Workflow", desc: "Collabora, assegna task, gestisci approvazioni." },
            ].map((f, i) => (
              <motion.div key={i} variants={fadeUp} className="bg-[#0a0a0a] p-8 group hover:bg-white/[0.015] transition-all duration-500 cursor-default">
                <div className="w-9 h-9 rounded-lg bg-white/[0.04] flex items-center justify-center mb-4 group-hover:bg-violet-500/10 transition-colors duration-500">
                  <f.icon className="w-4 h-4 text-white/40 group-hover:text-violet-400 transition-colors duration-500" />
                </div>
                <h3 className="text-base font-semibold mb-1.5 tracking-tight group-hover:text-violet-300 transition-colors duration-500">{f.title}</h3>
                <p className="text-sm text-white/30 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── FAQ ─── */}
      <Section className="py-32 border-t border-white/[0.06]" id="faq">
        <div className="max-w-2xl mx-auto px-6">
          <motion.div variants={fadeUp} className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Domande frequenti</h2>
            <p className="mt-3 text-base text-white/30">Tutto quello che devi sapere su SocialBase.</p>
          </motion.div>
          <motion.div variants={fadeUp} className="border-t border-white/[0.06]">
            {faqs.map((faq, i) => <FaqItem key={i} q={faq.q} a={faq.a} />)}
          </motion.div>
        </div>
      </Section>

      {/* ─── CTA ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.h2 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">Pronto a iniziare?</motion.h2>
          <motion.p variants={fadeUp} className="text-base sm:text-lg text-white/35 mb-10 max-w-lg mx-auto">Setup in 2 minuti, nessuna carta di credito richiesta.</motion.p>
          <motion.div variants={fadeUp}>
            <Link to="/auth">
              <button data-testid="cta-bottom-btn" className="inline-flex items-center gap-2.5 px-10 py-4 rounded-2xl bg-white text-[#0a0a0a] text-base font-semibold hover:bg-white/90 transition-all duration-300">
                Inizia gratis <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </motion.div>
        </div>
      </Section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/[0.06] py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center"><span className="text-[10px] font-black">S</span></div>
            <span className="text-sm text-white/25">SocialBase &copy; {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-white/25">
            <Link to="/privacy" className="hover:text-white/50 transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white/50 transition-colors">Terms of Service</Link>
            <a href="mailto:info@socialbase.pro" className="hover:text-white/50 transition-colors">Contatti</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
