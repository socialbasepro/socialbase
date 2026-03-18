import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sparkles, ArrowRight, ArrowLeft, Loader2, Target, MessageSquare, Users, Gem, Layers } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { generateBrandMockups } from "@/lib/generateMockups";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { BrandIdResults } from "@/components/brand-id/BrandIdResults";
import { LogoUploadStep } from "@/components/brand-id/LogoUploadStep";
import type { BrandData } from "@/components/brand-id/types";
import { useLanguage } from "@/i18n/LanguageContext";
import type { TranslationKey } from "@/i18n/translations";
import { deductCredits } from "@/lib/deductCredits";

const iconMap = { Target, Layers, Gem, Users, Sparkles, MessageSquare };

const questionKeys: { key: string; labelKey: TranslationKey; placeholderKey: TranslationKey; icon: string }[] = [
  { key: "brandName", labelKey: "brandid.q_brand_name", placeholderKey: "brandid.q_brand_name_ph", icon: "Target" },
  { key: "industry", labelKey: "brandid.q_industry", placeholderKey: "brandid.q_industry_ph", icon: "Layers" },
  { key: "offering", labelKey: "brandid.q_offering", placeholderKey: "brandid.q_offering_ph", icon: "Gem" },
  { key: "idealClient", labelKey: "brandid.q_ideal_client", placeholderKey: "brandid.q_ideal_client_ph", icon: "Users" },
  { key: "differentiator", labelKey: "brandid.q_differentiator", placeholderKey: "brandid.q_differentiator_ph", icon: "Sparkles" },
  { key: "values", labelKey: "brandid.q_values", placeholderKey: "brandid.q_values_ph", icon: "MessageSquare" },
  { key: "feeling", labelKey: "brandid.q_feeling", placeholderKey: "brandid.q_feeling_ph", icon: "Target" },
  { key: "socialGoal", labelKey: "brandid.q_social_goal", placeholderKey: "brandid.q_social_goal_ph", icon: "Layers" },
];

