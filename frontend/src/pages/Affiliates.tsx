import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Users, Link2, Copy, Check, DollarSign, TrendingUp,
  Clock, CheckCircle, Loader2, Gift, ArrowRight, Pencil,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";

const FIRST_COMMISSION_RATE = 0.30; // 30% first month
const RECURRING_COMMISSION_RATE = 0.20; // 20% from second month onwards
const PAYOUT_THRESHOLD = 100; // €100 minimum payout

type Referral = {
  id: string;
  referred_email: string | null;
  status: string;
  commission_earned: number;
  created_at: string;
  converted_at: string | null;
};

type Payout = {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  paid_at: string | null;
};

export default function Affiliates() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { language } = useLanguage();
  const [affiliateCode, setAffiliateCode] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [paypalEmail, setPaypalEmail] = useState("");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [requestingPayout, setRequestingPayout] = useState(false);
  const [editingCode, setEditingCode] = useState(false);
  const [customCode, setCustomCode] = useState("");
  const [savingCode, setSavingCode] = useState(false);

  const t = useCallback(
    (it: string, en: string) => (language === "en" ? en : it),
    [language]
  );

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      // Get or create affiliate code
      const { data: codeData } = await supabase
        .from("affiliate_codes")
        .select("code")
        .eq("user_id", user.id)
        .maybeSingle();

      if (codeData?.code) {
        setAffiliateCode(codeData.code);
      } else {
        const code = user.email
          ? user.email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "").toLowerCase().slice(0, 10) +
            Math.random().toString(36).slice(2, 6)
          : "ref" + Math.random().toString(36).slice(2, 10);

        const { data: newCode } = await supabase
          .from("affiliate_codes")
          .insert({ user_id: user.id, code })
          .select("code")
          .single();

        if (newCode) setAffiliateCode(newCode.code);
      }

      // Get referrals & payouts
      const [refsRes, paysRes] = await Promise.all([
        supabase
          .from("affiliate_referrals")
          .select("id, referred_email, status, commission_earned, created_at, converted_at")
          .eq("affiliate_user_id", user.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("affiliate_payouts")
          .select("id, amount, status, created_at, paid_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      setReferrals((refsRes.data as Referral[]) || []);
      setPayouts((paysRes.data as Payout[]) || []);
      setLoading(false);
    };
    load();
  }, [user]);

  const affiliateLink = affiliateCode
    ? `${window.location.origin}/auth?ref=${affiliateCode}`
    : "";

  const handleCopy = () => {
    navigator.clipboard.writeText(affiliateLink);
    setCopied(true);
    toast({ title: t("Link copiato!", "Link copied!") });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveCustomCode = async () => {
    if (!user || !customCode.trim()) return;
    const sanitized = customCode.trim().replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
    if (sanitized.length < 3) {
      toast({ title: t("Il codice deve avere almeno 3 caratteri", "Code must be at least 3 characters"), variant: "destructive" });
      return;
    }
    setSavingCode(true);
    const { error } = await supabase
      .from("affiliate_codes")
      .update({ code: sanitized })
      .eq("user_id", user.id);
    if (error) {
      const msg = error.message.includes("duplicate")
        ? t("Questo codice è già in uso", "This code is already taken")
        : error.message;
      toast({ title: t("Errore", "Error"), description: msg, variant: "destructive" });
    } else {
      setAffiliateCode(sanitized);
      setEditingCode(false);
      toast({ title: t("Codice aggiornato!", "Code updated!") });
    }
    setSavingCode(false);
  };

  const totalEarned = referrals.reduce((sum, r) => sum + Number(r.commission_earned), 0);
  const totalPaid = payouts.filter((p) => p.status === "paid").reduce((sum, p) => sum + Number(p.amount), 0);
  const availableBalance = totalEarned - totalPaid;
  const totalReferrals = referrals.length;
  const convertedReferrals = referrals.filter((r) => r.status === "converted").length;

  const handleRequestPayout = async () => {
    if (!user || availableBalance < PAYOUT_THRESHOLD) {
      toast({
        title: t("Saldo insufficiente", "Insufficient balance"),
        description: t(
          `Servono almeno €${PAYOUT_THRESHOLD} per richiedere un pagamento.`,
          `You need at least €${PAYOUT_THRESHOLD} to request a payout.`
        ),
        variant: "destructive",
      });
      return;
    }
    if (!paypalEmail) {
      toast({ title: t("Email PayPal richiesta", "PayPal email required"), variant: "destructive" });
      return;
    }
    setRequestingPayout(true);
    const { error } = await supabase.from("affiliate_payouts").insert({
      user_id: user.id,
      amount: availableBalance,
      paypal_email: paypalEmail,
    });
    if (error) {
      toast({ title: t("Errore", "Error"), description: error.message, variant: "destructive" });
    } else {
      // Send payout request confirmation email
      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
        await fetch(`${backendUrl}/api/email/affiliate-payout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient_email: user.email,
            amount: availableBalance,
            status: "requested",
            paypal_email: paypalEmail
          })
        });
      } catch (e) { console.log('Payout email failed', e); }
      
      toast({ title: t("Richiesta inviata!", "Payout requested!") });
      const { data: pays } = await supabase
        .from("affiliate_payouts")
        .select("id, amount, status, created_at, paid_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setPayouts((pays as Payout[]) || []);
    }
    setRequestingPayout(false);
  };

  const locale = language === "en" ? "en-GB" : "it-IT";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-heading font-bold flex items-center gap-2">
          <Gift className="w-6 h-6 text-primary" />
          {t("Programma Affiliazione", "Affiliate Program")}
        </h1>
        <p className="text-muted-foreground text-sm mt-2">
          {t(
            "Invita nuovi utenti e guadagna commissioni ricorrenti su ogni abbonamento mensile.",
            "Invite new users and earn recurring commissions on every monthly subscription."
          )}
        </p>
      </div>

      {/* How it works */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="p-4 sm:p-6 bg-gradient-to-br from-card to-primary/5 border-primary/20">
          <h3 className="font-heading font-semibold text-base mb-4">
            {t("Come funziona", "How it works")}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                icon: Link2,
                title: t("1. Condividi il link", "1. Share your link"),
                desc: t("Copia il tuo link affiliato personalizzato e condividilo", "Copy your custom affiliate link and share it"),
              },
              {
                icon: Users,
                title: t("2. Utenti si iscrivono", "2. Users sign up"),
                desc: t("Quando qualcuno si registra tramite il tuo link", "When someone registers via your link"),
              },
              {
                icon: DollarSign,
                title: t("3. Guadagni ricorrenti", "3. Recurring earnings"),
                desc: t("30% sul primo mese, poi 20% su ogni rinnovo", "30% on first month, then 20% on every renewal"),
              },
            ].map((step) => (
              <div key={step.title} className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <step.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{step.title}</p>
                  <p className="text-xs text-muted-foreground">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Affiliate link + custom code */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold text-base mb-3">
            {t("Il tuo link affiliato", "Your affiliate link")}
          </h3>
          <div className="flex gap-2">
            <Input value={affiliateLink} readOnly className="text-sm font-mono" />
            <Button onClick={handleCopy} variant="outline" size="icon" className="shrink-0">
              {copied ? <Check className="w-4 h-4 text-primary" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>

          {/* Custom code editing */}
          <div className="mt-3">
            {editingCode ? (
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs">{t("Personalizza il tuo codice", "Customize your code")}</Label>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{window.location.origin}/auth?ref=</span>
                    <Input
                      value={customCode}
                      onChange={(e) => setCustomCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                      placeholder={affiliateCode || "mycode"}
                      className="text-sm font-mono h-8"
                      autoFocus
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {t("Solo lettere, numeri, trattini e underscore. Min 3 caratteri.", "Only letters, numbers, dashes and underscores. Min 3 chars.")}
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => setEditingCode(false)} className="h-8 text-xs">
                    {t("Annulla", "Cancel")}
                  </Button>
                  <Button size="sm" onClick={handleSaveCustomCode} disabled={savingCode || customCode.trim().length < 3} className="h-8 text-xs">
                    {savingCode ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                    {t("Salva", "Save")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground">
                  {t("Codice:", "Code:")} <span className="font-mono font-semibold text-foreground">{affiliateCode}</span>
                </p>
                <button
                  onClick={() => { setEditingCode(true); setCustomCode(affiliateCode || ""); }}
                  className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  {t("Personalizza", "Customize")}
                </button>
              </div>
            )}
          </div>
        </Card>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t("Referral totali", "Total referrals"), value: totalReferrals, icon: Users },
          { label: t("Convertiti", "Converted"), value: convertedReferrals, icon: CheckCircle },
          { label: t("Guadagno totale", "Total earned"), value: `€${totalEarned.toFixed(2)}`, icon: TrendingUp },
          { label: t("Saldo disponibile", "Available balance"), value: `€${availableBalance.toFixed(2)}`, icon: DollarSign },
        ].map((stat, i) => (
          <motion.div key={stat.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.03 }}>
            <Card className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon className="w-4 h-4 text-primary" />
                <span className="text-xs text-muted-foreground">{stat.label}</span>
              </div>
              <p className="text-2xl font-heading font-bold">{stat.value}</p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Payout request */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold text-base mb-3 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-primary" />
            {t("Richiedi pagamento", "Request payout")}
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            {t(
              `Le commissioni sono cumulabili. Puoi richiedere il pagamento ogni €${PAYOUT_THRESHOLD} accumulati.`,
              `Commissions accumulate. You can request a payout every €${PAYOUT_THRESHOLD} earned.`
            )}
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 space-y-1.5">
              <Label className="text-xs">{t("Email PayPal", "PayPal email")}</Label>
              <Input
                type="email"
                placeholder="email@paypal.com"
                value={paypalEmail}
                onChange={(e) => setPaypalEmail(e.target.value)}
                className="text-sm"
              />
            </div>
            <Button
              onClick={handleRequestPayout}
              disabled={availableBalance < PAYOUT_THRESHOLD || !paypalEmail || requestingPayout}
              className="self-end"
            >
              {requestingPayout ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ArrowRight className="w-4 h-4 mr-2" />}
              {t("Richiedi", "Request")} €{availableBalance.toFixed(2)}
            </Button>
          </div>
          {availableBalance < PAYOUT_THRESHOLD && (
            <p className="text-xs text-destructive/80 mt-2">
              {t(
                `Mancano €${(PAYOUT_THRESHOLD - availableBalance).toFixed(2)} alla soglia minima.`,
                `€${(PAYOUT_THRESHOLD - availableBalance).toFixed(2)} remaining to reach the minimum threshold.`
              )}
            </p>
          )}
        </Card>
      </motion.div>

      {/* Referral list */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
        <Card className="p-4 sm:p-6">
          <h3 className="font-heading font-semibold text-base mb-4">
            {t("I tuoi referral", "Your referrals")}
          </h3>
          {referrals.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("Nessun referral ancora. Condividi il tuo link!", "No referrals yet. Share your link!")}
            </p>
          ) : (
            <div className="space-y-2">
              {referrals.map((ref) => (
                <div key={ref.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{ref.referred_email || t("Utente", "User")}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(ref.created_at).toLocaleDateString(locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant={ref.status === "converted" ? "default" : "secondary"} className="text-xs">
                      {ref.status === "converted" ? t("Convertito", "Converted") : t("Registrato", "Registered")}
                    </Badge>
                    {Number(ref.commission_earned) > 0 && (
                      <span className="text-sm font-semibold text-primary">
                        +€{Number(ref.commission_earned).toFixed(2)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </motion.div>

      {/* Payout history */}
      {payouts.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="p-4 sm:p-6">
            <h3 className="font-heading font-semibold text-base mb-4">
              {t("Storico pagamenti", "Payout history")}
            </h3>
            <div className="space-y-2">
              {payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-muted-foreground" />
                    <p className="text-sm">{new Date(p.created_at).toLocaleDateString(locale)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold">€{Number(p.amount).toFixed(2)}</span>
                    <Badge variant={p.status === "paid" ? "default" : "secondary"} className="text-xs">
                      {p.status === "paid" ? t("Pagato", "Paid") : t("In attesa", "Pending")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      )}

      {/* Terms */}
      <Card className="p-4 sm:p-6 bg-muted/30">
        <h3 className="font-heading font-semibold text-sm mb-2">
          {t("Termini del programma", "Program terms")}
        </h3>
        <ul className="space-y-1 text-xs text-muted-foreground list-disc list-inside">
          <li>{t("30% di commissione sul primo abbonamento mensile", "30% commission on the first monthly subscription")}</li>
          <li>{t("20% di commissione su ogni rinnovo mensile successivo", "20% commission on every subsequent monthly renewal")}</li>
          <li>{t("Commissioni illimitate e ricorrenti per ogni utente referral", "Unlimited recurring commissions for every referred user")}</li>
          <li>{t("Le commissioni sono cumulabili", "Commissions are cumulative")}</li>
          <li>{t(`Pagamento diretto su PayPal ogni €${PAYOUT_THRESHOLD} accumulati`, `Direct PayPal payout every €${PAYOUT_THRESHOLD} accumulated`)}</li>
          <li>{t("Puoi personalizzare il tuo link affiliato", "You can customize your affiliate link")}</li>
          <li>{t("Non è consentito l'auto-referral", "Self-referral is not allowed")}</li>
        </ul>
      </Card>
    </div>
  );
}
