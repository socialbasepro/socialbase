import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Coins, Zap, Sparkles, PenTool, CalendarDays, Download, Settings, Loader2, ShoppingCart, Gift } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { useNavigate } from "react-router-dom";
import { CREDIT_COSTS, CREDIT_LABELS, CREDIT_PACKS } from "@/lib/creditCosts";
import type { TranslationKey } from "@/i18n/translations";

type Tx = {
  id: string;
  action: string;
  amount: number;
  created_at: string;
};

const TIERS = {
  free: {
    tier_key: null,
    label: "Free",
    price: "€0",
    credits: 100,
    featureKeys: ["tier.feat.1_brand", "tier.feat.1_social", "tier.feat.10_contents", "tier.feat.100_credits"] as TranslationKey[],
  },
  starter: {
    tier_key: "starter",
    label: "Starter",
    price: "€49/mese",
    credits: 500,
    featureKeys: ["tier.feat.3_brands", "tier.feat.2_social_brand", "tier.feat.1_collab_brand", "tier.feat.3_ped_30", "tier.feat.500_credits", "tier.feat.extra_brand_credits"] as TranslationKey[],
  },
  pro: {
    tier_key: "pro",
    label: "Pro",
    price: "€99/mese",
    credits: 2000,
    featureKeys: ["tier.feat.10_brands", "tier.feat.5_social_brand", "tier.feat.3_collab_brand", "tier.feat.10_ped_30", "tier.feat.2000_credits", "tier.feat.extra_brand_credits"] as TranslationKey[],
  },
  business: {
    tier_key: "business",
    label: "Business",
    price: "€199/mese",
    credits: 6000,
    featureKeys: ["tier.feat.15_brands", "tier.feat.10_social_brand", "tier.feat.5_collab_brand", "tier.feat.15_ped_30", "tier.feat.6000_credits", "tier.feat.extra_brand_credits"] as TranslationKey[],
  },
} as const;

type TierKey = keyof typeof TIERS;

