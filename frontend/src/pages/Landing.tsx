import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { SocialbaseLogo } from "@/components/SocialbaseLogo";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowRight, Sparkles, CheckCircle2,
  BarChart3, Calendar, Target, Zap,
  FileText, Share2, Eye, Layers,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { Language } from "@/i18n/translations";
import type { TranslationKey } from "@/i18n/translations";

const featureKeys: { icon: typeof Calendar; titleKey: TranslationKey; descKey: TranslationKey }[] = [
  { icon: BarChart3, titleKey: "landing.feat.analytics", descKey: "landing.feat.analytics_desc" },
  { icon: Target, titleKey: "landing.feat.brand_identity", descKey: "landing.feat.brand_identity_desc" },
  { icon: FileText, titleKey: "landing.feat.pdf_report", descKey: "landing.feat.pdf_report_desc" },
  { icon: Layers, titleKey: "landing.feat.multi_brand", descKey: "landing.feat.multi_brand_desc" },
];

const proofKeys: TranslationKey[] = [
  "landing.proof.1", "landing.proof.2", "landing.proof.3",
  "landing.proof.4", "landing.proof.5", "landing.proof.6",
];

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.5, delay: i * 0.1, ease: "easeOut" as const },
  }),
};

export default function Landing() {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  // Load Tawk.to only on landing page
  React.useEffect(() => {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.async = true;
    script.src = "https://embed.tawk.to/69ab625d44500c1c344695d7/1jj2ngfob";
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    document.body.appendChild(script);
    return () => {
      // Cleanup Tawk.to when leaving landing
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
    <div className="min-h-screen bg-[#fafafa] overflow-x-hidden font-body">
      {/* ─── NAVBAR ─── */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#fafafa]/80 backdrop-blur-xl border-b border-black/[0.04]">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/">
            <SocialbaseLogo size="md" variant="dark" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-6">
            {/* Language toggle */}
            <button
              onClick={() => setLanguage(language === "it" ? "en" : "it")}
              className="flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-black/5 transition-colors"
            >
              <span className="text-base">{language === "it" ? "🇮🇹" : "🇬🇧"}</span>
              <span className="text-xs font-medium text-[#1a1a1a]/50 uppercase hidden sm:inline">{language}</span>
            </button>
            {user ? (
              <Link to="/dashboard" className="flex items-center gap-2">
                <Avatar className="h-9 w-9 border border-black/10">
                  <AvatarImage src={user.user_metadata?.avatar_url} alt={user.user_metadata?.full_name || "Profile"} />
                  <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                    {(user.user_metadata?.full_name || user.email || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-[#1a1a1a] hidden sm:inline">
                  {user.user_metadata?.full_name || t("landing.login")}
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="text-sm text-[#1a1a1a]/60 hover:text-[#1a1a1a] font-medium transition-colors hidden sm:inline"
                >
                  {t("landing.login")}
                </Link>
                <Link to="/auth?tab=register">
                  <Button size="sm" className="rounded-full px-4 sm:px-5 h-9 text-sm font-medium">
                    {t("landing.start_free")}
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ─── HERO ─── */}
      <section className="pt-28 pb-16 md:pt-40 md:pb-28 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 bg-primary/[0.08] text-primary rounded-full px-4 py-1.5 mb-8">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="text-xs font-medium tracking-wide">{t("landing.hero_badge")}</span>
            </div>

            <h1 className="text-[clamp(2rem,5.5vw,4.2rem)] font-heading leading-[1.08] tracking-tight text-[#1a1a1a] mb-6">
              {t("landing.hero_title_1")}
              <br />
              <span className="text-primary">{t("landing.hero_title_2")}</span>{t("landing.hero_title_3")}
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-[#1a1a1a]/50 max-w-2xl mx-auto mb-10 leading-relaxed font-normal">
              {t("landing.hero_desc")}
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/auth?tab=register">
                <Button size="lg" className="rounded-full px-8 h-12 text-sm font-medium gap-2">
                  {t("landing.start_free")} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/auth">
                <Button variant="outline" size="lg" className="rounded-full px-8 h-12 text-sm font-medium text-white bg-[#1a1a1a] border-[#1a1a1a] hover:bg-[#1a1a1a]/90">
                  <Eye className="w-4 h-4 mr-2" />
                  {t("landing.learn_more")}
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex items-center justify-center gap-8 sm:gap-12 md:gap-16 mt-16 pt-10 border-t border-[#1a1a1a]/[0.06]"
          >
            {[
              { value: "10x", labelKey: "landing.faster" as TranslationKey },
              { value: "500+", labelKey: "landing.active_creators" as TranslationKey },
              { value: "98%", labelKey: "landing.satisfaction" as TranslationKey },
            ].map((stat) => (
              <div key={stat.labelKey} className="text-center">
                <p className="text-xl sm:text-2xl md:text-3xl font-heading text-[#1a1a1a]">{stat.value}</p>
                <p className="text-xs text-[#1a1a1a]/40 mt-1 font-medium">{t(stat.labelKey)}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── FEATURES GRID ─── */}
      <section className="py-16 md:py-28 px-4 sm:px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="text-center mb-12 sm:mb-16">
            <p className="text-xs font-medium text-primary tracking-widest uppercase mb-3">{t("landing.features")}</p>
            <h2 className="text-[clamp(1.6rem,4vw,2.8rem)] font-heading tracking-tight text-[#1a1a1a] mb-4">
              {t("landing.features_title")}
            </h2>
            <p className="text-[#1a1a1a]/50 max-w-lg mx-auto text-sm sm:text-base">
              {t("landing.features_desc")}
            </p>
          </motion.div>

          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featureKeys.map((f, i) => (
              <motion.div
                key={f.titleKey}
                variants={fadeUp}
                custom={i}
                className="group p-5 sm:p-6 rounded-2xl border border-[#1a1a1a]/[0.04] bg-[#fafafa] hover:bg-white hover:border-primary/10 hover:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.08)] transition-all duration-300"
              >
                <div className="w-10 h-10 rounded-xl bg-primary/[0.08] flex items-center justify-center mb-4 group-hover:bg-primary/[0.12] transition-colors">
                  <f.icon className="w-5 h-5 text-primary" strokeWidth={1.8} />
                </div>
                <h3 className="text-base font-heading text-[#1a1a1a] mb-2">{t(f.titleKey)}</h3>
                <p className="text-sm text-[#1a1a1a]/50 leading-relaxed">{t(f.descKey)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── SOCIAL PROOF ─── */}
      <section className="py-16 md:py-28 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <motion.p variants={fadeUp} custom={0} className="text-xs font-medium text-primary tracking-widest uppercase mb-3">
                {t("landing.why_socialbase")}
              </motion.p>
              <motion.h2
                variants={fadeUp} custom={1}
                className="text-[clamp(1.6rem,4vw,2.8rem)] font-heading tracking-tight text-[#1a1a1a] mb-5"
              >
                {t("landing.chosen_by")}
                <br />
                {t("landing.of_creators")} <span className="text-primary">{t("landing.creators")}</span>
              </motion.h2>
              <motion.p variants={fadeUp} custom={2} className="text-[#1a1a1a]/50 leading-relaxed mb-8 max-w-md text-sm sm:text-base">
                {t("landing.social_proof_desc")}
              </motion.p>
              <motion.div variants={fadeUp} custom={3}>
                <Link to="/auth?tab=register">
                  <Button size="lg" className="rounded-full px-8 h-12 text-sm font-medium gap-2">
                    {t("landing.start_now")} <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="space-y-3">
              {proofKeys.map((key, i) => (
                <motion.div
                  key={key}
                  variants={fadeUp}
                  custom={i}
                  className="flex items-center gap-3 p-4 rounded-xl border border-[#1a1a1a]/[0.04] bg-white hover:border-primary/15 hover:shadow-sm transition-all duration-200"
                >
                  <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <p className="text-sm text-[#1a1a1a]/70">{t(key)}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="py-16 md:py-28 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-3xl bg-[#1a1a1a] p-8 sm:p-12 md:p-16 text-center"
          >
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-primary/20 blur-[120px] pointer-events-none" />
            <div className="relative z-10">
              <h2 className="text-[clamp(1.4rem,4vw,2.6rem)] font-heading tracking-tight text-white mb-4">
                {t("landing.your_brand_deserves")}{" "}
                <span className="text-primary">{t("landing.more")}</span>
              </h2>
              <p className="text-white/40 max-w-md mx-auto mb-8 leading-relaxed text-sm sm:text-base">
                {t("landing.cta_desc")}
              </p>
              <Link to="/auth?tab=register">
                <Button size="lg" className="rounded-full px-8 h-12 text-sm font-medium gap-2">
                  {t("landing.start_free")} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-[#1a1a1a]/[0.06] py-10 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <SocialbaseLogo size="sm" variant="dark" />
          <div className="flex items-center gap-8">
            <Link to="/auth" className="text-sm text-[#1a1a1a]/40 hover:text-[#1a1a1a]/70 transition-colors">
              {t("landing.login")}
            </Link>
            <Link to="/auth?tab=register" className="text-sm text-[#1a1a1a]/40 hover:text-[#1a1a1a]/70 transition-colors">
              {t("auth.register")}
            </Link>
            <Link to="/terms" className="text-sm text-[#1a1a1a]/40 hover:text-[#1a1a1a]/70 transition-colors">
              Termini di Servizio
            </Link>
            <Link to="/privacy" className="text-sm text-[#1a1a1a]/40 hover:text-[#1a1a1a]/70 transition-colors">
              Privacy Policy
            </Link>
          </div>
          <p className="text-xs text-[#1a1a1a]/30">
            © {new Date().getFullYear()} Socialbase
          </p>
        </div>
      </footer>
    </div>
  );
}
