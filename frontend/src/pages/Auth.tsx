import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { lovable } from "@/integrations/lovable/index";
import { useLanguage } from "@/i18n/LanguageContext";
import type { Language } from "@/i18n/translations";
import authDecoration from "@/assets/auth-decoration.png";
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
          }
          localStorage.removeItem("sb_ref");
        }
        toast.success(t("auth.register_success"));
        navigate("/dashboard");
      }
    } catch (error: any) {
      const msg = error?.message || "Errore sconosciuto";
      // Suppress "Load failed" network glitches – the signup may have succeeded
      if (msg.toLowerCase().includes("load failed") || msg.toLowerCase().includes("failed to fetch")) {
        // Re-check if user is now logged in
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
    <div className="min-h-screen flex bg-background">
      {/* Left – Form */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-10 relative">
        <motion.div
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="absolute top-6 left-6"
        >
          <Link
            to="/"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("auth.back_to_site")}
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
          className="w-full max-w-md"
        >
          {/* Logo circle */}
          <div className="flex justify-center mb-8">
            <div className="w-24 h-24 rounded-full border border-border/60 flex items-center justify-center">
              <img src={socialbaseLogo} alt="Socialbase" className="h-8" draggable={false} />
            </div>
          </div>

          <h1 className="text-2xl font-heading font-bold text-center">
            {isLogin ? t("auth.welcome_back") : t("auth.create_account")}
          </h1>
          <p className="text-sm text-muted-foreground text-center mt-1 mb-8">
            {isLogin ? t("auth.login_subtitle") : t("auth.register_subtitle")}
          </p>

          {/* Language selector */}
          <div className="flex items-center justify-center gap-2 mb-8">
            <Label className="text-xs text-muted-foreground">{t("auth.language")}:</Label>
            <div className="flex rounded-lg border border-border overflow-hidden">
              {(["it", "en"] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-3 py-1.5 text-sm flex items-center gap-1.5 transition-colors ${
                    language === lang ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  }`}
                >
                  <span className="text-base leading-none">{lang === "it" ? "🇮🇹" : "🇬🇧"}</span>
                  <span className="text-xs font-medium uppercase">{lang}</span>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-1.5">
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("auth.full_name")}
                  required={!isLogin}
                  className="h-12 bg-secondary border-border/60 placeholder:text-muted-foreground/60"
                />
              </div>
            )}
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              className="h-12 bg-secondary border-border/60 placeholder:text-muted-foreground/60"
            />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              minLength={6}
              className="h-12 bg-secondary border-border/60 placeholder:text-muted-foreground/60"
            />

            {!isLogin && (
              <div className="space-y-3 pt-1">
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="accept-terms"
                    checked={acceptTerms}
                    onCheckedChange={(checked) => setAcceptTerms(checked === true)}
                    className="mt-0.5"
                  />
                  <label htmlFor="accept-terms" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    {language === "it" ? (
                      <>Accetto i <Link to="/terms" target="_blank" className="text-primary underline hover:text-primary/80">Termini e Condizioni</Link> del servizio.</>
                    ) : (
                      <>I accept the <Link to="/terms" target="_blank" className="text-primary underline hover:text-primary/80">Terms and Conditions</Link> of service.</>
                    )}
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <Checkbox
                    id="accept-privacy"
                    checked={acceptPrivacy}
                    onCheckedChange={(checked) => setAcceptPrivacy(checked === true)}
                    className="mt-0.5"
                  />
                  <label htmlFor="accept-privacy" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    {language === "it" ? (
                      <>Ho letto e accetto la <Link to="/privacy" target="_blank" className="text-primary underline hover:text-primary/80">Privacy Policy</Link> e acconsento al trattamento dei miei dati personali ai sensi del GDPR.</>
                    ) : (
                      <>I have read and accept the <Link to="/privacy" target="_blank" className="text-primary underline hover:text-primary/80">Privacy Policy</Link> and consent to the processing of my personal data under GDPR.</>
                    )}
                  </label>
                </div>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-sm font-semibold uppercase tracking-wider"
              disabled={loading || (!isLogin && (!acceptTerms || !acceptPrivacy))}
            >
              {loading ? t("loading") : isLogin ? t("auth.login") : t("auth.register")}
            </Button>
          </form>

          {/* Google */}
          <Button
            type="button"
            variant="outline"
            className="w-full h-12 gap-2 mt-5 border-border/60"
            onClick={async () => {
              const { error } = await lovable.auth.signInWithOAuth("google", {
                redirect_uri: window.location.origin,
              });
              if (error) toast.error(error.message);
            }}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
            {t("auth.continue_google")}
          </Button>

          {/* Footer */}
          <div className="mt-6 flex items-center justify-center gap-3 text-[10px] text-muted-foreground uppercase tracking-wider">
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-foreground transition-colors">Termini e Condizioni</Link>
          </div>

          <div className="mt-5 text-center">
            <button
              onClick={() => { setIsLogin(!isLogin); setAcceptTerms(false); setAcceptPrivacy(false); }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {isLogin ? t("auth.no_account") : t("auth.has_account")}
            </button>
          </div>
        </motion.div>
      </div>

      {/* Right – Decorative */}
      <div className="hidden lg:block flex-1 sticky top-0 h-screen overflow-hidden relative">
        <motion.img
          src={authDecoration}
          alt=""
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="absolute inset-0 w-full h-full object-cover"
          draggable={false}
        />
      </div>
    </div>
  );
}
