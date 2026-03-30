import { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Instagram, Trash2, RefreshCw, AlertCircle, CheckCircle2, Plus,
  Shield, X, UserPlus, Clock, Info,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Card } from "@/components/ui/card";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { supabase, resolveStorageUrl } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";

const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V8.75a8.18 8.18 0 004.76 1.52V6.84a4.84 4.84 0 01-1-.15z" />
  </svg>
);

type SocialAccount = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  provider: string;
  platform: string;
  token_expires_at: string | null;
  client_id: string | null;
};

export default function Accounts() {
  const { socialAccounts, connectMeta, connectTikTok, refetchAccounts, selectedClient } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const { maxAccountsPerBrand, planLabel } = usePlanLimits();
  const { t } = useLanguage();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [showAddPopup, setShowAddPopup] = useState(false);

  useEffect(() => {
    const connected = searchParams.get("connected");
    const error = searchParams.get("error");

    if (connected) {
      toast({ title: t("accounts.connected"), description: t("accounts.connected_desc", { username: connected }) });
      refetchAccounts();
      setSearchParams({});
    }

    if (error) {
      const errorMap: Record<string, string> = {
        oauth_denied: t("accounts.oauth_denied"),
        missing_config: t("accounts.missing_config"),
        no_ig_accounts: t("accounts.no_ig_accounts"),
        oauth_failed: t("accounts.oauth_failed"),
      };
      toast({ title: t("accounts.connect_error"), description: errorMap[error] || error, variant: "destructive" });
      setSearchParams({});
    }
  }, [searchParams, refetchAccounts, setSearchParams, toast, t]);

  const isTokenExpiring = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return (new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24) < 7;
  };

  const daysUntilExpiry = (expiresAt: string | null) => {
    if (!expiresAt) return null;
    const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  };

  const deleteAccount = async (id: string) => {
    const { error } = await supabase.from("social_accounts").delete().eq("id", id);
    if (error) {
      toast({ title: t("accounts.remove_error"), description: error.message, variant: "destructive" });
      return;
    }
    await refetchAccounts();
    toast({ title: t("accounts.removed") });
  };

  const refreshTokens = async () => {
    setRefreshing(true);
    const { data, error } = await invokeSupabaseFunction("refresh-social-token", {});
    if (error || data?.error) {
      toast({ title: t("accounts.refresh_failed"), description: error?.message || data?.error, variant: "destructive" });
    } else {
      await refetchAccounts();
      toast({ title: t("accounts.tokens_updated") });
    }
    setRefreshing(false);
  };

  const allAccounts = socialAccounts as SocialAccount[];
  const brandAccounts = selectedClient
    ? allAccounts.filter(a => a.client_id === selectedClient.id)
    : allAccounts;
  const hasIg = brandAccounts.some(a => a.provider === "instagram");
  const hasTt = brandAccounts.some(a => a.provider === "tiktok");
  const bothConnected = hasIg && hasTt;

  const igCount = allAccounts.filter(a => a.provider === "instagram").length;
  const ttCount = allAccounts.filter(a => a.provider === "tiktok").length;

  const handleConnect = async (platform: "instagram" | "tiktok") => {
    if (platform === "instagram" && hasIg) {
      toast({ title: t("accounts.connect_error"), description: "Instagram già collegato per questo brand.", variant: "destructive" });
      return;
    }
    if (platform === "tiktok" && hasTt) {
      toast({ title: t("accounts.connect_error"), description: "TikTok già collegato per questo brand.", variant: "destructive" });
      return;
    }
    const isOverLimit = brandAccounts.length >= maxAccountsPerBrand;
    if (isOverLimit && user) {
      const ok = await deductCredits(user.id, "extra_account");
      if (!ok) {
        toast({
          title: t("topbar.limit_reached"),
          description: t("credits.insufficient_desc"),
          variant: "destructive",
        });
        return;
      }
      toast({ title: `−${CREDIT_COSTS.extra_account} ${t("credits.credits_word")}`, description: t("credits.extra_account") });
    }
    setShowAddPopup(false);
    if (platform === "instagram") connectMeta();
    else connectTikTok();
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("accounts.title")}</h1>
          <p className="text-muted-foreground text-sm mt-2">{t("accounts.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refreshTokens} disabled={refreshing} className="gap-2 rounded-xl text-xs sm:text-sm">
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">{t("refresh")}</span>
          </Button>
          {!bothConnected && (
            <Button size="sm" onClick={() => setShowAddPopup(true)} className="gap-2 rounded-xl text-xs sm:text-sm">
              <Plus className="w-3.5 h-3.5" />
              {t("accounts.add_profile")}
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4 sm:gap-6">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-pink-500/10 flex items-center justify-center">
            <Instagram className="w-5 h-5 sm:w-4 sm:h-4 text-pink-500" />
          </div>
          <div>
            <p className="text-xl sm:text-lg font-bold">{igCount}</p>
            <p className="text-xs sm:text-[10px] text-muted-foreground leading-none">Instagram</p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-foreground/5 flex items-center justify-center">
            <TikTokIcon className="w-5 h-5 sm:w-4 sm:h-4" />
          </div>
          <div>
            <p className="text-xl sm:text-lg font-bold">{ttCount}</p>
            <p className="text-xs sm:text-[10px] text-muted-foreground leading-none">TikTok</p>
          </div>
        </div>
      </div>

      {allAccounts.length === 0 ? (
        <Card className="p-12 flex flex-col items-center text-center space-y-4 border-dashed">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <UserPlus className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-1">
            <h3 className="font-heading font-semibold">{t("accounts.no_accounts")}</h3>
            <p className="text-sm text-muted-foreground max-w-sm">{t("accounts.no_accounts_desc")}</p>
          </div>
          <Button onClick={() => setShowAddPopup(true)} className="gap-2 rounded-xl mt-2">
            <Plus className="w-4 h-4" /> {t("accounts.add_profile")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {allAccounts.map((acc, i) => {
            const expiring = isTokenExpiring(acc.token_expires_at);
            const days = daysUntilExpiry(acc.token_expires_at);
            return (
              <motion.div key={acc.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 group hover:shadow-md transition-shadow">
                   <div className="flex items-center gap-3 sm:gap-4">
                    <div className="relative shrink-0">
                      {acc.avatar_url ? (
                        <img src={resolveStorageUrl(acc.avatar_url)} className="w-14 h-14 sm:w-12 sm:h-12 rounded-full border-2 border-border object-cover" alt={acc.username} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                      ) : (
                        <div className="w-14 h-14 sm:w-12 sm:h-12 rounded-full bg-muted flex items-center justify-center border-2 border-border">
                          {acc.provider === "instagram" ? <Instagram className="w-6 h-6 sm:w-5 sm:h-5 text-muted-foreground" /> : <TikTokIcon className="w-6 h-6 sm:w-5 sm:h-5 text-muted-foreground" />}
                        </div>
                      )}
                      <div className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center border-2 border-card ${acc.provider === "instagram" ? "bg-gradient-to-br from-pink-500 to-purple-600" : "bg-foreground"}`}>
                        {acc.provider === "instagram" ? <Instagram className="w-3 h-3 text-white" /> : <TikTokIcon className="w-3 h-3 text-background" />}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-base sm:text-sm truncate">@{acc.username}</p>
                      <p className="text-[11px] text-muted-foreground">{acc.provider === "instagram" ? "Instagram" : "TikTok"}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2 ml-0 sm:ml-auto">
                    <div className="flex items-center gap-2">
                      {expiring && acc.provider !== "tiktok" ? (
                        <Badge variant="destructive" className="gap-1 text-[11px] sm:text-[10px] h-7 sm:h-6">
                          <AlertCircle className="w-3 h-3 sm:w-2.5 sm:h-2.5" /> {t("accounts.expires_in", { days: String(days) })}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1 text-[11px] sm:text-[10px] h-7 sm:h-6 bg-emerald-500/10 text-emerald-600 border-0">
                          <CheckCircle2 className="w-3 h-3 sm:w-2.5 sm:h-2.5" /> {t("accounts.active")}
                        </Badge>
                      )}
                      {acc.provider === "tiktok" && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button className="p-1 rounded-md hover:bg-muted transition-colors">
                              <Info className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-[220px] text-xs">
                            {t("accounts.tiktok_token_info")}
                          </TooltipContent>
                        </Tooltip>
                      )}
                      {days !== null && !expiring && acc.provider !== "tiktok" && (
                        <span className="text-xs sm:text-[10px] text-muted-foreground hidden sm:flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" /> {days}d
                        </span>
                      )}
                    </div>
                    <ConfirmDeleteDialog
                      onConfirm={() => deleteAccount(acc.id)}
                      trigger={
                        <Button variant="ghost" size="icon" className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity h-9 w-9 sm:h-8 sm:w-8 shrink-0">
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      }
                    />
                  </div>
                </Card>
              </motion.div>
            );
          })}

          {!bothConnected && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: allAccounts.length * 0.04 }}>
              <Card className="p-4 flex items-center gap-4 border-dashed cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => setShowAddPopup(true)}>
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center border-2 border-dashed border-primary/30">
                  <Plus className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">{t("accounts.add_another")}</p>
                  <p className="text-[11px] text-muted-foreground">{t("accounts.add_another_desc")}</p>
                </div>
              </Card>
            </motion.div>
          )}
        </div>
      )}

      <Card className="p-4 sm:p-5 bg-muted/30 border-dashed space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 sm:w-4 sm:h-4 text-primary" />
          <h3 className="font-heading font-semibold text-base sm:text-sm">{t("accounts.security_title")}</h3>
        </div>
        <ul className="text-sm sm:text-xs text-muted-foreground space-y-2 sm:space-y-1.5">
          <li>• <strong>{t("accounts.security_1")}</strong> — {t("accounts.security_1_desc")}</li>
          <li>• {t("accounts.security_2")}</li>
          <li>• {t("accounts.security_3")}</li>
          <li>• {t("accounts.security_4")}</li>
          <li>• {t("accounts.security_5")}</li>
        </ul>
      </Card>

      {ReactDOM.createPortal(
        <AnimatePresence>
          {showAddPopup && (
            <>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-background/60 backdrop-blur-sm z-[100]" onClick={() => setShowAddPopup(false)} />
              <div className="fixed inset-0 z-[101] flex items-center justify-center pointer-events-none">
                <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ type: "spring", damping: 25, stiffness: 350 }} className="w-[400px] max-w-[90vw] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden pointer-events-auto">
                <div className="flex items-center justify-between px-5 py-4 border-b border-border">
                  <div>
                    <h2 className="font-heading font-bold text-base">{t("accounts.add_profile")}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">{t("accounts.choose_platform")}</p>
                  </div>
                  <button onClick={() => setShowAddPopup(false)} className="p-1.5 rounded-xl hover:bg-muted transition-colors">
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
                <div className="p-5 space-y-3">
                  <button onClick={() => handleConnect("instagram")} disabled={hasIg} className={`w-full flex items-center gap-4 p-4 rounded-xl border border-border transition-all text-left group ${hasIg ? "opacity-40 cursor-not-allowed" : "hover:border-pink-500/40 hover:bg-pink-500/5"}`}>
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center shrink-0 shadow-lg shadow-pink-500/20">
                      <Instagram className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{hasIg ? "Instagram — già collegato" : "Instagram"}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{t("accounts.ig_connect_desc")}</p>
                    </div>
                    {hasIg && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                  </button>
                  <button onClick={() => handleConnect("tiktok")} disabled={hasTt} className={`w-full flex items-center gap-4 p-4 rounded-xl border border-border transition-all text-left group ${hasTt ? "opacity-40 cursor-not-allowed" : "hover:border-foreground/20 hover:bg-foreground/5"}`}>
                    <div className="w-12 h-12 rounded-xl bg-foreground flex items-center justify-center shrink-0 shadow-lg">
                      <TikTokIcon className="w-6 h-6 text-background" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{hasTt ? "TikTok — già collegato" : "TikTok"}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{t("accounts.tt_connect_desc")}</p>
                    </div>
                    {hasTt && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                  </button>
                  <div className="flex items-start gap-2 px-3 py-2.5 bg-muted/50 rounded-xl mt-2">
                    <Shield className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      <strong>{t("accounts.security_popup")}</strong> {t("accounts.security_popup_desc")}
                    </p>
                  </div>
                </div>
              </motion.div>
              </div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
