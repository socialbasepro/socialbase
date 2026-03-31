import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { motion, useInView, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowRight, BarChart3, Calendar, FileText, Layers,
  Users, TrendingUp, Zap, Play, Target, Hash,
  Sparkles, Eye, Video, Scissors, Download, Shield,
} from "lucide-react";

/* ─── Custom Figma-style bezier 800ms ─── */
const EASE = [0.25, 0.1, 0.25, 1.0] as const;
const DUR = 0.8;
const fadeUp = {
  hidden: { opacity: 0, y: 60 },
  visible: { opacity: 1, y: 0, transition: { duration: DUR, ease: EASE } },
};
const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DUR, ease: EASE } },
};
const stagger = { visible: { transition: { staggerChildren: 0.15 } } };

function Section({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.section
      ref={ref}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      variants={stagger}
      className={className}
    >
      {children}
    </motion.section>
  );
}

/* ─── Stats counter ─── */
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

/* ─── Feature cards data ─── */
const features = [
  {
    icon: Video,
    title: "Analisi Video TikTok",
    desc: "Analizza i video dei competitor con AI. Estrai hook, tagli, CTA, hashtag e musica in un click.",
    color: "from-rose-500/20 to-pink-600/10",
    border: "border-rose-500/20",
  },
  {
    icon: Scissors,
    title: "PED Workspace",
    desc: "Importa le ispirazioni e crea contenuti strutturati per tagli. Esporta tutto in PDF.",
    color: "from-blue-500/20 to-cyan-600/10",
    border: "border-blue-500/20",
  },
  {
    icon: Calendar,
    title: "Pubblicazioni",
    desc: "Piano editoriale completo con approvazioni, programmazione e gestione multi-brand.",
    color: "from-amber-500/20 to-orange-600/10",
    border: "border-amber-500/20",
  },
  {
    icon: Sparkles,
    title: "AI Claude Opus",
    desc: "Generazione contenuti, brand identity, suggerimenti strategici powered by Claude Opus 4.6.",
    color: "from-violet-500/20 to-purple-600/10",
    border: "border-violet-500/20",
  },
  {
    icon: BarChart3,
    title: "Dashboard Strategica",
    desc: "Insight dettagliati, metriche di performance e suggerimenti AI personalizzati per ogni brand.",
    color: "from-emerald-500/20 to-green-600/10",
    border: "border-emerald-500/20",
  },
  {
    icon: Users,
    title: "Team & Workflow",
    desc: "Collabora con il team, assegna task, gestisci approvazioni con notifiche email automatiche.",
    color: "from-sky-500/20 to-blue-600/10",
    border: "border-sky-500/20",
  },
];

const techStack = [
  { name: "Claude Opus 4.6", desc: "AI di ultima generazione per contenuti e analisi" },
  { name: "Analisi Video", desc: "Estrazione automatica di struttura e copy dai video" },
  { name: "Export PDF", desc: "Scarica singoli contenuti o l'intero piano editoriale" },
  { name: "Multi-Brand", desc: "Gestisci più brand da un'unica dashboard" },
  { name: "TikTok Integration", desc: "Connetti il profilo e analizza i competitor" },
  { name: "Real-time Workflow", desc: "Approvazioni, commenti e notifiche in tempo reale" },
];

const stats = [
  { value: 6, suffix: "+", label: "Funzionalità AI" },
  { value: 100, suffix: "%", label: "Analisi automatizzata" },
  { value: 30, suffix: "+", label: "Contenuti per brand" },
  { value: 5, suffix: "s", label: "Tempo medio analisi" },
];

