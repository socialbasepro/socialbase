import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useInView, useScroll, useTransform, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowRight, Video, Scissors, Calendar, Sparkles,
  BarChart3, Users, ChevronDown, Zap, Target,
  FileText, Download, TrendingUp, Shield,
} from "lucide-react";

/* ─── Brand ─── */
const GOLD = "#FFDA33";
const BG = "#0a0a0a";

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
    <motion.section
      ref={ref}
      id={id}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={stagger}
      className={className}
    >
      {children}
    </motion.section>
  );
}

/* ─── Counter ─── */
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

/* ─── FAQ Item ─── */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/[0.06]">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-6 text-left group"
        data-testid={`faq-${q.slice(0, 20).replace(/\s/g, "-").toLowerCase()}`}
      >
        <span className="text-base sm:text-lg font-medium text-white/90 group-hover:text-white transition-colors pr-4">{q}</span>
        <ChevronDown className={`w-5 h-5 text-white/30 shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <p className="pb-6 text-sm sm:text-base text-white/40 leading-relaxed">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Horizontal scrolling tab bar ─── */
function TabBar({ tabs, active, onChange }: { tabs: string[]; active: number; onChange: (i: number) => void }) {
  return (
    <div className="flex gap-1 overflow-x-auto scrollbar-hide py-2">
      {tabs.map((t, i) => (
        <button
          key={i}
          onClick={() => onChange(i)}
          className={`px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-300 ${
            active === i
              ? "bg-[#FFDA33]/10 text-[#FFDA33] border border-[#FFDA33]/20"
              : "text-white/35 hover:text-white/60 border border-transparent"
          }`}
        >
          {t}
        </button>
      ))}
    </div>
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
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden selection:bg-[#FFDA33]/20">

      {/* ─── FLOATING NAV ─── */}
      <div className="fixed top-0 left-0 right-0 z-50 flex justify-center pt-4 px-4">
        <motion.nav
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="bg-[#111111]/80 backdrop-blur-2xl border border-white/[0.06] rounded-2xl px-5 h-14 flex items-center gap-6 max-w-3xl w-full"
        >
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-[#FFDA33] flex items-center justify-center">
              <span className="text-[#0a0a0a] font-black text-[11px]">S</span>
            </div>
            <span className="text-sm font-semibold tracking-tight">SocialBase</span>
          </Link>

          <div className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {["Funzionalita", "Come funziona", "FAQ"].map((item, i) => (
              <a
                key={i}
                href={`#${["features", "how-it-works", "faq"][i]}`}
                className="px-3 py-1.5 text-[13px] text-white/40 hover:text-white/80 transition-colors rounded-lg"
              >
                {item}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm" className="rounded-xl bg-[#FFDA33] text-[#0a0a0a] hover:bg-[#FFDA33]/90 px-4 h-9 text-xs font-semibold">
                  Dashboard <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost" size="sm" className="text-white/50 hover:text-white hover:bg-white/5 rounded-xl px-3 h-9 text-xs">
                    Accedi
                  </Button>
                </Link>
                <Link to="/auth">
                  <Button size="sm" className="rounded-xl bg-[#FFDA33] text-[#0a0a0a] hover:bg-[#FFDA33]/90 px-4 h-9 text-xs font-semibold" data-testid="nav-cta-btn">
                    Inizia gratis
                  </Button>
                </Link>
              </>
            )}
          </div>
        </motion.nav>
      </div>

      {/* ─── HERO ─── */}
      <div ref={heroRef} className="relative min-h-screen flex items-center justify-center pt-20">
        {/* Ambient glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[20%] left-[15%] w-[500px] h-[400px] rounded-full bg-[#FFDA33]/[0.03] blur-[150px]" />
          <div className="absolute bottom-[20%] right-[15%] w-[400px] h-[400px] rounded-full bg-[#FFDA33]/[0.02] blur-[120px]" />
        </div>

        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative z-10 text-center px-6 max-w-4xl mx-auto">
          <motion.p
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.1 }}
            className="text-[11px] font-semibold tracking-[0.25em] uppercase text-white/30 mb-8"
          >
            Social Command Center
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.2 }}
            className="text-5xl sm:text-6xl lg:text-[5.5rem] font-bold leading-[1] tracking-tight"
          >
            Gestisci i tuoi{" "}
            <em className="not-italic italic" style={{ color: GOLD }}>social</em>
            <br />
            come un pro.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.4 }}
            className="mt-8 text-base sm:text-lg text-white/40 max-w-xl mx-auto leading-relaxed"
          >
            Analizza i competitor, crea contenuti con AI, gestisci il piano editoriale
            e collabora con il team. Tutto in un'unica piattaforma.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.6 }}
            className="mt-10"
          >
            <Link to="/auth">
              <button
                data-testid="hero-cta-btn"
                className="inline-flex items-center gap-2.5 px-8 py-4 rounded-2xl bg-white text-[#0a0a0a] text-base font-semibold hover:bg-white/90 transition-all duration-300 hover:shadow-[0_0_40px_rgba(255,218,51,0.15)]"
              >
                Inizia gratis
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </motion.div>
        </motion.div>
      </div>

      {/* ─── "Due strumenti. Una piattaforma." ─── */}
      <Section className="py-32 sm:py-40" id="how-it-works">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <motion.h2
            variants={fadeUp}
            className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1]"
          >
            Due strumenti.
            <br />
            <span className="text-white/30">Una piattaforma.</span>
          </motion.h2>
        </div>
      </Section>

      {/* ─── SHOWCASE 1: Analisi Video ─── */}
      <Section className="pb-32" id="features">
        <div className="max-w-7xl mx-auto px-6">
          {/* Section label */}
          <motion.p variants={fadeUp} className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-6" style={{ color: GOLD }}>
            Analisi Competitor
          </motion.p>

          {/* Big heading */}
          <motion.h2 variants={fadeUp} className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-6 max-w-2xl">
            Analizza i video.
            <br />
            <span className="text-white/30">Crea contenuti vincenti.</span>
          </motion.h2>

          {/* Content: text left + mockup right */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 mt-16 items-start">
            {/* Left: dynamic content based on tab */}
            <motion.div variants={fadeUp}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={analysisTab}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#FFDA33]/10 flex items-center justify-center">
                      <activeAnalysis.icon className="w-5 h-5" style={{ color: GOLD }} />
                    </div>
                    <h3 className="text-xl font-semibold">{activeAnalysis.title}</h3>
                  </div>
                  <p className="text-base text-white/40 leading-relaxed mb-6">{activeAnalysis.desc}</p>
                  <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors" style={{ color: GOLD }}>
                    Scopri di piu <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              </AnimatePresence>
            </motion.div>

            {/* Right: mockup card */}
            <motion.div variants={fadeUp} className="relative">
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                {/* Browser bar */}
                <div className="flex items-center gap-2 px-4 py-3 bg-white/[0.02] border-b border-white/[0.06]">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-[#FFDA33]/30" />
                    <div className="w-2 h-2 rounded-full bg-white/10" />
                    <div className="w-2 h-2 rounded-full bg-white/10" />
                  </div>
                  <div className="flex-1 mx-4">
                    <div className="h-5 rounded bg-white/[0.03] max-w-[180px] flex items-center justify-center">
                      <span className="text-[9px] text-white/15">socialbase.pro/analisi</span>
                    </div>
                  </div>
                </div>
                {/* Content */}
                <div className="p-5 space-y-3">
                  {["Hook", "Taglio 1", "Taglio 2", "CTA"].map((label, i) => (
                    <motion.div
                      key={label}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.1 * i, duration: 0.4 }}
                      className="rounded-lg bg-white/[0.03] p-4 border border-white/[0.05]"
                    >
                      <p className="text-[10px] uppercase tracking-[0.2em] text-[#FFDA33]/50 mb-2">{label}</p>
                      <div className="h-3 bg-white/[0.05] rounded-full w-full" />
                      {i < 2 && <div className="h-3 bg-white/[0.03] rounded-full w-3/4 mt-2" />}
                    </motion.div>
                  ))}
                  <div className="flex gap-2 pt-2">
                    <div className="px-3 py-1.5 rounded-full bg-[#FFDA33]/10 text-[10px]" style={{ color: GOLD }}>#trending</div>
                    <div className="px-3 py-1.5 rounded-full bg-white/[0.05] text-[10px] text-white/30">#fyp</div>
                    <div className="px-3 py-1.5 rounded-full bg-white/[0.05] text-[10px] text-white/30">#creator</div>
                  </div>
                </div>
              </div>
              {/* Glow */}
              <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-[#FFDA33]/[0.04] blur-[60px]" />
            </motion.div>
          </div>

          {/* Tab bar */}
          <motion.div variants={fadeUp} className="mt-12">
            <TabBar
              tabs={analysisTabs.map(t => t.label)}
              active={analysisTab}
              onChange={setAnalysisTab}
            />
          </motion.div>
        </div>
      </Section>

      {/* ─── SHOWCASE 2: Piano Editoriale ─── */}
      <Section className="py-32">
        <div className="max-w-7xl mx-auto px-6">
          <motion.p variants={fadeUp} className="text-[11px] font-semibold tracking-[0.25em] uppercase mb-6 text-right" style={{ color: GOLD }}>
            Piano Editoriale
          </motion.p>

          <motion.h2 variants={fadeUp} className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight mb-6 text-right max-w-2xl ml-auto">
            Pianifica. Approva.
            <br />
            <span className="text-white/30">Pubblica.</span>
          </motion.h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 mt-16 items-start">
            {/* Left: calendar mockup */}
            <motion.div variants={fadeUp} className="relative order-2 lg:order-1">
              <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-3 bg-white/[0.02] border-b border-white/[0.06]">
                  <div className="flex gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-[#FFDA33]/30" />
                    <div className="w-2 h-2 rounded-full bg-white/10" />
                    <div className="w-2 h-2 rounded-full bg-white/10" />
                  </div>
                  <div className="flex-1 mx-4">
                    <div className="h-5 rounded bg-white/[0.03] max-w-[200px] flex items-center justify-center">
                      <span className="text-[9px] text-white/15">socialbase.pro/pubblicazioni</span>
                    </div>
                  </div>
                </div>
                <div className="p-5">
                  {/* Mini calendar */}
                  <div className="grid grid-cols-7 gap-1 mb-5">
                    {["L", "M", "M", "G", "V", "S", "D"].map((d, i) => (
                      <div key={i} className="text-center text-[9px] text-white/25 py-1 font-medium">{d}</div>
                    ))}
                    {Array.from({ length: 28 }, (_, i) => (
                      <div
                        key={i}
                        className={`text-center text-[10px] py-2 rounded-lg transition-colors ${
                          [3, 7, 12, 15, 20, 24].includes(i)
                            ? "bg-[#FFDA33]/15 font-semibold"
                            : "text-white/20"
                        }`}
                        style={[3, 7, 12, 15, 20, 24].includes(i) ? { color: GOLD } : {}}
                      >
                        {i + 1}
                      </div>
                    ))}
                  </div>
                  {/* Posts list */}
                  <div className="space-y-2">
                    {[
                      { label: "Reel TikTok", status: "Approvato", color: "bg-emerald-500/15 text-emerald-400" },
                      { label: "Carosello IG", status: "In attesa", color: "bg-[#FFDA33]/15 text-[#FFDA33]" },
                      { label: "Story promo", status: "Bozza", color: "bg-white/[0.06] text-white/30" },
                    ].map((post, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.1 * i, duration: 0.4 }}
                        className="flex items-center justify-between rounded-lg bg-white/[0.02] p-3.5 border border-white/[0.05]"
                      >
                        <span className="text-xs text-white/50">{post.label}</span>
                        <span className={`text-[10px] px-2.5 py-1 rounded-full font-medium ${post.color}`}>{post.status}</span>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="absolute -bottom-6 -left-6 w-32 h-32 rounded-full bg-[#FFDA33]/[0.03] blur-[60px]" />
            </motion.div>

            {/* Right: dynamic text */}
            <motion.div variants={fadeUp} className="order-1 lg:order-2">
              <AnimatePresence mode="wait">
                <motion.div
                  key={pedTab}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-[#FFDA33]/10 flex items-center justify-center">
                      <activePed.icon className="w-5 h-5" style={{ color: GOLD }} />
                    </div>
                    <h3 className="text-xl font-semibold">{activePed.title}</h3>
                  </div>
                  <p className="text-base text-white/40 leading-relaxed mb-6">{activePed.desc}</p>
                  <Link to="/auth" className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors" style={{ color: GOLD }}>
                    Scopri di piu <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Tab bar */}
          <motion.div variants={fadeUp} className="mt-12">
            <TabBar
              tabs={pedTabs.map(t => t.label)}
              active={pedTab}
              onChange={setPedTab}
            />
          </motion.div>
        </div>
      </Section>

      {/* ─── STATS ─── */}
      <Section className="py-24 border-y border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <motion.div key={i} variants={fadeUp} className="text-center">
                <p className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight" style={{ color: GOLD }}>
                  <Counter value={s.value} suffix={s.suffix} />
                </p>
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
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Quello che serve. Nient'altro.
            </h2>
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
              <motion.div
                key={i}
                variants={fadeUp}
                className="bg-[#0a0a0a] p-8 group hover:bg-white/[0.015] transition-all duration-500 cursor-default"
              >
                <div className="w-9 h-9 rounded-lg bg-white/[0.04] flex items-center justify-center mb-4 group-hover:bg-[#FFDA33]/10 transition-colors duration-500">
                  <f.icon className="w-4.5 h-4.5 text-white/40 group-hover:text-[#FFDA33] transition-colors duration-500" />
                </div>
                <h3 className="text-base font-semibold mb-1.5 tracking-tight group-hover:text-[#FFDA33] transition-colors duration-500">
                  {f.title}
                </h3>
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
            {faqs.map((faq, i) => (
              <FaqItem key={i} q={faq.q} a={faq.a} />
            ))}
          </motion.div>
        </div>
      </Section>

      {/* ─── CTA ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.h2 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
            Pronto a iniziare?
          </motion.h2>
          <motion.p variants={fadeUp} className="text-base sm:text-lg text-white/35 mb-10 max-w-lg mx-auto">
            Setup in 2 minuti, nessuna carta di credito richiesta.
          </motion.p>
          <motion.div variants={fadeUp}>
            <Link to="/auth">
              <button
                data-testid="cta-bottom-btn"
                className="inline-flex items-center gap-2.5 px-10 py-4 rounded-2xl bg-[#FFDA33] text-[#0a0a0a] text-base font-semibold hover:bg-[#FFDA33]/90 transition-all duration-300 hover:shadow-[0_0_50px_rgba(255,218,51,0.2)]"
              >
                Inizia gratis
                <ArrowRight className="w-4 h-4" />
              </button>
            </Link>
          </motion.div>
        </div>
      </Section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/[0.06] py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#FFDA33]/20 flex items-center justify-center">
              <span className="text-[10px] font-black" style={{ color: GOLD }}>S</span>
            </div>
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
