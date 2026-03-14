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
  FileText, Share2, Eye, Layers, Users, TrendingUp,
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
    transition: { duration: 0.5, delay: i * 0.08, ease: "easeOut" as const },
  }),
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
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
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* ─── NAVBAR (Glass Header) ─── */}
      <nav className="glass-header fixed top-0 left-0 right-0 z-50" data-testid="landing-navbar">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <Link to="/" data-testid="logo-link">
            <SocialbaseLogo size="md" variant="light" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Language toggle */}
            <button
              onClick={() => setLanguage(language === "it" ? "en" : "it")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-white/5 transition-colors"
              data-testid="language-toggle"
            >
              <span className="text-base">{language === "it" ? "🇮🇹" : "🇬🇧"}</span>
              <span className="text-xs font-medium text-muted-foreground uppercase hidden sm:inline">{language}</span>
            </button>
            {user ? (
              <Link to="/dashboard" className="flex items-center gap-2 group" data-testid="dashboard-link">
                <Avatar className="avatar-social avatar-sm border-primary/30 group-hover:border-primary transition-colors">
                  <AvatarImage src={user.user_metadata?.avatar_url} alt={user.user_metadata?.full_name || "Profile"} />
                  <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                    {(user.user_metadata?.full_name || user.email || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium text-foreground hidden sm:inline">
                  {user.user_metadata?.full_name || t("landing.login")}
                </span>
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="text-sm text-muted-foreground hover:text-foreground font-medium transition-colors hidden sm:inline"
                  data-testid="login-link"
                >
                  {t("landing.login")}
                </Link>
                <Link to="/auth?tab=register" data-testid="signup-btn">
                  <Button className="btn-social-primary px-5 h-9 text-sm">
                    {t("landing.start_free")}
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* ─── HERO ─── */}
      <section className="pt-28 pb-16 md:pt-40 md:pb-28 px-4 sm:px-6 relative" data-testid="hero-section">
        {/* Background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-glow-primary opacity-30 pointer-events-none" />
        
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-2 mb-8 border border-primary/20"
            >
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-medium">{t("landing.hero_badge")}</span>
            </motion.div>

            {/* Hero Title */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-heading leading-[1.05] tracking-tight text-foreground mb-6">
              {t("landing.hero_title_1")}
              <br />
              <span className="text-gradient-primary">{t("landing.hero_title_2")}</span>
              {t("landing.hero_title_3")}
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              {t("landing.hero_desc")}
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link to="/auth?tab=register" data-testid="hero-cta-primary">
                <Button className="btn-social-primary px-8 h-12 text-base gap-2 btn-glow">
                  {t("landing.start_free")} <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/auth" data-testid="hero-cta-secondary">
                <Button className="btn-social-outline px-8 h-12 text-base gap-2">
                  <Eye className="w-4 h-4" />
                  {t("landing.learn_more")}
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Stats Row */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="flex items-center justify-center gap-8 sm:gap-12 md:gap-16 mt-20 pt-10 border-t border-border"
          >
            {[
              { value: "10x", labelKey: "landing.faster" as TranslationKey, icon: Zap },
              { value: "500+", labelKey: "landing.active_creators" as TranslationKey, icon: Users },
              { value: "98%", labelKey: "landing.satisfaction" as TranslationKey, icon: TrendingUp },
            ].map((stat, i) => (
              <motion.div 
                key={stat.labelKey} 
                className="text-center group"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <stat.icon className="w-4 h-4 text-primary opacity-60 group-hover:opacity-100 transition-opacity" />
                  <p className="text-2xl sm:text-3xl md:text-4xl font-heading font-bold text-foreground">{stat.value}</p>
                </div>
                <p className="text-xs text-muted-foreground font-medium">{t(stat.labelKey)}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── FEATURES GRID ─── */}
      <section className="py-20 md:py-32 px-4 sm:px-6 border-t border-border" data-testid="features-section">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            whileInView={{ opacity: 1, y: 0 }} 
            viewport={{ once: true }} 
            className="text-center mb-16"
          >
            <span className="inline-block text-xs font-semibold text-primary tracking-widest uppercase mb-4 px-3 py-1 rounded-full bg-primary/10">
              {t("landing.features")}
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-heading tracking-tight text-foreground mb-5">
              {t("landing.features_title")}
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-base md:text-lg">
              {t("landing.features_desc")}
            </p>
          </motion.div>

          <motion.div 
            variants={staggerContainer}
            initial="hidden" 
            whileInView="visible" 
            viewport={{ once: true }} 
            className="grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            {featureKeys.map((f, i) => (
              <motion.div
                key={f.titleKey}
                variants={fadeUp}
                custom={i}
                className="group feed-card rounded-2xl p-6 hover:bg-card transition-all duration-300 border border-transparent hover:border-border"
                data-testid={`feature-card-${i}`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                    <f.icon className="w-6 h-6 text-primary" strokeWidth={1.8} />
                  </div>
                  <div>
                    <h3 className="text-lg font-heading font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                      {t(f.titleKey)}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{t(f.descKey)}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ─── SOCIAL PROOF ─── */}
      <section className="py-20 md:py-32 px-4 sm:px-6 bg-card/50" data-testid="proof-section">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }}>
              <motion.span 
                variants={fadeUp} 
                custom={0} 
                className="inline-block text-xs font-semibold text-primary tracking-widest uppercase mb-4 px-3 py-1 rounded-full bg-primary/10"
              >
                {t("landing.why_socialbase")}
              </motion.span>
              <motion.h2
                variants={fadeUp} 
                custom={1}
                className="text-3xl sm:text-4xl md:text-5xl font-heading tracking-tight text-foreground mb-6"
              >
                {t("landing.chosen_by")}
                <br />
                {t("landing.of_creators")} <span className="text-primary">{t("landing.creators")}</span>
              </motion.h2>
              <motion.p 
                variants={fadeUp} 
                custom={2} 
                className="text-muted-foreground leading-relaxed mb-8 max-w-md text-base md:text-lg"
              >
                {t("landing.social_proof_desc")}
              </motion.p>
              <motion.div variants={fadeUp} custom={3}>
                <Link to="/auth?tab=register" data-testid="proof-cta">
                  <Button className="btn-social-primary px-8 h-12 text-base gap-2 btn-glow">
                    {t("landing.start_now")} <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </motion.div>
            </motion.div>

            <motion.div 
              variants={staggerContainer}
              initial="hidden" 
              whileInView="visible" 
              viewport={{ once: true }} 
              className="space-y-3"
            >
              {proofKeys.map((key, i) => (
                <motion.div
                  key={key}
                  variants={fadeUp}
                  custom={i}
                  className="flex items-center gap-4 p-4 rounded-xl bg-card border border-border hover:border-primary/30 hover:bg-card/80 transition-all duration-200 group"
                  data-testid={`proof-item-${i}`}
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 group-hover:scale-110 transition-all">
                    <CheckCircle2 className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-sm text-foreground/80 group-hover:text-foreground transition-colors">{t(key)}</p>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
      </section>

      {/* ─── CTA ─── */}
      <section className="py-20 md:py-32 px-4 sm:px-6" data-testid="cta-section">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative overflow-hidden rounded-3xl bg-card border border-border p-8 sm:p-12 md:p-16 text-center"
          >
            {/* Glow effect */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-glow-primary opacity-40 blur-[100px] pointer-events-none" />
            
            <div className="relative z-10">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-heading tracking-tight text-foreground mb-5">
                {t("landing.your_brand_deserves")}{" "}
                <span className="text-primary">{t("landing.more")}</span>
              </h2>
              <p className="text-muted-foreground max-w-lg mx-auto mb-10 leading-relaxed text-base md:text-lg">
                {t("landing.cta_desc")}
              </p>
              <Link to="/auth?tab=register" data-testid="final-cta">
                <Button className="btn-social-primary px-10 h-14 text-lg gap-2 btn-glow animate-pulse-glow">
                  {t("landing.start_free")} <ArrowRight className="w-5 h-5" />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-border py-12 px-4 sm:px-6" data-testid="footer">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <SocialbaseLogo size="sm" variant="light" />
          <div className="flex items-center gap-8 flex-wrap justify-center">
            <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {t("landing.login")}
            </Link>
            <Link to="/auth?tab=register" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {t("auth.register")}
            </Link>
            <Link to="/terms" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Termini di Servizio
            </Link>
            <Link to="/privacy" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              Privacy Policy
            </Link>
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Socialbase
          </p>
        </div>
      </footer>
    </div>
  );
}
