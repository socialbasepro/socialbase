import { Plus, ChevronDown, Check, Menu, Gift, Pencil, Trash2, MoreHorizontal, X, User } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/useWorkspace";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { cn } from "@/lib/utils";

export function TopBar({ onMenuToggle }: { onMenuToggle?: () => void }) {
  const { clients, selectedClient, setSelectedClient, currentWorkspace, refetchClients } = useWorkspace();
  const { maxBrands, planLabel } = usePlanLimits();
  const { user } = useAuth();
  const { toast } = useToast();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newNiche, setNewNiche] = useState("");
  const [newCountry, setNewCountry] = useState("");
  const [creating, setCreating] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Rename state
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Load user avatar from profile
  useEffect(() => {
    if (!user?.id) return;
    supabase.from("profiles").select("avatar_url").eq("user_id", user.id).single()
      .then(({ data }) => setAvatarUrl(data?.avatar_url || null));
  }, [user?.id]);

  const handleCreate = async () => {
    if (!newName.trim()) {
      toast({ title: language === "it" ? "Inserisci il nome del brand" : "Enter brand name", variant: "destructive" });
      return;
    }
    if (!user) {
      toast({ title: language === "it" ? "Devi essere autenticato" : "Must be authenticated", variant: "destructive" });
      return;
    }
    if (!currentWorkspace) {
      toast({ title: language === "it" ? "Workspace non caricato, riprova" : "Workspace not loaded, retry", variant: "destructive" });
      return;
    }
    const isOverLimit = clients.length >= maxBrands;
    if (isOverLimit) {
      const ok = await deductCredits(user.id, "extra_brand");
      if (!ok) {
        toast({
          title: t("topbar.limit_reached"),
          description: t("credits.insufficient_desc"),
          variant: "destructive",
        });
        return;
      }
    }
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from("clients")
        .insert({
          name: newName.trim(),
          workspace_id: currentWorkspace.id,
          niche: newNiche.trim() || null,
          country: newCountry.trim() || null,
        })
        .select("*")
        .single();
      if (error) {
        toast({ title: t("error"), description: error.message, variant: "destructive" });
      } else if (data) {
        toast({ title: t("topbar.brand_created"), description: isOverLimit ? `−${CREDIT_COSTS.extra_brand} crediti` : undefined });
        setSelectedClient(data);
        setNewName("");
        setNewNiche("");
        setNewCountry("");
        setShowNew(false);
        setOpen(false);
        refetchClients();
      } else {
        toast({ title: language === "it" ? "Errore nella creazione" : "Creation error", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: t("error"), description: err.message, variant: "destructive" });
    }
    setCreating(false);
  };

  const handleRename = async (clientId: string) => {
    if (!renameValue.trim()) return;
    const { error } = await supabase
      .from("clients")
      .update({ name: renameValue.trim() })
      .eq("id", clientId);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: language === "it" ? "Brand rinominato" : "Brand renamed" });
      refetchClients();
    }
    setRenamingId(null);
    setRenameValue("");
  };

  const handleDelete = async (clientId: string) => {
    const { error } = await supabase
      .from("clients")
      .delete()
      .eq("id", clientId);
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: language === "it" ? "Brand eliminato" : "Brand deleted" });
      if (selectedClient?.id === clientId) {
        setSelectedClient(null);
      }
      refetchClients();
    }
  };

  return (
    <div className="flex items-center justify-between gap-2 px-4 lg:px-8 py-3 bg-background/60 backdrop-blur-xl sticky top-0 z-20" style={{boxShadow:"0 1px 0 rgba(255,255,255,0.03)"}}>
      {/* Left: hamburger + affiliate */}
      <div className="flex items-center gap-2">
        {onMenuToggle && (
          <Button variant="ghost" size="icon" className="lg:hidden h-9 w-9" onClick={onMenuToggle}>
            <Menu className="w-5 h-5" />
          </Button>
        )}
        <NavLink
          to="/affiliates"
          className={({ isActive }) =>
            cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
              isActive
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )
          }
        >
          <Gift className="w-4 h-4" />
          <span className="hidden sm:inline">{t("nav.affiliates" as any) || "Affiliazione"}</span>
        </NavLink>
      </div>

      {/* Right: language toggle + brand selector */}
      <div className="flex items-center gap-1.5">
        {/* Language flag toggle */}
        <button
          onClick={() => setLanguage(language === "it" ? "en" : "it")}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm hover:bg-muted transition-colors"
          title={language === "it" ? "Switch to English" : "Passa a Italiano"}
        >
          <span className="text-base leading-none">{language === "it" ? "🇮🇹" : "🇬🇧"}</span>
          <span className="text-xs font-medium text-muted-foreground uppercase hidden sm:inline">{language}</span>
        </button>

        {/* User avatar (linked to profile) */}
        <button
          onClick={() => navigate("/profile")}
          className="w-9 h-9 rounded-xl overflow-hidden border border-border/50 hover:border-primary/50 transition-colors shrink-0"
          title={user?.user_metadata?.full_name || user?.email || "Profilo"}
          data-testid="topbar-avatar"
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-muted flex items-center justify-center">
              <User className="w-4 h-4 text-muted-foreground" />
            </div>
          )}
        </button>

        {/* Brand selector */}
        <Popover open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setShowNew(false); setRenamingId(null); } }}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="gap-2 rounded-xl h-9 px-3 sm:px-4 min-w-0 sm:min-w-[160px] justify-between">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-md bg-primary/15 flex items-center justify-center shrink-0">
                  <span className="text-[9px] font-bold text-primary">
                    {selectedClient?.name?.[0]?.toUpperCase() || "?"}
                  </span>
                </div>
                <span className="text-sm font-medium truncate max-w-[80px] sm:max-w-[120px]">
                  {selectedClient?.name || t("topbar.select_brand")}
                </span>
              </div>
              <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform", open && "rotate-180")} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[280px] p-0">
            <div className="px-3 py-2" style={{boxShadow:"0 1px 0 rgba(255,255,255,0.03)"}}>
              <p className="text-xs font-medium text-muted-foreground">
                Brand ({clients.length}/{maxBrands})
              </p>
            </div>
            <div className="max-h-48 overflow-y-auto py-1">
              {clients.map((client) => {
                const isRenaming = renamingId === client.id;
                return (
                  <div
                    key={client.id}
                    className={cn(
                      "group flex items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-muted",
                      selectedClient?.id === client.id && "bg-primary/5 text-primary"
                    )}
                  >
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRename(client.id);
                            if (e.key === "Escape") { setRenamingId(null); setRenameValue(""); }
                          }}
                          className="flex-1 px-2 py-1 rounded-md text-sm bg-muted border-0 outline-none"
                          autoFocus
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          onClick={() => handleRename(client.id)}
                        >
                          <Check className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0"
                          onClick={() => { setRenamingId(null); setRenameValue(""); }}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => { setSelectedClient(client); setOpen(false); }}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        >
                          <div className="w-5 h-5 rounded bg-primary/15 flex items-center justify-center shrink-0">
                            <span className="text-[9px] font-bold text-primary">{client.name[0]?.toUpperCase()}</span>
                          </div>
                          <span className="flex-1 truncate text-sm">{client.name}</span>
                          {selectedClient?.id === client.id && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                        </button>
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setRenamingId(client.id);
                              setRenameValue(client.name);
                            }}
                            className="p-1 rounded-md hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                            title={language === "it" ? "Rinomina" : "Rename"}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <ConfirmDeleteDialog
                            onConfirm={() => handleDelete(client.id)}
                            trigger={
                              <button
                                onClick={(e) => e.stopPropagation()}
                                className="p-1 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                                title={language === "it" ? "Elimina" : "Delete"}
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            }
                          />
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="p-2" style={{boxShadow:"0 -1px 0 rgba(255,255,255,0.03)"}}>
              {showNew ? (
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t("topbar.brand_name_placeholder")}
                    className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-muted border-0 outline-none placeholder:text-muted-foreground"
                    autoFocus
                  />
                  <input
                    type="text"
                    value={newNiche}
                    onChange={(e) => setNewNiche(e.target.value)}
                    placeholder={t("topbar.niche_placeholder") || "Nicchia (es. medicina estetica)"}
                    className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-muted border-0 outline-none placeholder:text-muted-foreground"
                  />
                  <input
                    type="text"
                    value={newCountry}
                    onChange={(e) => setNewCountry(e.target.value)}
                    placeholder={t("topbar.country_placeholder") || "Paese (es. Italia)"}
                    className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-muted border-0 outline-none placeholder:text-muted-foreground"
                  />
                  <Button size="sm" onClick={handleCreate} disabled={creating || !newName.trim()} className="rounded-lg h-8 text-xs w-full">
                    {t("create")}
                  </Button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setShowNew(true);
                  }}
                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("topbar.new_brand")}
                </button>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