export default function Landing() {
  const { user } = useAuth();
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  React.useEffect(() => {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = "https://embed.tawk.to/69ab625d44500c1c344695d7/1jj2ngfob";
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    document.body.appendChild(script);
    return () => {
      script.remove();
      const tawkWidget = document.querySelector('[id^="tawk-"]');
      if (tawkWidget) tawkWidget.remove();
      const tawkIframes = document.querySelectorAll('iframe[title*="chat"]');
      tawkIframes.forEach(el => el.remove());
      if ((window as any).Tawk_API) {
        try { (window as any).Tawk_API = undefined; } catch {}
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden selection:bg-white/20">
      {/* ─── NAV ─── */}
      <motion.nav
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-[#0a0a0a]/70 border-b border-white/[0.06]"
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-white to-white/60 flex items-center justify-center">
              <span className="text-[#0a0a0a] font-black text-sm">S</span>
            </div>
            <span className="text-lg font-semibold tracking-tight">SocialBase</span>
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm" className="rounded-full bg-white text-[#0a0a0a] hover:bg-white/90 px-5 font-medium">
                  Dashboard <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/auth">
                  <Button variant="ghost" size="sm" className="text-white/60 hover:text-white hover:bg-white/5 rounded-full px-4">
                    Accedi
                  </Button>
                </Link>
                <Link to="/auth">
                  <Button size="sm" className="rounded-full bg-white text-[#0a0a0a] hover:bg-white/90 px-5 font-medium">
                    Inizia gratis
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </motion.nav>

      {/* ─── HERO ─── */}
      <div ref={heroRef} className="relative min-h-screen flex items-center justify-center pt-16">
        {/* Gradient orbs */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full bg-violet-600/8 blur-[120px]" />
          <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full bg-rose-600/6 blur-[100px]" />
        </div>

        <motion.div style={{ y: heroY, opacity: heroOpacity }} className="relative z-10 text-center px-6 max-w-5xl mx-auto">
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.1 }}
            className="text-sm font-medium tracking-widest uppercase text-white/40 mb-6"
          >
            Social Media Management Platform
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.2 }}
            className="text-5xl sm:text-6xl lg:text-8xl font-bold leading-[0.95] tracking-tight"
          >
            La tua <em className="not-italic bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent font-light italic">base</em> per
            <br />
            il <em className="not-italic bg-gradient-to-r from-violet-400 to-rose-400 bg-clip-text text-transparent italic">social</em> management
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.4 }}
            className="mt-8 text-lg sm:text-xl text-white/50 max-w-2xl mx-auto leading-relaxed font-light"
          >
            Analizza i competitor, crea contenuti con AI, gestisci il piano editoriale
            e collabora con il team. Tutto in un'unica piattaforma.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR, ease: EASE, delay: 0.6 }}
            className="mt-10 flex items-center justify-center gap-4"
          >
            <Link to="/auth">
              <Button size="lg" className="rounded-full bg-white text-[#0a0a0a] hover:bg-white/90 px-8 h-12 text-base font-medium gap-2 shadow-2xl shadow-white/10">
                Inizia gratis <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </motion.div>

          {/* Scroll indicator */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.2, duration: 1 }}
            className="absolute bottom-8 left-1/2 -translate-x-1/2"
          >
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              className="w-5 h-8 rounded-full border border-white/20 flex items-start justify-center p-1"
            >
              <div className="w-1 h-2 rounded-full bg-white/40" />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* ─── STATS ─── */}
      <Section className="py-24 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <motion.div key={i} variants={fadeUp} className="text-center">
                <p className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight">
                  <Counter value={s.value} suffix={s.suffix} />
                </p>
                <p className="mt-2 text-sm text-white/40 tracking-wide">{s.label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── INTRO TEXT (Bending Spoons style letter reveal) ─── */}
      <Section className="py-32">
        <div className="max-w-4xl mx-auto px-6">
          <motion.p
            variants={fadeUp}
            className="text-2xl sm:text-3xl lg:text-4xl font-light leading-relaxed text-white/70"
          >
            SocialBase nasce per chi gestisce i social media professionalmente.{" "}
            <span className="text-white font-normal">Non è un semplice scheduler</span>, ma un workspace completo
            dove analizzare i competitor, creare contenuti strutturati per tagli,
            e gestire il piano editoriale con il proprio team.{" "}
            <span className="text-white font-normal">AI di ultima generazione</span> integrata in ogni fase del lavoro.
          </motion.p>
        </div>
      </Section>

      {/* ─── FEATURES GRID ─── */}
      <Section className="py-24">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div variants={fadeUp} className="mb-16">
            <p className="text-sm font-medium tracking-widest uppercase text-white/30 mb-4">Funzionalità</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Tutto quello che serve
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((f, i) => (
              <motion.div
                key={i}
                variants={fadeUp}
                whileHover={{ y: -4, transition: { duration: 0.3 } }}
                className={`group relative rounded-2xl border ${f.border} bg-gradient-to-br ${f.color} p-6 sm:p-8 cursor-default overflow-hidden`}
              >
                {/* Hover glow */}
                <div className="absolute inset-0 bg-white/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                <div className="relative z-10">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.08] flex items-center justify-center mb-5 group-hover:bg-white/[0.12] transition-colors">
                    <f.icon className="w-5 h-5 text-white/70" />
                  </div>
                  <h3 className="text-lg font-semibold mb-2 tracking-tight">{f.title}</h3>
                  <p className="text-sm text-white/50 leading-relaxed">{f.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── SHOWCASE SECTION ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div variants={fadeUp}>
              <p className="text-sm font-medium tracking-widest uppercase text-violet-400/60 mb-4">Analisi Video</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6">
                Studia i competitor.
                <br />
                <span className="text-white/50">Crea meglio.</span>
              </h2>
              <p className="text-base text-white/40 leading-relaxed mb-8">
                Inserisci un link TikTok e la nostra AI analizza il video estraendo hook, contenuto diviso per tagli,
                CTA, hashtag e musica. Importa le analisi nel PED Workspace e crea i tuoi contenuti partendo dalle migliori ispirazioni.
              </p>
              <div className="space-y-4">
                {["Analisi strutturata con AI Claude Opus", "Contenuti divisi per tagli del video", "Export PDF singolo o in blocco"].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-violet-500/20 flex items-center justify-center shrink-0">
                      <Zap className="w-3 h-3 text-violet-400" />
                    </div>
                    <span className="text-sm text-white/60">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div variants={fadeUp} className="relative">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6 backdrop-blur-sm">
                <div className="space-y-3">
                  {["Hook", "Taglio 1", "Taglio 2", "CTA"].map((label, i) => (
                    <div key={i} className="rounded-lg bg-white/[0.04] p-4 border border-white/[0.06]">
                      <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">{label}</p>
                      <div className="h-3 bg-white/[0.06] rounded w-full" />
                      {i < 2 && <div className="h-3 bg-white/[0.04] rounded w-3/4 mt-1.5" />}
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <div className="px-3 py-1.5 rounded-full bg-violet-500/20 text-[10px] text-violet-300">#trending</div>
                  <div className="px-3 py-1.5 rounded-full bg-rose-500/20 text-[10px] text-rose-300">#fyp</div>
                  <div className="px-3 py-1.5 rounded-full bg-blue-500/20 text-[10px] text-blue-300">#contentcreator</div>
                </div>
              </div>
              {/* Floating accent */}
              <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-violet-600/10 blur-[40px]" />
            </motion.div>
          </div>
        </div>
      </Section>

      {/* ─── TECH STACK (Bending Spoons "Proprietary technologies" style) ─── */}
      <Section className="py-24 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div variants={fadeUp} className="mb-16">
            <p className="text-sm font-medium tracking-widest uppercase text-white/30 mb-4">Tecnologie</p>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              Powered by AI
            </h2>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-white/[0.06] rounded-2xl overflow-hidden">
            {techStack.map((tech, i) => (
              <motion.div
                key={i}
                variants={fadeUp}
                className="bg-[#0a0a0a] p-8 group hover:bg-white/[0.02] transition-colors duration-500"
              >
                <h3 className="text-base font-semibold mb-1 tracking-tight group-hover:text-violet-300 transition-colors duration-500">
                  {tech.name}
                </h3>
                <p className="text-sm text-white/35">{tech.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </Section>

      {/* ─── WORKFLOW SECTION ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div variants={fadeUp} className="order-2 lg:order-1 relative">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-6">
                {/* Mini calendar mockup */}
                <div className="grid grid-cols-7 gap-1 mb-4">
                  {["L", "M", "M", "G", "V", "S", "D"].map((d, i) => (
                    <div key={i} className="text-center text-[9px] text-white/30 py-1">{d}</div>
                  ))}
                  {Array.from({ length: 28 }, (_, i) => (
                    <div
                      key={i}
                      className={`text-center text-[10px] py-1.5 rounded ${
                        [3, 7, 12, 15, 20, 24].includes(i)
                          ? "bg-violet-500/30 text-violet-300 font-medium"
                          : "text-white/25"
                      }`}
                    >
                      {i + 1}
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  {[
                    { label: "Reel TikTok", status: "Approvato", color: "bg-emerald-500/20 text-emerald-300" },
                    { label: "Carosello IG", status: "In attesa", color: "bg-amber-500/20 text-amber-300" },
                    { label: "Story promo", status: "Bozza", color: "bg-white/10 text-white/40" },
                  ].map((post, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg bg-white/[0.03] p-3 border border-white/[0.06]">
                      <span className="text-xs text-white/60">{post.label}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${post.color}`}>{post.status}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="absolute -bottom-4 -left-4 w-32 h-32 rounded-full bg-rose-600/8 blur-[50px]" />
            </motion.div>

            <motion.div variants={fadeUp} className="order-1 lg:order-2">
              <p className="text-sm font-medium tracking-widest uppercase text-rose-400/60 mb-4">Pubblicazioni</p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mb-6">
                Pianifica. Approva.
                <br />
                <span className="text-white/50">Pubblica.</span>
              </h2>
              <p className="text-base text-white/40 leading-relaxed mb-8">
                Calendario editoriale con gestione approvazioni, commenti collaborativi, e workflow personalizzabili.
                Ogni post passa attraverso un flusso chiaro: bozza, revisione, approvazione, pubblicazione.
              </p>
              <div className="space-y-4">
                {["Approvazioni con un click", "Blocco date e orari passati", "Export PDF del piano editoriale"].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
                      <Target className="w-3 h-3 text-rose-400" />
                    </div>
                    <span className="text-sm text-white/60">{item}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </Section>

      {/* ─── CTA ─── */}
      <Section className="py-32 border-t border-white/[0.06]">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <motion.h2 variants={fadeUp} className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
            Pronto a iniziare?
          </motion.h2>
          <motion.p variants={fadeUp} className="text-lg text-white/40 mb-10 max-w-xl mx-auto">
            Unisciti a chi gestisce i social in modo professionale.
            Setup in 2 minuti, nessuna carta di credito richiesta.
          </motion.p>
          <motion.div variants={fadeUp}>
            <Link to="/auth">
              <Button size="lg" className="rounded-full bg-white text-[#0a0a0a] hover:bg-white/90 px-10 h-14 text-base font-medium gap-2 shadow-2xl shadow-white/10">
                Inizia gratis <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </Section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-white/[0.06] py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-white/10 flex items-center justify-center">
              <span className="text-[10px] font-black">S</span>
            </div>
            <span className="text-sm text-white/30">SocialBase &copy; {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-6 text-xs text-white/30">
            <Link to="/privacy" className="hover:text-white/60 transition-colors">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-white/60 transition-colors">Terms of Service</Link>
            <a href="mailto:info@socialbase.pro" className="hover:text-white/60 transition-colors">Contatti</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
