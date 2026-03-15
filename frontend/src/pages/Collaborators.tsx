import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UserPlus, Trash2, Mail, Eye, Pencil, Clock, CheckCircle2, X, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";
import { useLanguage } from "@/i18n/LanguageContext";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";

type Collaborator = {
  id: string;
  client_id: string;
  email: string;
  role: string;
  status: string;
  created_at: string;
  visible_pages: string[];
  visible_brands: string[];
};

const PAGE_OPTIONS = [
  { value: "dashboard", label: "Dashboard" },
  { value: "brand-id", label: "Brand ID" },
  { value: "builder", label: "Builder" },
  { value: "ped", label: "PED" },
  { value: "brand-project", label: "Projects" },
];

export default function Collaborators() {
  const { selectedClient, clients } = useWorkspace();
  const { user } = useAuth();
  const { toast } = useToast();
  const { maxCollaboratorsPerBrand, planLabel } = usePlanLimits();
  const { t, language } = useLanguage();
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [loading, setLoading] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("viewer");
  const [invitePages, setInvitePages] = useState<string[]>(["ped"]);
  const [inviteBrands, setInviteBrands] = useState<string[]>([]);
  const [inviting, setInviting] = useState(false);

  const locale = language === "en" ? "en-GB" : "it-IT";

  // Pre-select current brand when opening invite form
  useEffect(() => {
    if (showInvite && selectedClient) {
      setInviteBrands(prev => prev.length === 0 ? [selectedClient.id] : prev);
    }
  }, [showInvite, selectedClient]);

  const fetchCollaborators = useCallback(async () => {
    if (!selectedClient) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("client_collaborators")
      .select("*")
      .eq("client_id", selectedClient.id)
      .order("created_at", { ascending: false });
    if (!error) setCollaborators((data as any[])?.map(d => ({
      ...d,
      visible_pages: d.visible_pages || [],
      visible_brands: d.visible_brands || [],
    })) || []);
    setLoading(false);
  }, [selectedClient]);

  useEffect(() => { fetchCollaborators(); }, [fetchCollaborators]);

  const toggleInvitePage = (page: string) => {
    setInvitePages(prev => prev.includes(page) ? prev.filter(p => p !== page) : [...prev, page]);
  };

  const toggleInviteBrand = (brandId: string) => {
    setInviteBrands(prev => prev.includes(brandId) ? prev.filter(b => b !== brandId) : [...prev, brandId]);
  };

  const handleInvite = async () => {
    if (!selectedClient || !user || !inviteEmail.trim()) return;
    const isOverLimit = collaborators.length >= maxCollaboratorsPerBrand;
    if (isOverLimit) {
      const ok = await deductCredits(user.id, "extra_collaborator");
      if (!ok) {
        toast({ title: t("topbar.limit_reached"), description: t("credits.insufficient_desc"), variant: "destructive" });
        return;
      }
    }
    if (inviteEmail.trim() === user.email) {
      toast({ title: t("collab.cannot_invite_self"), variant: "destructive" });
      return;
    }
    setInviting(true);
    const { error } = await supabase.from("client_collaborators").insert({
      client_id: selectedClient.id,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      invited_by: user.id,
      visible_pages: invitePages,
      visible_brands: inviteBrands,
    } as any);
    if (error) {
      if (error.message.includes("duplicate")) {
        toast({ title: t("collab.already_invited"), variant: "destructive" });
      } else {
        toast({ title: t("collab.invite_error"), description: error.message, variant: "destructive" });
      }
    } else {
      // Send invitation email via our backend
      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
        await fetch(`${backendUrl}/api/email/collaborator-invite`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient_email: inviteEmail.trim().toLowerCase(),
            brand_name: selectedClient.name,
            role: inviteRole,
            inviter_name: user.user_metadata?.full_name || user.email,
            app_url: window.location.origin
          })
        });
      } catch (emailErr) { console.error("Email send failed:", emailErr); }
      toast({ title: t("collab.invited"), description: t("collab.invite_sent", { email: inviteEmail }) });
      setInviteEmail(""); setShowInvite(false); setInvitePages(["ped"]); setInviteBrands([]); fetchCollaborators();
    }
    setInviting(false);
  };

  const removeCollaborator = async (id: string) => {
    const { error } = await supabase.from("client_collaborators").delete().eq("id", id);
    if (error) { toast({ title: t("accounts.remove_error"), description: error.message, variant: "destructive" }); }
    else { toast({ title: t("collab.removed") }); fetchCollaborators(); }
  };

  const updateRole = async (id: string, newRole: string) => {
    const { error } = await supabase.from("client_collaborators").update({ role: newRole }).eq("id", id);
    if (error) { toast({ title: t("error"), description: error.message, variant: "destructive" }); }
    else { fetchCollaborators(); }
  };

  const updateVisiblePages = async (id: string, pages: string[]) => {
    const { error } = await supabase.from("client_collaborators").update({ visible_pages: pages } as any).eq("id", id);
    if (error) { toast({ title: t("error"), description: error.message, variant: "destructive" }); }
    else { fetchCollaborators(); }
  };

  const updateVisibleBrands = async (id: string, brands: string[]) => {
    const { error } = await supabase.from("client_collaborators").update({ visible_brands: brands } as any).eq("id", id);
    if (error) { toast({ title: t("error"), description: error.message, variant: "destructive" }); }
    else { fetchCollaborators(); }
  };

  const toggleCollabPage = (collab: Collaborator, page: string) => {
    const newPages = collab.visible_pages.includes(page)
      ? collab.visible_pages.filter(p => p !== page)
      : [...collab.visible_pages, page];
    updateVisiblePages(collab.id, newPages);
  };

  const toggleCollabBrand = (collab: Collaborator, brandId: string) => {
    const newBrands = collab.visible_brands.includes(brandId)
      ? collab.visible_brands.filter(b => b !== brandId)
      : [...collab.visible_brands, brandId];
    updateVisibleBrands(collab.id, newBrands);
  };

  if (!selectedClient) {
    return (
      <div className="space-y-8 max-w-4xl mx-auto">
        <div>
          <h1 className="text-2xl font-heading font-bold">{t("collab.title")}</h1>
          <p className="text-muted-foreground text-sm mt-1">{t("collab.select_brand")}</p>
        </div>
        <Card className="p-12 flex flex-col items-center text-center space-y-4 border-dashed">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center"><Users className="w-8 h-8 text-primary" /></div>
          <p className="text-sm text-muted-foreground">{t("collab.no_brand")}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("collab.title")}</h1>
          <p className="text-muted-foreground text-sm mt-2">
            {t("collab.subtitle")} <span className="font-medium text-foreground">{selectedClient.name}</span>
          </p>
        </div>
        <Button size="sm" onClick={() => setShowInvite(true)} className="gap-2 rounded-xl w-full sm:w-auto">
          <UserPlus className="w-3.5 h-3.5" /> {t("collab.invite")}
        </Button>
      </div>

      <AnimatePresence>
        {showInvite && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
            <Card className="p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-base sm:text-sm">{t("collab.invite_collab")}</h3>
                <button onClick={() => setShowInvite(false)} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4 text-muted-foreground" /></button>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Input type="email" placeholder={t("collab.email_placeholder")} value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="flex-1" />
                <Select value={inviteRole} onValueChange={setInviteRole}>
                  <SelectTrigger className="w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer"><span className="flex items-center gap-2"><Eye className="w-3.5 h-3.5" /> {t("collab.can_view")}</span></SelectItem>
                    <SelectItem value="editor"><span className="flex items-center gap-2"><Pencil className="w-3.5 h-3.5" /> {t("collab.can_edit")}</span></SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Visible pages selection */}
              <div className="space-y-2">
                <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {language === "it" ? "Pagine visibili" : "Visible pages"}
                </Label>
                <div className="flex flex-wrap gap-3">
                  {PAGE_OPTIONS.map((page) => (
                    <label key={page.value} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox
                        checked={invitePages.includes(page.value)}
                        onCheckedChange={() => toggleInvitePage(page.value)}
                      />
                      <span className="text-sm">{page.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Visible brands selection */}
              {clients.length > 1 && (
                <div className="space-y-2">
                  <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {language === "it" ? "Brand visibili" : "Visible brands"}
                  </Label>
                  <div className="flex flex-wrap gap-3">
                    {clients.map((client) => (
                      <label key={client.id} className="flex items-center gap-2 cursor-pointer">
                        <Checkbox
                          checked={inviteBrands.includes(client.id)}
                          onCheckedChange={() => toggleInviteBrand(client.id)}
                        />
                        <span className="text-sm">{client.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={handleInvite} disabled={inviting || !inviteEmail.trim()} className="rounded-xl w-full sm:w-auto">
                {inviting ? t("collab.sending") : t("collab.send_invite")}
              </Button>

              <p className="text-sm sm:text-xs text-muted-foreground leading-relaxed">
                <strong>{t("collab.can_view")}:</strong> {t("collab.view_desc")}<br />
                <strong>{t("collab.can_edit")}:</strong> {t("collab.edit_desc")}
              </p>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? (
        <div className="text-center py-12 text-muted-foreground text-sm">{t("loading")}</div>
      ) : collaborators.length === 0 ? (
        <Card className="p-12 flex flex-col items-center text-center space-y-4 border-dashed">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center"><Users className="w-8 h-8 text-primary" /></div>
          <div className="space-y-1">
            <h3 className="font-heading font-semibold">{t("collab.no_collaborators")}</h3>
            <p className="text-sm text-muted-foreground max-w-sm">{t("collab.no_collab_desc")}</p>
          </div>
          <Button onClick={() => setShowInvite(true)} className="gap-2 rounded-xl mt-2">
            <UserPlus className="w-4 h-4" /> {t("collab.invite_collab")}
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {collaborators.map((collab, i) => (
            <motion.div key={collab.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <Card className="p-3 sm:p-4 space-y-3 group hover:shadow-md transition-shadow">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="w-12 h-12 sm:w-10 sm:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Mail className="w-5 h-5 sm:w-4 sm:h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-base sm:text-sm truncate">{collab.email}</p>
                      <p className="text-sm sm:text-xs text-muted-foreground mt-1 sm:mt-0.5">
                        {t("collab.invited_on")} {new Date(collab.created_at).toLocaleDateString(locale)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-2 ml-0 sm:ml-auto">
                    <Select value={collab.role} onValueChange={(val) => updateRole(collab.id, val)}>
                      <SelectTrigger className="w-[140px] sm:w-[160px] h-9 sm:h-8 text-sm sm:text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="viewer"><span className="flex items-center gap-2"><Eye className="w-3 h-3" /> {t("collab.can_view")}</span></SelectItem>
                        <SelectItem value="editor"><span className="flex items-center gap-2"><Pencil className="w-3 h-3" /> {t("collab.can_edit")}</span></SelectItem>
                      </SelectContent>
                    </Select>
                    {collab.status === "pending" ? (
                      <Badge variant="secondary" className="gap-1 text-[11px] sm:text-[10px] h-7 sm:h-6"><Clock className="w-3 h-3 sm:w-2.5 sm:h-2.5" /> {t("collab.pending")}</Badge>
                    ) : (
                      <Badge variant="secondary" className="gap-1 text-[11px] sm:text-[10px] h-7 sm:h-6 bg-emerald-500/10 text-emerald-600 border-0"><CheckCircle2 className="w-3 h-3 sm:w-2.5 sm:h-2.5" /> {t("accounts.active")}</Badge>
                    )}
                    <ConfirmDeleteDialog
                      onConfirm={() => removeCollaborator(collab.id)}
                      trigger={
                        <Button variant="ghost" size="icon" className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity h-9 w-9 sm:h-8 sm:w-8 shrink-0">
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-muted-foreground hover:text-destructive" />
                        </Button>
                      }
                    />
                  </div>
                </div>
                {/* Visible pages */}
                <div className="flex flex-wrap gap-2 pl-0 sm:pl-14">
                  <span className="text-xs text-muted-foreground self-center mr-1">{language === "it" ? "Pagine:" : "Pages:"}</span>
                  {PAGE_OPTIONS.map((page) => (
                    <label key={page.value} className="flex items-center gap-1.5 cursor-pointer">
                      <Checkbox
                        className="h-3.5 w-3.5"
                        checked={collab.visible_pages.includes(page.value)}
                        onCheckedChange={() => toggleCollabPage(collab, page.value)}
                      />
                      <span className="text-xs">{page.label}</span>
                    </label>
                  ))}
                </div>
                {/* Visible brands */}
                {clients.length > 1 && (
                  <div className="flex flex-wrap gap-2 pl-0 sm:pl-14">
                    <span className="text-xs text-muted-foreground self-center mr-1">Brand:</span>
                    {clients.map((client) => (
                      <label key={client.id} className="flex items-center gap-1.5 cursor-pointer">
                        <Checkbox
                          className="h-3.5 w-3.5"
                          checked={collab.visible_brands.includes(client.id)}
                          onCheckedChange={() => toggleCollabBrand(collab, client.id)}
                        />
                        <span className="text-xs">{client.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
