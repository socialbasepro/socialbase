import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Plus, Trash2, Loader2, CheckCircle2, XCircle, Clock, Send,
  Film, Pencil, RotateCcw, Link2, Image as ImageIcon, Camera,
  Hash, AtSign, Music, MapPin, Coins, MessageCircle, Copy, Instagram,
  Download, CalendarCheck,
} from "lucide-react";
import PostCommentPanel from "@/components/ped/PostCommentPanel";
import CreatePostForm, { type PostFormData } from "@/components/ped/CreatePostForm";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";
import { supabase } from "@/integrations/supabase/client";
import { emailApi } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/i18n/LanguageContext";
import { cn } from "@/lib/utils";

type PedItem = {
  id: string;
  copy: string | null;
  content_url: string | null;
  hashtags: string[] | null;
  tags: string[] | null;
  scheduled_date: string | null;
  publication_time: string | null;
  audio: string | null;
  status: string;
  approval_status: string;
  client_note: string | null;
  platform: string;
  media_urls: string[] | null;
  cover_url: string | null;
  social_account_id: string | null;
  location: string | null;
  post_type: string;
};

const APPROVAL_CONFIG: Record<string, { label: string; icon: typeof CheckCircle2; className: string }> = {
  draft: { label: "Bozza", icon: Clock, className: "bg-muted text-muted-foreground" },
  pending_approval: { label: "In attesa", icon: Send, className: "bg-amber-500/15 text-amber-500" },
  approved: { label: "Approvato", icon: CheckCircle2, className: "bg-emerald-500/15 text-emerald-500" },
  rejected: { label: "Rifiutato", icon: XCircle, className: "bg-destructive/15 text-destructive" },
};

const POST_TYPE_ICONS: Record<string, typeof Camera> = {
  post_foto: Camera,
  reel: Film,
  reel_prova: Film,
};

const POST_TYPE_LABELS: Record<string, string> = {
  post_foto: "Post",
  reel: "Reel",
  reel_prova: "Reel prova",
};

