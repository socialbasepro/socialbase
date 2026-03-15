import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable/index";
import { useLanguage } from "@/i18n/LanguageContext";
import type { Language } from "@/i18n/translations";
import socialbaseLogo from "@/assets/socialbase-logo.png";

export default function Auth() {
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(searchParams.get("tab") !== "register");
  const refFromUrl = searchParams.get("ref");
  if (refFromUrl) localStorage.setItem("sb_ref", refFromUrl);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLogin && (!acceptTerms || !acceptPrivacy)) {
      toast.error(language === "it"
        ? "Devi accettare i Termini e Condizioni e la Privacy Policy per registrarti."
        : "You must accept the Terms and Conditions and Privacy Policy to register.");
      return;
    }
    setLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success(t("auth.login_success"));
        navigate("/");
      } else {
        const refCode = searchParams.get("ref") || localStorage.getItem("sb_ref");
        const { data: signUpData, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, ref_code: refCode || undefined },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        
        // Send welcome email via our backend
        const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
        try {
          await fetch(`${backendUrl}/api/email/welcome`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recipient_email: email,
              full_name: fullName || "Utente",
              confirmation_url: `${window.location.origin}/auth?confirm=true`
            })
          });
        } catch (e) {
          console.log('Welcome email failed', e);
        }
        
        if (refCode && signUpData.user) {
          const { data: codeData } = await supabase
            .from("affiliate_codes")
            .select("user_id")
            .eq("code", refCode)
            .maybeSingle();
          if (codeData && codeData.user_id !== signUpData.user.id) {
            await supabase.from("affiliate_referrals").insert({
              affiliate_user_id: codeData.user_id,
              referred_user_id: signUpData.user.id,
              referred_email: email,
              status: "registered",
            });
            
            // Notify affiliate about new referral
            try {
              // Get affiliate's email
              const { data: affiliateUser } = await supabase
                .from("profiles")
                .select("email")
                .eq("id", codeData.user_id)
                .maybeSingle();
              
              if (affiliateUser?.email) {
                await fetch(`${backendUrl}/api/email/affiliate-referral`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    recipient_email: affiliateUser.email,
                    referred_email: email,
                    referral_status: "registered"
                  })
                });
              }
            } catch (e) {
              console.log('Affiliate referral email failed', e);
            }
          }
          localStorage.removeItem("sb_ref");
        }
        toast.success(t("auth.register_success"));
        navigate("/dashboard");
      }
    } catch (error: any) {
      const msg = error?.message || "Errore sconosciuto";
      if (msg.toLowerCase().includes("load failed") || msg.toLowerCase().includes("failed to fetch")) {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (currentSession) {
          navigate("/dashboard");
          return;
        }
      }
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background" data-testid="auth-page">
      {/* Left – Form */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-10 relative">
        {/* Background glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-glow-primary opacity-20 pointer-events-none" />
        
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="absolute top-6 left-6 z-10"
        >
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
            data-testid="back-link"
          >
            <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            {t("auth.back_to_site")}
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
          className="w-full max-w-md relative z-10"
        >
          {/* Logo */}
          <div className="flex justify-center mb-8">
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="w-20 h-20 rounded-full bg-card border border-border flex items-center justify-center glow-primary"
            >
              <img src={socialbaseLogo} alt="Socialbase" className="h-8" draggable={false} />
            </motion.div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-center text-foreground" data-testid="auth-title">
            {isLogin ? t("auth.welcome_back") : t("auth.create_account")}
          </h1>
          <p className="text-sm text-muted-foreground text-center mt-2 mb-8">
            {isLogin ? t("auth.login_subtitle") : t("auth.register_subtitle")}
          </p>

          {/* Language selector */}
          <div className="flex items-center justify-center gap-2 mb-8">
            <Label className="text-xs text-muted-foreground">{t("auth.language")}:</Label>
            <div className="flex rounded-full border border-border overflow-hidden bg-card">
              {(["it", "en"] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-4 py-2 text-sm flex items-center gap-1.5 transition-all duration-200 ${
                    language === lang 
                      ? "bg-primary text-white" 
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }`}
                  data-testid={`lang-${lang}`}
                >
                  <span className="text-base leading-none">{lang === "it" ? "🇮🇹" : "🇬🇧"}</span>
                  <span className="text-xs font-semibold uppercase">{lang}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="space-y-1.5"
              >
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("auth.full_name")}
                  required={!isLogin}
                  className="h-12 rounded-full bg-input border-border px-5 placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                  data-testid="fullname-input"
                />
              </motion.div>
            )}
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              className="h-12 rounded-full bg-input border-border px-5 placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              data-testid="email-input"
            />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              minLength={6}
              className="h-12 rounded-full bg-input border-border px-5 placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              data-testid="password-input"
            />

            {!isLogin && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-3 pt-2"
              >
                <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-border">
                  <Checkbox
                    id="accept-terms"
                    checked={acceptTerms}
                    onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                    className="mt-0.5 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    data-testid="terms-checkbox"
                  />
                  <label htmlFor="accept-terms" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    {language === "it" ? (
                      <>Accetto i <Link to="/terms" target="_blank" className="text-primary hover:underline">Termini e Condizioni</Link> del servizio.</>
                    ) : (
                      <>I accept the <Link to="/terms" target="_blank" className="text-primary hover:underline">Terms and Conditions</Link> of service.</>
                    )}
                  </label>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-xl bg-card/50 border border-border">
                  <Checkbox
                    id="accept-privacy"
                    checked={acceptPrivacy}
                    onCheckedChange={(checked) => setAcceptPrivacy(checked === true)}
                    className="mt-0.5 border-border data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    data-testid="privacy-checkbox"
                  />
                  <label htmlFor="accept-privacy" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    {language === "it" ? (
                      <>Ho letto e accetto la <Link to="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link> e acconsento al trattamento dei miei dati personali ai sensi del GDPR.</>
                    ) : (
                      <>I have read and accept the <Link to="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link> and consent to the processing of my personal data under GDPR.</>
                    )}
                  </label>
                </div>
              </motion.div>
            )}

            <Button
              type="submit"
              className="w-full h-12 rounded-full text-sm font-semibold uppercase tracking-wider btn-social-primary btn-glow"
              disabled={loading || (!isLogin && (!acceptTerms || !acceptPrivacy))}
              data-testid="submit-btn"
            >
              {loading ? t("loading") : isLogin ? t("auth.login") : t("auth.register")}
            </Button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-4 my-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground uppercase tracking-wider">oppure</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Google */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 rounded-full gap-3 border-border hover:bg-white/5 hover:border-primary/30 transition-all"
            onClick={async () => {
              const { error } = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin,
              });
              if (error) toast.error(error.message);
            }}
            data-testid="google-btn"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            {t("auth.continue_google")}
          </Button>

          {/* Footer links */}
          <div className="mt-8 flex items-center justify-center gap-4 text-[10px] text-muted-foreground uppercase tracking-wider">
            <Link to="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
            <span className="text-border">•</span>
            <Link to="/terms" className="hover:text-primary transition-colors">Termini e Condizioni</Link>
          </div>

          {/* Toggle login/register */}
          <div className="mt-6 text-center">
            <button
              onClick={() => { setIsLogin(!isLogin); setAcceptTerms(false); setAcceptPrivacy(false); }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
              data-testid="toggle-auth-mode"
            >
              {isLogin ? t("auth.no_account") : t("auth.has_account")}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Right – Social decorative panel */}
      <div className="hidden lg:flex flex-1 sticky top-0 h-screen overflow-hidden relative bg-card border-l border-border">
        {/* Abstract background */}
        <div className="absolute inset-0 bg-glow-primary opacity-30" />
        <div className="absolute top-1/4 right-1/4 w-96 h-96 rounded-full bg-primary/10 blur-[100px]" />
        <div className="absolute bottom-1/4 left-1/4 w-64 h-64 rounded-full bg-accent/10 blur-[80px]" />
        
        {/* Content */}
        <div className="relative z-10 flex flex-col items-center justify-center w-full p-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-center"
          >
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary rounded-full px-4 py-2 mb-6 border border-primary/20">
              <Sparkles className="w-4 h-4" />
              <span className="text-sm font-medium">Social Command Center</span>
            </div>
            
            <h2 className="text-3xl sm:text-4xl font-heading font-bold text-foreground mb-4">
              Gestisci i tuoi <span className="text-primary">social</span>
              <br />come un pro
            </h2>
            
            <p className="text-muted-foreground max-w-sm mx-auto mb-8">
              Analytics avanzate, pianificazione contenuti e reportistica professionale in un'unica piattaforma.
            </p>

            {/* Social proof */}
            <div className="flex items-center justify-center gap-6">
              <div className="flex -space-x-3">
                {[
                  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop",
                  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&h=100&fit=crop",
                  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop",
                ].map((src, i) => (
                  <motion.img
                    key={i}
                    src={src}
                    alt=""
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + i * 0.1 }}
                    className="w-10 h-10 rounded-full border-2 border-background object-cover"
                  />
                ))}
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">500+</span>
                </div>
                <span className="text-xs text-muted-foreground">creator attivi</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