export default function BrandID() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();

  // Restore state from localStorage on mount
  const storageKey = `brandid-draft-${user?.id || "anon"}`;
  const saved = typeof window !== "undefined" ? JSON.parse(localStorage.getItem(storageKey) || "null") : null;

  const [step, setStep] = useState(saved?.step || 0);
  const [answers, setAnswers] = useState<Record<string, string>>(saved?.answers || {});
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [brandData, setBrandData] = useState<BrandData | null>(saved?.brandData || null);
  const [mockups, setMockups] = useState<string[]>(saved?.mockups || []);
  const [logoUrl, setLogoUrl] = useState<string | null>(saved?.logoUrl || null);
  const [extractedColors, setExtractedColors] = useState<any>(saved?.extractedColors || null);

  // Persist draft to localStorage on changes
  const saveDraft = useCallback(() => {
    const draft = { step, answers, brandData, mockups, logoUrl, extractedColors };
    localStorage.setItem(storageKey, JSON.stringify(draft));
  }, [step, answers, brandData, mockups, logoUrl, extractedColors, storageKey]);

  useEffect(() => { saveDraft(); }, [saveDraft]);

  const totalSteps = questionKeys.length + 1;
  const isLogoStep = step === questionKeys.length;
  const currentQ = !isLogoStep ? questionKeys[step] : null;
  const allAnswered = questionKeys.every(q => answers[q.key]?.trim());
  const isLastStep = step === totalSteps - 1;

  const handleGenerate = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Deduct credits for brand identity
      const ok = await deductCredits(user.id, "brand_identity");
      if (!ok) {
        toast({ title: t("credits.insufficient"), description: t("credits.insufficient_desc"), variant: "destructive" });
        setLoading(false);
        return;
      }
      setLoadingMessage(t("brandid.generating"));
      const body: any = { answers };
      if (extractedColors) body.extractedColors = extractedColors;

      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";
      const resp = await fetch(`${BACKEND_URL}/api/ai/brand-id`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!resp.ok) throw new Error("Errore nella generazione");
      const data = await resp.json();
      if (!data?.brandData) throw new Error("Dati Brand ID non validi");

      setBrandData(data.brandData);

      // Generate business card mockups client-side with Canvas API
      if (logoUrl) {
        setLoadingMessage(t("brandid.generating_mockups"));
        try {
          const fontFamily = data.brandData.typography?.font_family || "Manrope";
          // Preload the font before generating mockups
          if (data.brandData.typography?.font_url) {
            const link = document.createElement("link");
            link.href = data.brandData.typography.font_url;
            link.rel = "stylesheet";
            document.head.appendChild(link);
            await new Promise(r => setTimeout(r, 1000)); // Wait for font to load
          }
          const mockupDataUrls = await generateBrandMockups(logoUrl, answers.brandName, data.brandData.brand_colors, fontFamily);
          if (mockupDataUrls.length) setMockups(mockupDataUrls);
        } catch (mockupErr) {
          console.error("Mockup generation error:", mockupErr);
        }
      }

      toast({ title: t("brandid.generated") });
    } catch (e: any) {
      toast({ title: t("error"), description: e.message || t("error"), variant: "destructive" });
    } finally {
      setLoading(false);
      setLoadingMessage("");
    }
  };

  if (brandData) {
    return (
      <BrandIdResults
        brandData={brandData}
        logoUrl={logoUrl}
        mockups={mockups}
        onReset={() => { setBrandData(null); setStep(0); setLogoUrl(null); setExtractedColors(null); setMockups([]); }}
      />
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6 max-w-2xl mx-auto">
      <div className="text-center">
        <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("brandid.title")}</h1>
        <p className="text-muted-foreground text-sm mt-2">{t("brandid.subtitle", { count: String(questionKeys.length) })}</p>
      </div>

      <div className="flex gap-1.5 sm:gap-1">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div key={i} className={`h-2 sm:h-1.5 flex-1 rounded-full transition-colors ${
            i <= step ? "bg-primary" : i < questionKeys.length && answers[questionKeys[i]?.key]?.trim() ? "bg-primary/30" : "bg-muted"
          }`} />
        ))}
      </div>

      {loading ? (
        <Card className="p-8 sm:p-12 text-center">
          <Loader2 className="w-10 h-10 sm:w-8 sm:h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="font-heading font-semibold text-lg sm:text-base">{loadingMessage}</p>
          <p className="text-base sm:text-sm text-muted-foreground mt-2 sm:mt-1">{t("brandid.may_take")}</p>
        </Card>
      ) : (
        <>
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
              {isLogoStep ? (
                <LogoUploadStep logoUrl={logoUrl} onLogoChange={setLogoUrl} brandName={answers.brandName || ""} industry={answers.industry || ""} onExtractedColors={setExtractedColors} />
              ) : currentQ ? (
                <Card className="p-5 sm:p-6">
                  <div className="flex items-center gap-2 mb-2 sm:mb-1">
                    {(() => {
                      const Icon = iconMap[currentQ.icon as keyof typeof iconMap];
                      return Icon ? <Icon className="w-5 h-5 sm:w-4 sm:h-4 text-primary" /> : null;
                    })()}
                    <span className="text-sm sm:text-xs text-muted-foreground font-medium">{step + 1} / {totalSteps}</span>
                  </div>
                  <Label className="font-heading font-semibold text-xl sm:text-lg">{t(currentQ.labelKey)}</Label>
                  <Textarea
                    className="mt-4 resize-none text-base sm:text-sm"
                    rows={4}
                    placeholder={t(currentQ.placeholderKey)}
                    value={answers[currentQ.key] || ""}
                    onChange={(e) => setAnswers({ ...answers, [currentQ.key]: e.target.value })}
                  />
                </Card>
              ) : null}
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} className="text-sm sm:text-xs">
              <ArrowLeft className="w-4 h-4 mr-1" /> {t("back")}
            </Button>

            {isLastStep ? (
              <Button onClick={handleGenerate} disabled={!allAnswered || loading} className="text-sm sm:text-xs">
                <Sparkles className="w-4 h-4 mr-2" />
                {t("brandid.generate")}
              </Button>
            ) : (
              <Button onClick={() => setStep(step + 1)} disabled={!isLogoStep && !answers[currentQ?.key || ""]?.trim()} className="text-sm sm:text-xs">
                {t("next")} <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>

          <div className="flex justify-center gap-2.5 sm:gap-2">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <button key={i} onClick={() => setStep(i)} className={`w-2 h-2 rounded-full transition-colors ${
                i === step ? "bg-primary" : i < questionKeys.length && answers[questionKeys[i]?.key]?.trim() ? "bg-primary/40" : i === questionKeys.length && logoUrl ? "bg-primary/40" : "bg-muted"
              }`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
