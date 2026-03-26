import React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { SocialbaseLogo } from "@/components/SocialbaseLogo";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import {
  ArrowRight, BarChart3, Calendar, Target,
  FileText, Layers, Users, TrendingUp,
  CheckCircle2, Eye, Zap,
} from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import type { TranslationKey } from "@/i18n/translations";

const features: { icon: typeof Calendar; titleKey: TranslationKey; descKey: TranslationKey }[] = [
  { icon: BarChart3, titleKey: "landing.feat.analytics", descKey: "landing.feat.analytics_desc" },
  { icon: Target, titleKey: "landing.feat.brand_identity", descKey: "landing.feat.brand_identity_desc" },
  { icon: FileText, titleKey: "landing.feat.pdf_report", descKey: "landing.feat.pdf_report_desc" },
  { icon: Layers, titleKey: "landing.feat.multi_brand", descKey: "landing.feat.multi_brand_desc" },
];

const proofKeys: TranslationKey[] = [
  "landing.proof.1", "landing.proof.2", "landing.proof.3",
  "landing.proof.4", "landing.proof.5", "landing.proof.6",
];

export default function Landing() {
  const { user } = useAuth();
  const { language, setLanguage, t } = useLanguage();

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
    <div className="min-h-screen bg-[#0A0A0A] overflow-x-hidden relative">
      {/* Subtle dot grid */}
      <div className="fixed inset-0 bg-grid pointer-events-none opacity-40" />

      {/* ─── NAVBAR ─── */}
      <nav className="glass-header fixed top-0 left-0 right-0 z-50" data-testid="landing-navbar">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-5 sm:px-6 h-16">
          <Link to="/" data-testid="logo-link">
            <SocialbaseLogo size="md" variant="light" />
          </Link>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setLanguage(language === "it" ? "en" : "it")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors"
              data-testid="language-toggle"
            >
              <span className="text-base">{language === "it" ? "\u{1F1EE}\u{1F1F9}" : "\u{1F1EC}\u{1F1E7}"}</span>
              <span className="text-xs font-medium text-[#999] uppercase hidden sm:inline">{language}</span>
            </button>
            {user ? (
              <Link to="/dashboard" className="group" data-testid="dashboard-link">
                <Avatar className="h-8 w-8 rounded-full shadow-[0_0_0_2px_#0A0A0A] group-hover:shadow-[0_0_0_2px_#FFDA33] transition-shadow">
                  <AvatarImage src={user.user_metadata?.avatar_url} />
                  <AvatarFallback className="bg-[#1a1a1a] text-white text-xs font-bold">
                    {(user.user_metadata?.full_name || user.email || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </Link>
            ) : (
              <>
                <Link to="/auth" className="text-sm text-[#999] hover:text-white font-medium transition-colors hidden sm:inline" data-testid="login-link">
                  {t("landing.login")}
                </Link>
                <Link to="/auth?tab=register" data-testid="signup-btn">
                  <Button className="px-5 h-9 text-sm gap-1.5">
                    {t("landing.start_free")}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ─── HERO ─── */}
      <section className="relative pt-36 pb-20 md:pt-52 md:pb-40 px-5 sm:px-6" data-testid="hero-section">
        {/* Ambient glow */}
        <div className="absolute top-24 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full opacity-20 pointer-events-none"
          style={{ background: "radial-gradient(ellipse, rgba(255,218,51,0.15), transparent 70%)" }} />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 mb-12"
              style={{ background: "rgba(255, 218, 51, 0.08)" }}
            >
              <span className="overline">{t("landing.hero_badge")}</span>
            </motion.div>

            {/* Title */}
            <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-light tracking-[-0.04em] text-white mb-7 leading-[0.95]">
              {t("landing.hero_title_1")}
              <br />
              <span className="text-gradient-gold font-semibold">{t("landing.hero_title_2")}</span>
              {t("landing.hero_title_3")}
            </h1>

            <p className="text-base md:text-lg text-[#999] max-w-xl mx-auto mb-14 leading-relaxed font-light">
              {t("landing.hero_desc")}
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/auth?tab=register" data-testid="hero-cta-primary">
                <Button size="lg" className="text-base gap-2 animate-pulse-glow">
                  {t("landing.start_free")} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/auth" data-testid="hero-cta-secondary">
                <Button variant="outline" size="lg" className="text-base gap-2">
                  <Eye className="w-4 h-4" />
                  {t("landing.learn_more")}
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-center gap-5 sm:gap-8 mt-28"
          >
            {[
              { value: "10x", labelKey: "landing.faster" as TranslationKey, icon: Zap },
              { value: "500+", labelKey: "landing.active_creators" as TranslationKey, icon: Users },
              { value: "98%", labelKey: "landing.satisfaction" as TranslationKey, icon: TrendingUp },
            ].map((stat, i) => (
              <motion.div
                key={stat.labelKey}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + i * 0.12 }}
                className="float-card px-7 py-6 sm:px-9 sm:py-7 text-center"
                data-testid={`stat-card-${i}`}
              >
                <div className="flex items-center justify-center gap-2 mb-2">
                  <stat.icon className="w-4 h-4 text-[#FFDA33] opacity-60" />
                  <p className="text-2xl sm:text-3xl font-semibold text-white">{stat.value}</p>
                </div>
                <p className="text-xs text-[#666]">{t(stat.labelKey)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── FEATURES ─── */}
      <section className="py-28 md:py-40 px-5 sm:px-6" data-testid="features-section">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-20"
          >
            <span className="overline mb-5 inline-block">{t("landing.features")}</span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-light tracking-[-0.03em] text-white mb-5">
              {t("landing.features_title")}
            </h2>
            <p className="text-[#999] max-w-lg mx-auto text-base font-light">
              {t("landing.features_desc")}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {features.map((f, i) => (
              <motion.div
                key={f.titleKey}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group float-card"
                data-testid={`feature-card-${i}`}
              >
                <div className="flex items-start gap-5">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-400"
                    style={{ background: "rgba(255, 218, 51, 0.06)" }}>
                    <f.icon className="w-5 h-5 text-[#FFDA33] opacity-70 group-hover:opacity-100 transition-opacity" strokeWidth={1.5} />
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-white mb-2 group-hover:text-[#FFDA33] transition-colors duration-300">
                      {t(f.titleKey)}
                    </h3>
                    <p className="text-sm text-[#777] leading-relaxed font-light">{t(f.descKey)}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SOCIAL PROOF ─── */}
      <section className="py-28 md:py-40 px-5 sm:px-6" data-testid="proof-section">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="overline mb-5 inline-block">{t("landing.why_socialbase")}</span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-light tracking-[-0.03em] text-white mb-6">
                {t("landing.chosen_by")}
                <br />
                {t("landing.of_creators")} <span className="text-gradient-gold font-semibold">{t("landing.creators")}</span>
              </h2>
              <p className="text-[#999] leading-relaxed mb-12 max-w-md text-base font-light">
                {t("landing.social_proof_desc")}
              </p>
              <Link to="/auth?tab=register" data-testid="proof-cta">
                <Button size="lg" className="text-base gap-2 animate-pulse-glow">
                  {t("landing.start_now")} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </motion.div>

            <div className="space-y-3">
              {proofKeys.map((key, i) => (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, x: 20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07 }}
                  className="flex items-center gap-4 p-4 rounded-2xl group transition-all duration-300 hover:bg-white/[0.03]"
                  data-testid={`proof-item-${i}`}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: "rgba(255, 218, 51, 0.06)" }}>
                    <CheckCircle2 className="w-4 h-4 text-[#FFDA33] opacity-70" />
                  </div>
                  <p className="text-sm text-[#999] group-hover:text-white transition-colors duration-300">{t(key)}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── FINAL CTA ─── */}
      <section className="py-28 md:py-40 px-5 sm:px-6" data-testid="cta-section">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="glass-card p-10 sm:p-14 md:p-20 text-center"
          >
            {/* Ambient glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/3 w-[400px] h-[300px] opacity-20 pointer-events-none"
              style={{ background: "radial-gradient(ellipse, rgba(255,218,51,0.15), transparent 70%)" }} />

            <div className="relative z-10">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-light tracking-[-0.03em] text-white mb-6">
                {t("landing.your_brand_deserves")}{" "}
                <span className="text-gradient-gold font-semibold">{t("landing.more")}</span>
              </h2>
              <p className="text-[#999] max-w-lg mx-auto mb-12 leading-relaxed text-base font-light">
                {t("landing.cta_desc")}
              </p>
              <Link to="/auth?tab=register" data-testid="final-cta">
                <Button size="lg" className="px-10 h-14 text-lg gap-2 animate-pulse-glow">
                  {t("landing.start_free")} <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="py-12 px-5 sm:px-6 relative z-10" data-testid="footer"
        style={{ boxShadow: "0 -1px 0 rgba(255,255,255,0.03)" }}>
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <SocialbaseLogo size="sm" variant="light" />
          <div className="flex items-center gap-8 flex-wrap justify-center">
            <Link to="/auth" className="text-sm text-[#666] hover:text-white transition-colors">{t("landing.login")}</Link>
            <Link to="/auth?tab=register" className="text-sm text-[#666] hover:text-white transition-colors">{t("auth.register")}</Link>
            <Link to="/terms" className="text-sm text-[#666] hover:text-white transition-colors">Termini</Link>
            <Link to="/privacy" className="text-sm text-[#666] hover:text-white transition-colors">Privacy</Link>
          </div>
          <p className="text-xs text-[#444]">&copy; {new Date().getFullYear()} Socialbase</p>
        </div>
      </footer>
    </div>
  );
}