export default function Credits() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [credits, setCredits] = useState(0);
  const [plan, setPlan] = useState<TierKey>("free");
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [subscribed, setSubscribed] = useState(false);
  const [subscriptionEnd, setSubscriptionEnd] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [creditPackLoading, setCreditPackLoading] = useState<string | null>(null);
  const pollingRef = useRef(false);

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      const [profileRes, txRes] = await Promise.all([
        supabase.from("profiles").select("credits, plan_type").eq("user_id", user.id).maybeSingle(),
        supabase.from("credit_transactions").select("id, action, amount, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
      ]);
      if (profileRes.data) {
        setCredits(profileRes.data.credits || 0);
        setPlan((profileRes.data.plan_type as TierKey) || "free");
      }
      setTransactions(txRes.data || []);
    };
    load();
  }, [user?.id]);

  /* ─── Poll checkout status after redirect ─── */
  const pollCheckoutStatus = useCallback(async (sessionId: string, attempt = 0) => {
    if (pollingRef.current || attempt >= 6) return;
    pollingRef.current = true;
    try {
      const result = await callBackendApi<{
        status: string;
        payment_status: string;
        metadata: Record<string, string>;
      }>("/api/stripe/checkout-status", { session_id: sessionId });

      if (result.payment_status === "paid") {
        const meta = result.metadata || {};
        const creditsToAdd = parseInt(meta.credits || "0", 10);
        if (creditsToAdd > 0 && user) {
          const { data: profile } = await supabase.from("profiles").select("credits").eq("user_id", user.id).single();
          if (profile) {
            await supabase.from("profiles").update({ credits: profile.credits + creditsToAdd }).eq("user_id", user.id);
            const actionLabel = meta.type === "subscription"
              ? (language === "en" ? `Subscription ${meta.tier_key}` : `Abbonamento ${meta.tier_key}`)
              : (language === "en" ? `Purchase ${creditsToAdd} credits` : `Acquisto ${creditsToAdd} crediti`);
            await supabase.from("credit_transactions").insert({
              user_id: user.id, action: actionLabel, amount: creditsToAdd,
            });
            setCredits(profile.credits + creditsToAdd);
          }
        }
        toast({ title: t("credits.subscription_activated"), description: t("credits.thanks_purchase") });
        pollingRef.current = false;
        return;
      }

      if (result.status === "expired") {
        toast({ title: "Sessione scaduta", variant: "destructive" });
        pollingRef.current = false;
        return;
      }

      // Continue polling
      pollingRef.current = false;
      setTimeout(() => pollCheckoutStatus(sessionId, attempt + 1), 2500);
    } catch {
      pollingRef.current = false;
    }
  }, [user, toast, t, language]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (params.get("success") === "true" && sessionId) {
      toast({ title: "Verifica pagamento in corso..." });
      pollCheckoutStatus(sessionId);
      window.history.replaceState({}, "", "/credits");
    } else if (params.get("canceled") === "true") {
      toast({ title: t("credits.checkout_cancelled"), variant: "destructive" });
      window.history.replaceState({}, "", "/credits");
    }
  }, []);

  const handleCheckout = async (tierKey: string) => {
    setCheckoutLoading(tierKey);
    try {
      const result = await callBackendApi<{ url: string }>("/api/stripe/create-checkout-session", {
        tier_key: tierKey,
        origin_url: window.location.origin,
      });
      if (result?.url) window.open(result.url, "_blank");
    } catch (e: any) {
      toast({ title: t("error"), description: e.message, variant: "destructive" });
    } finally {
      setCheckoutLoading(null);
    }
  };

  const handleCreditPurchase = async (packId: string) => {
    setCreditPackLoading(packId);
    try {
      const result = await callBackendApi<{ url: string }>("/api/stripe/purchase-credits", {
        pack_id: packId,
        origin_url: window.location.origin,
      });
      if (result?.url) window.open(result.url, "_blank");
    } catch (e: any) {
      toast({ title: t("error"), description: e.message, variant: "destructive" });
    } finally {
      setCreditPackLoading(null);
    }
  };

  const handlePortal = async () => {
    setPortalLoading(true);
    toast({ title: "Gestione abbonamento", description: "Funzionalit\u00e0 in arrivo." });
    setPortalLoading(false);
  };

  const creditActions = useMemo(() => {
    const map = new Map<string, { action: string; cost: number; count: number; icon: typeof Sparkles }>();
    transactions.forEach((tx) => {
      const current = map.get(tx.action);
      const icon = tx.action.toLowerCase().includes("copy") ? PenTool : tx.action.toLowerCase().includes("slot") ? CalendarDays : tx.action.toLowerCase().includes("export") ? Download : Sparkles;
      if (!current) {
        map.set(tx.action, { action: tx.action, cost: Math.abs(tx.amount), count: 1, icon });
      } else {
        current.count += 1;
      }
    });
    return Array.from(map.values()).slice(0, 6);
  }, [transactions]);

  const currentTier = TIERS[plan];
  const maxCredits = currentTier.credits;
  const usagePct = Math.max(0, Math.min(100, Math.round((credits / maxCredits) * 100)));
  const locale = language === "en" ? "en-GB" : "it-IT";

  return (
    <div className="space-y-5 sm:space-y-6" data-testid="credits-page">
      <div>
        <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("credits.title")}</h1>
        <p className="text-muted-foreground text-sm mt-2">{t("credits.subtitle")}</p>
      </div>

      {/* Credit balance card */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="p-4 sm:p-6 bg-gradient-to-br from-card to-primary/5 border-primary/20" data-testid="credit-balance-card">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3 sm:gap-3">
              <div className="w-14 h-14 sm:w-12 sm:h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Coins className="w-7 h-7 sm:w-6 sm:h-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("credits.available")}</p>
                <p className="text-4xl sm:text-3xl font-heading font-bold" data-testid="credit-amount">
                  {credits} <span className="text-sm font-normal text-muted-foreground">/ {maxCredits}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="bg-primary/10 text-primary border-0 text-sm sm:text-xs h-7 sm:h-6" data-testid="plan-badge">
                {t("credits.plan")} {currentTier.label}
              </Badge>
              {subscribed && (
                <Button variant="ghost" size="sm" onClick={handlePortal} disabled={portalLoading} data-testid="manage-portal-btn">
                  {portalLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Settings className="w-4 h-4" />}
                </Button>
              )}
            </div>
          </div>
          <div className="w-full h-2.5 sm:h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${usagePct}%` }} />
          </div>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mt-3 sm:mt-2 gap-1">
            <p className="text-sm sm:text-xs text-muted-foreground">{t("credits.current_usage")}: {usagePct}%</p>
            {subscriptionEnd && (
              <p className="text-sm sm:text-xs text-muted-foreground">
                {t("credits.renewal")}: {new Date(subscriptionEnd).toLocaleDateString(locale)}
              </p>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Credit costs table */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold text-base sm:text-sm mb-4">{t("credits.service_costs")}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
            {Object.entries(CREDIT_COSTS).map(([key, cost]) => {
              const label = CREDIT_LABELS[key as keyof typeof CREDIT_LABELS]?.[language === "en" ? "en" : "it"] || key;
              return (
                <div key={key} className="flex items-center justify-between p-3 sm:p-2.5 rounded-lg bg-muted/50">
                  <span className="text-base sm:text-sm">{label}</span>
                  <Badge variant="outline" className="text-sm sm:text-xs">{cost} {t("credits.credits_word")}</Badge>
                </div>
              );
            })}
          </div>
        </Card>
      </motion.div>

      {/* Buy credit packs */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold text-base sm:text-sm mb-4 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 sm:w-4 sm:h-4 text-primary" />
            {t("credits.buy_extra")}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {CREDIT_PACKS.map((pack) => (
              <Card key={pack.price_id} className="p-4 text-center hover:border-primary/40 transition-colors" data-testid={`credit-pack-${pack.credits}`}>
                <p className="text-3xl sm:text-2xl font-heading font-bold">{pack.credits.toLocaleString(locale)}</p>
                <p className="text-sm sm:text-xs text-muted-foreground mb-3">{t("credits.credits_word")}</p>
                <p className="font-semibold text-base sm:text-sm mb-3">{pack.price}</p>
                <Button
                  size="sm"
                  className="w-full text-sm sm:text-xs"
                  onClick={() => handleCreditPurchase(pack.price_id)}
                  disabled={!!creditPackLoading}
                  data-testid={`buy-pack-${pack.credits}`}
                >
                  {creditPackLoading === pack.price_id ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                  {t("credits.buy")}
                </Button>
              </Card>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Usage history */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold mb-4">{t("credits.usage")}</h3>
          {creditActions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("credits.no_transactions")}</p>
          ) : (
            <div className="space-y-3">
              {creditActions.map((item) => (
                <div key={item.action} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <item.icon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{item.action}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{item.count} {t("credits.uses")}</span>
                    <Badge variant="outline" className="text-xs">{item.cost} {t("credits.credits_label")}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </motion.div>

      {/* Subscription plans */}
      <div>
        <h3 className="font-heading font-semibold mb-4">{t("credits.available_plans")}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(Object.entries(TIERS) as [TierKey, typeof TIERS[TierKey]][]).map(([key, tier], i) => {
            const isCurrent = key === plan && (key === "free" || subscribed);
            const isFree = key === "free";
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.05 }}
                className="h-full"
              >
                <Card className={`p-4 sm:p-5 flex flex-col h-full ${isCurrent ? "border-primary ring-1 ring-primary/20" : ""}`} data-testid={`plan-card-${key}`}>
                  {isCurrent && (
                    <Badge className="mb-3 bg-primary text-primary-foreground text-xs">{t("credits.current_plan")}</Badge>
                  )}
                  <h4 className="font-heading font-bold text-lg">{tier.label}</h4>
                  <p className="text-2xl font-heading font-bold mt-1">{tier.price}</p>
                  <p className="text-xs text-muted-foreground mb-4">{tier.credits.toLocaleString(locale)} {t("credits.credits_month")}</p>
                  <ul className="space-y-2 mb-4 flex-1">
                    {tier.featureKeys.map((featureKey) => (
                      <li key={featureKey} className="text-xs text-muted-foreground flex items-center gap-2">
                        <Zap className="w-3 h-3 text-primary" /> {t(featureKey)}
                      </li>
                    ))}
                  </ul>
                  {isFree ? (
                    <Button variant="outline" className="w-full text-sm" disabled data-testid={`plan-btn-${key}`}>{t("credits.current_plan")}</Button>
                  ) : isCurrent ? (
                    <Button variant="outline" className="w-full text-sm" onClick={handlePortal} disabled={portalLoading} data-testid={`plan-btn-${key}`}>
                      {portalLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      {t("credits.manage_subscription")}
                    </Button>
                  ) : (
                    <Button
                      className="w-full text-sm"
                      onClick={() => tier.tier_key && handleCheckout(tier.tier_key)}
                      disabled={!!checkoutLoading || !tier.tier_key}
                      data-testid={`plan-btn-${key}`}
                    >
                      {checkoutLoading === tier.tier_key ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                      {subscribed ? t("credits.change_plan") : t("credits.subscribe")}
                    </Button>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Diventa Affiliato */}
      <Card className="p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold">Diventa affiliato</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Guadagna commissioni invitando nuovi utenti a SocialBase.</p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 rounded-xl gap-1.5" onClick={() => navigate("/affiliates")} data-testid="affiliate-link-credits">
          <Gift className="w-3.5 h-3.5" /> Scopri
        </Button>
      </Card>
    </div>
  );
}