export default function PED() {
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const { t } = useLanguage();
  const { maxPedContents, planLabel, loading: planLoading } = usePlanLimits();
  const EXTRA_POST_COST = CREDIT_COSTS.ped_extra_post;

  const [isCollaborator, setIsCollaborator] = useState(false);
  const [items, setItems] = useState<PedItem[]>([]);
  const [trashedItems, setTrashedItems] = useState<PedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingData, setEditingData] = useState<Partial<PostFormData> | undefined>();
  const [activeTab, setActiveTab] = useState<"tiktok" | "instagram">("tiktok");
  const [trashConfirmId, setTrashConfirmId] = useState<string | null>(null);
  const [permanentDeleteId, setPermanentDeleteId] = useState<string | null>(null);
  const [showSendApproval, setShowSendApproval] = useState(false);
  const [sendingApproval, setSendingApproval] = useState(false);
  const [expandedPost, setExpandedPost] = useState<string | null>(null);
  const [mediaPreview, setMediaPreview] = useState<{ url: string; isVideo: boolean } | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Auto-open form from analysis integration
  useEffect(() => {
    if (searchParams.get("action") === "new" && selectedClient) {
      const raw = sessionStorage.getItem("ped_prefill");
      if (raw) {
        try {
          const prefill = JSON.parse(raw);
          sessionStorage.removeItem("ped_prefill");
          // Parse hashtags: may come as "#tag1 #tag2" string from Competitors
          const parsedHashtags = typeof prefill.hashtags === "string"
            ? prefill.hashtags.split(/\s+/).map((h: string) => h.replace(/^#/, "")).filter(Boolean)
            : Array.isArray(prefill.hashtags) ? prefill.hashtags : [];
          setEditingData({
            copy: prefill.copy || "",
            hashtags: parsedHashtags,
            audio: prefill.music || "",
            contentUrl: prefill.source_url || "",
            mediaUrls: prefill.media_urls || [],
            coverUrl: prefill.cover_url || null,
            postType: "reel",
          });
          setEditingId(null);
          setShowForm(true);
        } catch { /* ignore */ }
      } else {
        setShowForm(true);
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, selectedClient]);

  // Check collaborator status
  useEffect(() => {
    if (!user || !selectedClient) { setIsCollaborator(false); return; }
    supabase
      .from("client_collaborators")
      .select("id")
      .eq("client_id", selectedClient.id)
      .eq("user_id", user.id)
      .limit(1)
      .then(({ data }) => setIsCollaborator(!!(data && data.length > 0)));
  }, [user, selectedClient]);

  // Load posts
  const loadItems = useCallback(async () => {
    if (!user || !selectedClient) { setItems([]); setTrashedItems([]); setLoading(false); return; }
    setLoading(true);
    const fields = "id, copy, content_url, hashtags, tags, scheduled_date, publication_time, audio, status, approval_status, client_note, platform, media_urls, cover_url, social_account_id, location, post_type";

    let q = supabase.from("scheduled_slots").select(fields)
      .eq("client_id", selectedClient.id).is("deleted_at", null)
      .order("scheduled_date", { ascending: true }).order("publication_time", { ascending: true });
    if (!isCollaborator) q = q.eq("user_id", user.id);
    const { data } = await q;

    let tq = supabase.from("scheduled_slots").select(fields)
      .eq("client_id", selectedClient.id).not("deleted_at", "is", null)
      .order("scheduled_date", { ascending: true });
    if (!isCollaborator) tq = tq.eq("user_id", user.id);
    const { data: trash } = await tq;

    setItems((data as PedItem[]) || []);
    setTrashedItems((trash as PedItem[]) || []);
    setLoading(false);
  }, [user, selectedClient, isCollaborator]);

  useEffect(() => { loadItems(); }, [loadItems]);

  // Save new post
  const handleSavePost = async (formData: PostFormData) => {
    if (!user || !selectedClient) return;
    setSaving(true);

    const baseOk = await deductCredits(user.id, "ped_post");
    if (!baseOk) {
      toast({ title: "Crediti insufficienti", variant: "destructive" });
      setSaving(false);
      return;
    }
    const isOver = items.length >= maxPedContents;
    if (isOver) {
      const extraOk = await deductCredits(user.id, "ped_extra_post");
      if (!extraOk) {
        toast({ title: "Crediti insufficienti per post extra", variant: "destructive" });
        setSaving(false);
        return;
      }
    }

    const row = {
      user_id: user.id,
      client_id: selectedClient.id,
      copy: formData.copy,
      content_url: formData.contentUrl || null,
      hashtags: formData.hashtags,
      tags: formData.tags,
      scheduled_date: formData.scheduledDate || null,
      publication_time: formData.publicationTime || null,
      audio: formData.audio || null,
      location: formData.location || null,
      platform: activeTab,
      status: "pending",
      approval_status: "draft",
      media_urls: formData.mediaUrls,
      cover_url: formData.coverUrl,
      social_account_id: null,
      post_type: formData.postType,
      deleted_at: null,
    };

    const { error } = await supabase.from("scheduled_slots").insert(row as any);
    if (error) {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Post programmato!" });
      setShowForm(false);
      await loadItems();
    }
    setSaving(false);
  };

  // Save edit
  const handleSaveEdit = async (formData: PostFormData) => {
    if (!editingId) return;
    setSaving(true);
    const { error } = await supabase.from("scheduled_slots").update({
      copy: formData.copy,
      content_url: formData.contentUrl || null,
      hashtags: formData.hashtags,
      tags: formData.tags,
      scheduled_date: formData.scheduledDate || null,
      publication_time: formData.publicationTime || null,
      audio: formData.audio || null,
      location: formData.location || null,
      post_type: formData.postType,
      media_urls: formData.mediaUrls,
      cover_url: formData.coverUrl,
    } as any).eq("id", editingId);

    if (error) {
      toast({ title: "Errore", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Post aggiornato!" });
      setEditingId(null); setEditingData(undefined); setShowForm(false);
      await loadItems();
    }
    setSaving(false);
  };

  const startEdit = (item: PedItem) => {
    setEditingId(item.id);
    setEditingData({
      copy: item.copy || "",
      contentUrl: item.content_url || "",
      hashtags: item.hashtags || [],
      tags: item.tags || [],
      scheduledDate: item.scheduled_date || "",
      publicationTime: item.publication_time || "",
      audio: item.audio || "",
      location: item.location || "",
      postType: item.post_type || "post_foto",
      mediaUrls: item.media_urls || [],
      coverUrl: item.cover_url || null,
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const duplicatePost = (item: PedItem) => {
    setEditingId(null);
    setEditingData({
      copy: item.copy || "",
      contentUrl: item.content_url || "",
      hashtags: item.hashtags || [],
      tags: item.tags || [],
      scheduledDate: "",
      publicationTime: item.publication_time || "",
      audio: item.audio || "",
      location: item.location || "",
      postType: item.post_type || "post_foto",
      mediaUrls: item.media_urls || [],
      coverUrl: item.cover_url || null,
    });
    setShowForm(true);
    toast({ title: "Post duplicato! Imposta una nuova data." });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateApproval = async (id: string, status: string) => {
    const upd: any = { approval_status: status };
    if (status === "approved") upd.status = "approved";
    await supabase.from("scheduled_slots").update(upd).eq("id", id);
    await loadItems();
    toast({ title: status === "approved" ? "Post approvato!" : "Post rifiutato" });
  };

  const trashItem = async (id: string) => {
    await supabase.from("scheduled_slots").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    await loadItems();
  };

  const restoreItem = async (id: string) => {
    await supabase.from("scheduled_slots").update({ deleted_at: null } as any).eq("id", id);
    await loadItems();
  };

  const deleteItem = async (id: string) => {
    await supabase.from("scheduled_slots").delete().eq("id", id);
    await loadItems();
  };

  const sendPedNotification = async () => {
    if (!selectedClient) return;
    setSendingApproval(true);
    try {
      const { data: collabs } = await supabase
        .from("client_collaborators")
        .select("user_id")
        .eq("client_id", selectedClient.id);
      const ids = (collabs || []).map((c: any) => c.user_id);
      if (ids.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("email")
          .in("user_id", ids);
        const emails = (profiles || []).map((p: any) => p.email).filter(Boolean);
        if (emails.length > 0) {
          await emailApi.sendPedNotification(emails, selectedClient.name, `${window.location.origin}/ped`);
        }
      }
      // Update status
      const draftIds = items.filter(i => i.approval_status === "draft" && i.platform === activeTab).map(i => i.id);
      if (draftIds.length > 0) {
        await supabase.from("scheduled_slots").update({ approval_status: "pending_approval" } as any).in("id", draftIds);
      }
      await loadItems();
      toast({ title: "PED inviato per approvazione!" });
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    }
    setSendingApproval(false);
    setShowSendApproval(false);
  };

  const filteredItems = items.filter(i => i.platform === activeTab);
  const filteredTrash = trashedItems.filter(i => i.platform === activeTab);
  // Split: PED = non-approved (draft, pending_approval, rejected), PROGRAMMATI = approved
  const pedItems = filteredItems.filter(i => i.approval_status !== "approved");
  const programmedItems = filteredItems.filter(i => i.approval_status === "approved");

  // PDF export: generates a simple HTML-based printable view
  const exportPDF = () => {
    const exportItems = [...pedItems, ...programmedItems];
    if (exportItems.length === 0) return;
    const brand = selectedClient?.name || "Brand";
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PED - ${brand}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 40px; color: #222; max-width: 800px; margin: 0 auto; }
  h1 { font-size: 22px; margin-bottom: 6px; }
  .subtitle { color: #888; font-size: 13px; margin-bottom: 30px; }
  .post { border: 1px solid #e0e0e0; border-radius: 12px; padding: 20px; margin-bottom: 16px; page-break-inside: avoid; }
  .post-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .badge { font-size: 11px; padding: 3px 10px; border-radius: 20px; font-weight: 600; }
  .badge-draft { background: #f0f0f0; color: #666; }
  .badge-pending { background: #fff3e0; color: #e65100; }
  .badge-approved { background: #e8f5e9; color: #2e7d32; }
  .badge-rejected { background: #fbe9e7; color: #c62828; }
  .copy { font-size: 14px; line-height: 1.6; white-space: pre-wrap; margin-bottom: 10px; }
  .meta { font-size: 12px; color: #666; display: flex; flex-wrap: wrap; gap: 12px; }
  .hashtags { font-size: 12px; color: #1976d2; margin-top: 6px; }
  .section-title { font-size: 16px; font-weight: 600; margin: 24px 0 12px; padding-bottom: 6px; border-bottom: 2px solid #e0e0e0; }
  @media print { body { padding: 20px; } .post { break-inside: avoid; } }
</style></head><body>
<h1>Piano Editoriale - ${brand}</h1>
<p class="subtitle">${activeTab === "tiktok" ? "TikTok" : "Instagram"} · Esportato il ${new Date().toLocaleDateString("it-IT")}</p>`;

    const renderPosts = (posts: PedItem[], sectionTitle: string) => {
      if (posts.length === 0) return "";
      let s = `<div class="section-title">${sectionTitle} (${posts.length})</div>`;
      posts.forEach((item, i) => {
        const statusMap: Record<string, string> = { draft: "Bozza", pending_approval: "In attesa", approved: "Programmato", rejected: "Rifiutato" };
        const badgeClass = item.approval_status === "approved" ? "badge-approved" : item.approval_status === "rejected" ? "badge-rejected" : item.approval_status === "pending_approval" ? "badge-pending" : "badge-draft";
        s += `<div class="post"><div class="post-header"><span class="badge ${badgeClass}">${statusMap[item.approval_status] || "Bozza"}</span>
<span style="font-size:12px;color:#888;">${item.scheduled_date ? new Date(item.scheduled_date).toLocaleDateString("it-IT") : "Data non impostata"}${item.publication_time ? " " + item.publication_time.slice(0, 5) : ""}</span></div>
<div class="copy">${(item.copy || "Nessun testo").replace(/</g, "&lt;")}</div>
<div class="meta">${item.post_type === "reel" ? "Reel" : item.post_type === "reel_prova" ? "Reel di prova" : "Post"}${item.audio ? ` · ${item.audio}` : ""}${item.location ? ` · ${item.location}` : ""}</div>
${item.hashtags && item.hashtags.length > 0 ? `<div class="hashtags">${item.hashtags.map(h => "#" + h).join(" ")}</div>` : ""}</div>`;
      });
      return s;
    };

    const fullHtml = html + renderPosts(pedItems, "PED - In lavorazione") + renderPosts(programmedItems, "Programmati") + "</body></html>";
    const blob = new Blob([fullHtml], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank");
    if (w) {
      w.onload = () => { setTimeout(() => { w.print(); URL.revokeObjectURL(url); }, 300); };
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5" data-testid="ped-page">
      {/* Media Preview Modal */}
      <Dialog open={!!mediaPreview} onOpenChange={() => setMediaPreview(null)}>
        <DialogContent className="max-w-3xl p-2 bg-background">
          {mediaPreview && (
            mediaPreview.isVideo ? (
              <video src={mediaPreview.url} controls autoPlay className="w-full max-h-[80vh] rounded-lg" />
            ) : (
              <img src={mediaPreview.url} alt="" className="w-full max-h-[80vh] object-contain rounded-lg" />
            )
          )}
        </DialogContent>
      </Dialog>

      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold" data-testid="ped-title">
            {t("ped.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">{t("ped.subtitle")}</p>
        </div>
        {!isCollaborator && (
          <div className="flex items-center gap-3">
            {!planLoading && (
              <div className="text-right hidden sm:block">
                <p className="text-xs text-muted-foreground">
                  {items.length}/{maxPedContents} post
                  <span className="ml-1 text-[10px]">({planLabel})</span>
                </p>
                {items.length >= maxPedContents && (
                  <p className="text-[10px] text-amber-500 flex items-center gap-1 justify-end">
                    <Coins className="w-3 h-3" /> {EXTRA_POST_COST} crediti/post extra
                  </p>
                )}
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={exportPDF}
              disabled={filteredItems.length === 0}
              className="gap-2 rounded-full"
              data-testid="export-pdf-btn"
              title="Esporta PDF"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">PDF</span>
            </Button>
            <Button
              onClick={() => {
                if (!selectedClient) {
                  toast({ title: "Seleziona un brand", description: "Devi selezionare un brand dal menu in alto prima di creare un post.", variant: "destructive" });
                  return;
                }
                setShowForm(!showForm); setEditingId(null); setEditingData(undefined);
              }}
              className="gap-2 rounded-full px-5"
              data-testid="new-post-btn"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nuovo post</span>
            </Button>
          </div>
        )}
      </div>

      {/* Platform Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab("tiktok")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all border",
            activeTab === "tiktok" ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" : "text-muted-foreground border-border hover:bg-muted/30"
          )}
          data-testid="tab-tiktok"
        >
          <Film className="w-4 h-4" />
          TikTok ({items.filter(i => i.platform === "tiktok").length})
        </button>
        <button
          onClick={() => setActiveTab("instagram")}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all border",
            activeTab === "instagram" ? "bg-pink-500/15 text-pink-400 border-pink-500/30" : "text-muted-foreground border-border hover:bg-muted/30"
          )}
          data-testid="tab-instagram"
        >
          <Instagram className="w-4 h-4" />
          Instagram ({items.filter(i => i.platform === "instagram").length})
        </button>
      </div>

      {/* Create / Edit Form */}
      <AnimatePresence>
        {showForm && !isCollaborator && user && selectedClient && (
          <CreatePostForm
            platform={activeTab}
            userId={user.id}
            clientId={selectedClient.id}
            onSave={editingId ? handleSaveEdit : handleSavePost}
            onCancel={() => { setShowForm(false); setEditingId(null); setEditingData(undefined); }}
            saving={saving}
            editMode={!!editingId}
            initialData={editingData}
          />
        )}
      </AnimatePresence>

      {/* Posts List */}
      <Tabs defaultValue="ped" className="w-full">
        <TabsList className="mb-4" data-testid="post-tabs">
          <TabsTrigger value="ped" data-testid="tab-ped">PED ({pedItems.length})</TabsTrigger>
          <TabsTrigger value="programmed" data-testid="tab-programmed">
            <CalendarCheck className="w-3.5 h-3.5 mr-1.5" />
            Programmati ({programmedItems.length})
          </TabsTrigger>
          <TabsTrigger value="trash" data-testid="tab-trash">Cestino ({filteredTrash.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="ped">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : pedItems.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto">
                <ImageIcon className="w-7 h-7 text-muted-foreground/50" />
              </div>
              <p className="text-muted-foreground text-sm">Nessun post in lavorazione</p>
              {!isCollaborator && (
                <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="gap-2 rounded-full" data-testid="create-first-btn">
                  <Plus className="w-4 h-4" /> Crea il primo post
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {pedItems.map((item, i) => {
                const approval = APPROVAL_CONFIG[item.approval_status] || APPROVAL_CONFIG.draft;
                const ApprovalIcon = approval.icon;
                const TypeIcon = POST_TYPE_ICONS[item.post_type] || Camera;
                const typeLabel = POST_TYPE_LABELS[item.post_type] || "Post";
                const hasMedia = item.media_urls && item.media_urls.length > 0;
                const isExpanded = expandedPost === item.id;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    data-testid={`post-card-${item.id}`}
                  >
                    <Card className="overflow-hidden transition-all hover:shadow-md border-border/50">
                      <div className="flex items-stretch">
                        {/* Media thumbnail */}
                        {hasMedia ? (
                          <div
                            className="w-20 sm:w-28 shrink-0 bg-muted cursor-pointer relative overflow-hidden"
                            onClick={() => {
                              const url = item.media_urls![0];
                              const isVideo = url.match(/\.(mp4|mov|webm|avi)/i) !== null || item.post_type === "reel" || item.post_type === "reel_prova";
                              setMediaPreview({ url, isVideo });
                            }}
                          >
                            {(() => {
                              const url = item.cover_url || item.media_urls![0];
                              const isVideo = url.match(/\.(mp4|mov|webm|avi)/i) !== null || item.post_type === "reel" || item.post_type === "reel_prova";
                              if (isVideo) {
                                return (
                                  <video
                                    src={item.media_urls![0] || url}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover"
                                    onLoadedMetadata={(e) => { (e.target as HTMLVideoElement).currentTime = 1; }}
                                  />
                                );
                              }
                              return (
                                <img
                                  src={url}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              );
                            })()}
                            {item.media_urls!.length > 1 && (
                              <span className="absolute bottom-1 right-1 text-[10px] bg-black/70 text-white px-1.5 py-0.5 rounded-full">
                                +{item.media_urls!.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="w-20 sm:w-28 shrink-0 bg-muted/30 flex items-center justify-center">
                            <TypeIcon className="w-6 h-6 text-muted-foreground/30" />
                          </div>
                        )}

                        {/* Content */}
                        <div className="flex-1 min-w-0 p-3 sm:p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium line-clamp-2 leading-snug">{item.copy || "Nessun testo"}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted-foreground">
                                {item.scheduled_date && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {format(new Date(item.scheduled_date), "dd MMM")}
                                    {item.publication_time && ` ${item.publication_time.slice(0, 5)}`}
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  <TypeIcon className="w-3 h-3" />
                                  {typeLabel}
                                </span>
                                {item.audio && (
                                  <span className="flex items-center gap-1">
                                    <Music className="w-3 h-3" /> {item.audio}
                                  </span>
                                )}
                              </div>
                              {/* Hashtags preview */}
                              {item.hashtags && item.hashtags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {item.hashtags.slice(0, 5).map(h => (
                                    <span key={h} className="text-[10px] text-primary/70">#{h}</span>
                                  ))}
                                  {item.hashtags.length > 5 && (
                                    <span className="text-[10px] text-muted-foreground">+{item.hashtags.length - 5}</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Status + actions */}
                            <div className="flex items-center gap-1 shrink-0">
                              <Badge className={cn(approval.className, "border-0 text-[10px] gap-1 px-2")}>
                                <ApprovalIcon className="w-3 h-3" />
                                <span className="hidden sm:inline">{approval.label}</span>
                              </Badge>
                              {!isCollaborator && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary"
                                    onClick={() => duplicatePost(item)} data-testid={`duplicate-post-${item.id}`}
                                    title="Duplica post">
                                    <Copy className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                    onClick={() => startEdit(item)} data-testid={`edit-post-${item.id}`}
                                    title="Modifica post">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setTrashConfirmId(item.id)} data-testid={`trash-post-${item.id}`}
                                    title="Sposta nel cestino">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Quick approval buttons */}
                          <div className="flex gap-2 mt-3">
                            <Button
                              size="sm"
                              variant={item.approval_status === "approved" ? "default" : "outline"}
                              className="gap-1.5 text-xs flex-1 h-7 rounded-full"
                              disabled={item.approval_status === "approved"}
                              onClick={() => updateApproval(item.id, "approved")}
                              data-testid={`approve-${item.id}`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {item.approval_status === "approved" ? "Approvato" : "Approva"}
                            </Button>
                            <Button
                              size="sm"
                              variant={item.approval_status === "rejected" ? "destructive" : "outline"}
                              className="gap-1.5 text-xs flex-1 h-7 rounded-full"
                              disabled={item.approval_status === "rejected"}
                              onClick={() => updateApproval(item.id, "rejected")}
                              data-testid={`reject-${item.id}`}
                            >
                              <XCircle className="w-3 h-3" />
                              {item.approval_status === "rejected" ? "Rifiutato" : "Rifiuta"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1 text-xs h-7 px-2"
                              onClick={() => setExpandedPost(isExpanded ? null : item.id)}
                            >
                              <MessageCircle className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      {/* Expanded comment panel */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden border-t border-border/30"
                          >
                            <div className="p-4">
                              <PostCommentPanel slotId={item.id} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Send for approval */}
          {pedItems.length > 0 && !isCollaborator && (
            <div className="flex justify-center pt-6">
              <Button
                onClick={() => setShowSendApproval(true)}
                className="gap-2 rounded-full px-6"
                data-testid="send-approval-btn"
              >
                <Send className="w-4 h-4" /> Invia per approvazione
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="programmed">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : programmedItems.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto">
                <CalendarCheck className="w-7 h-7 text-emerald-500/50" />
              </div>
              <p className="text-muted-foreground text-sm">Nessun post programmato</p>
              <p className="text-muted-foreground/60 text-xs max-w-sm mx-auto">I post approvati appariranno qui, pronti per la pubblicazione sui profili collegati.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {programmedItems.map((item, i) => {
                const TypeIcon = POST_TYPE_ICONS[item.post_type] || Camera;
                const typeLabel = POST_TYPE_LABELS[item.post_type] || "Post";
                const hasMedia = item.media_urls && item.media_urls.length > 0;
                const isExpanded = expandedPost === item.id;

                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    data-testid={`programmed-card-${item.id}`}
                  >
                    <Card className="overflow-hidden transition-all hover:shadow-md border-emerald-500/20 bg-emerald-500/[0.02]">
                      <div className="flex items-stretch">
                        {/* Media thumbnail */}
                        {hasMedia ? (
                          <div
                            className="w-20 sm:w-28 shrink-0 bg-muted cursor-pointer relative overflow-hidden"
                            onClick={() => {
                              const url = item.cover_url || item.media_urls![0];
                              const isVideo = url.match(/\.(mp4|mov|webm|avi)/i) !== null || item.post_type === "reel";
                              setMediaPreview({ url, isVideo });
                            }}
                          >
                            {(() => {
                              const url = item.cover_url || item.media_urls![0];
                              const isVideo = url.match(/\.(mp4|mov|webm|avi)/i) !== null || item.post_type === "reel" || item.post_type === "reel_prova";
                              if (isVideo) {
                                return <video src={item.media_urls![0] || url} muted playsInline preload="metadata" className="w-full h-full object-cover" onLoadedMetadata={(e) => { (e.target as HTMLVideoElement).currentTime = 1; }} />;
                              }
                              return <img src={url} alt="" className="w-full h-full object-cover" />;
                            })()}
                          </div>
                        ) : (
                          <div className="w-20 sm:w-28 shrink-0 bg-emerald-500/5 flex items-center justify-center">
                            <TypeIcon className="w-6 h-6 text-emerald-500/30" />
                          </div>
                        )}

                        {/* Content */}
                        <div className="flex-1 min-w-0 p-3 sm:p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium line-clamp-2 leading-snug">{item.copy || "Nessun testo"}</p>
                              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-muted-foreground">
                                {item.scheduled_date && (
                                  <span className="flex items-center gap-1 text-emerald-500 font-medium">
                                    <CalendarCheck className="w-3 h-3" />
                                    {format(new Date(item.scheduled_date), "dd MMM")}
                                    {item.publication_time && ` ${item.publication_time.slice(0, 5)}`}
                                  </span>
                                )}
                                <span className="flex items-center gap-1">
                                  <TypeIcon className="w-3 h-3" />
                                  {typeLabel}
                                </span>
                                {item.audio && (
                                  <span className="flex items-center gap-1">
                                    <Music className="w-3 h-3" /> {item.audio}
                                  </span>
                                )}
                              </div>
                              {item.hashtags && item.hashtags.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-2">
                                  {item.hashtags.slice(0, 5).map(h => (
                                    <span key={h} className="text-[10px] text-primary/70">#{h}</span>
                                  ))}
                                  {item.hashtags.length > 5 && (
                                    <span className="text-[10px] text-muted-foreground">+{item.hashtags.length - 5}</span>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1 shrink-0">
                              <Badge className="bg-emerald-500/15 text-emerald-500 border-0 text-[10px] gap-1 px-2">
                                <CheckCircle2 className="w-3 h-3" />
                                <span className="hidden sm:inline">Programmato</span>
                              </Badge>
                              {!isCollaborator && (
                                <>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                    onClick={() => startEdit(item)} data-testid={`edit-programmed-${item.id}`}
                                    title="Modifica">
                                    <Pencil className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                    onClick={() => setTrashConfirmId(item.id)} data-testid={`trash-programmed-${item.id}`}
                                    title="Cestina">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Comment toggle */}
                          <div className="flex justify-end mt-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="gap-1 text-xs h-7 px-2"
                              onClick={() => setExpandedPost(isExpanded ? null : item.id)}
                            >
                              <MessageCircle className="w-3 h-3" /> Note
                            </Button>
                          </div>
                        </div>
                      </div>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden border-t border-border/30"
                          >
                            <div className="p-4">
                              <PostCommentPanel slotId={item.id} />
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="trash">
          {filteredTrash.length === 0 ? (
            <div className="text-center py-16">
              <Trash2 className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-muted-foreground text-sm">Il cestino è vuoto</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTrash.map((item, i) => (
                <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
                  <Card className="overflow-hidden opacity-60 hover:opacity-80 transition-opacity">
                    <div className="flex items-center gap-4 p-3">
                      <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <Trash2 className="w-5 h-5 text-muted-foreground/40" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-clamp-1">{item.copy || "Nessun testo"}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {POST_TYPE_LABELS[item.post_type] || "Post"}
                          {item.scheduled_date && ` · ${format(new Date(item.scheduled_date), "dd MMM")}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button variant="outline" size="sm" className="gap-1.5 text-xs h-7 rounded-full"
                          onClick={() => restoreItem(item.id)}>
                          <RotateCcw className="w-3 h-3" /> Ripristina
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setPermanentDeleteId(item.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Trash Confirmation */}
      <AlertDialog open={!!trashConfirmId} onOpenChange={(open) => !open && setTrashConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sposta nel cestino?</AlertDialogTitle>
            <AlertDialogDescription>Il post verrà spostato nel cestino. Potrai ripristinarlo in seguito.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground"
              onClick={async () => { if (trashConfirmId) { await trashItem(trashConfirmId); setTrashConfirmId(null); } }}>
              Cestina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Permanent Delete */}
      <AlertDialog open={!!permanentDeleteId} onOpenChange={(open) => !open && setPermanentDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare definitivamente?</AlertDialogTitle>
            <AlertDialogDescription>Questa azione è irreversibile.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground"
              onClick={async () => { if (permanentDeleteId) { await deleteItem(permanentDeleteId); setPermanentDeleteId(null); } }}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send Approval Dialog */}
      <Dialog open={showSendApproval} onOpenChange={setShowSendApproval}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invia per approvazione</DialogTitle>
            <DialogDescription>I collaboratori riceveranno una notifica email per approvare i post in bozza.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSendApproval(false)}>Annulla</Button>
            <Button onClick={sendPedNotification} disabled={sendingApproval} className="gap-2">
              {sendingApproval ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Invia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
