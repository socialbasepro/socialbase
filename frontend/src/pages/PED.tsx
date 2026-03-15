
import { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Plus, Trash2, Loader2, Hash, AtSign,
  CalendarDays, CheckCircle2, XCircle, Clock,
  Eye, Send, Download, Film, ImageIcon, X, Coins, AlertTriangle, Pencil,
  RotateCcw, Link2,
} from "lucide-react";
import InspirationSection from "@/components/ped/InspirationSection";
import PostCommentPanel from "@/components/ped/PostCommentPanel";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { deductCredits } from "@/lib/deductCredits";
import { CREDIT_COSTS } from "@/lib/creditCosts";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLanguage } from "@/i18n/LanguageContext";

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

type AiSuggestions = {
  hashtags?: string[];
  tags?: string[];
  best_time?: string;
  best_day?: string;
  copy_suggestion?: string | null;
  caption_tips?: string[];
};

const getApprovalConfig = (t: (key: any) => string): Record<string, { label: string; icon: typeof CheckCircle2; className: string }> => ({
  draft: { label: t("ped.approval_draft"), icon: Clock, className: "bg-muted text-muted-foreground" },
  pending_approval: { label: t("ped.approval_pending"), icon: Send, className: "bg-warning/15 text-warning" },
  approved: { label: t("ped.approval_approved"), icon: CheckCircle2, className: "bg-success/15 text-success" },
  rejected: { label: t("ped.approval_rejected"), icon: XCircle, className: "bg-destructive/15 text-destructive" },
});

export default function PED() {
  const { user } = useAuth();
  const { selectedClient, socialAccounts } = useWorkspace();
  const { toast } = useToast();
  const { t } = useLanguage();
  const { maxPedContents, planLabel, loading: planLoading } = usePlanLimits();
  const approvalConfig = getApprovalConfig(t);

  // Credit cost per extra post from centralized config
  const EXTRA_POST_COST = CREDIT_COSTS.ped_extra_post;

  // Check if current user is a collaborator for this brand
  const [isCollaborator, setIsCollaborator] = useState(false);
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
  
  const [items, setItems] = useState<PedItem[]>([]);
  const [trashedItems, setTrashedItems] = useState<PedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  

  // New post form
  const [showForm, setShowForm] = useState(false);
  const [contentUrl, setContentUrl] = useState("");
  const [copy, setCopy] = useState("");
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [scheduledDate, setScheduledDate] = useState("");
  const [publicationTime, setPublicationTime] = useState("");
  const [audio, setAudio] = useState("");
  const [location, setLocation] = useState("");
  const [platform, setPlatform] = useState("instagram");
  const [postType, setPostType] = useState("post_foto");

  // Platform tab for filtering
  const [activeTab, setActiveTab] = useState<"instagram" | "tiktok">("instagram");

  // Show/hide fields based on active tab
  const showTagsField = activeTab !== "tiktok";
  const showLocationField = activeTab !== "tiktok";


  // AI
  const [suggesting, setSuggesting] = useState(false);
  const [suggestions, setSuggestions] = useState<AiSuggestions | null>(null);

  // Media preview
  const [mediaPreview, setMediaPreview] = useState<{ url: string; isVideo: boolean } | null>(null);

  // Edit mode
  const [editingId, setEditingId] = useState<string | null>(null);

  // Delete/trash confirmation
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [trashConfirmId, setTrashConfirmId] = useState<string | null>(null);
  const [permanentDeleteId, setPermanentDeleteId] = useState<string | null>(null);

  // Send for approval popup
  const [showSendApproval, setShowSendApproval] = useState(false);
  const [sendingApproval, setSendingApproval] = useState(false);

  const loadItems = useCallback(async () => {
    if (!user || !selectedClient) {
      setItems([]);
      setTrashedItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);

    // For collaborators, fetch all posts for this client (not filtered by user_id)
    let query = supabase
      .from("scheduled_slots")
      .select("id, copy, content_url, hashtags, tags, scheduled_date, publication_time, audio, status, approval_status, client_note, platform, media_urls, cover_url, social_account_id, location, post_type")
      .eq("client_id", selectedClient.id)
      .is("deleted_at", null)
      .order("scheduled_date", { ascending: true })
      .order("publication_time", { ascending: true });

    if (!isCollaborator) {
      query = query.eq("user_id", user.id);
    }

    const { data, error } = await query;

    let trashQuery = supabase
      .from("scheduled_slots")
      .select("id, copy, content_url, hashtags, tags, scheduled_date, publication_time, audio, status, approval_status, client_note, platform, media_urls, cover_url, social_account_id, location, post_type")
      .eq("client_id", selectedClient.id)
      .not("deleted_at", "is", null)
      .order("scheduled_date", { ascending: true });

    if (!isCollaborator) {
      trashQuery = trashQuery.eq("user_id", user.id);
    }

    const { data: trashedData } = await trashQuery;

    if (error) toast({ title: t("error"), description: error.message, variant: "destructive" });
    else setItems((data as PedItem[]) || []);
    setTrashedItems((trashedData as PedItem[]) || []);
    setLoading(false);
  }, [user, selectedClient, isCollaborator]);

  useEffect(() => { loadItems(); }, [loadItems]);

  const addHashtag = () => {
    const clean = hashtagInput.trim().replace(/^#/, "");
    if (clean && !hashtags.includes(clean)) setHashtags(prev => [...prev, clean]);
    setHashtagInput("");
  };

  const addTag = () => {
    const clean = tagInput.trim().replace(/^@/, "");
    if (clean && !tags.includes(clean)) setTags(prev => [...prev, clean]);
    setTagInput("");
  };

  const removeHashtag = (h: string) => setHashtags(prev => prev.filter(x => x !== h));
  const removeTag = (t: string) => setTags(prev => prev.filter(x => x !== t));

  const askAI = async () => {
    setSuggesting(true);
    setSuggestions(null);
    try {
      const { data, error } = await invokeSupabaseFunction("ped-ai-suggest", {
        copy, content_url: contentUrl, context: `Platform: ${platform}`,
      });
      if (error) throw error;
      setSuggestions(data as AiSuggestions);
      toast({ title: t("ped.ai_ready") });
    } catch (e: any) {
      toast({ title: t("ped.ai_error"), description: e.message, variant: "destructive" });
    }
    setSuggesting(false);
  };

  const applySuggestions = () => {
    if (!suggestions) return;
    if (suggestions.hashtags) setHashtags(suggestions.hashtags.slice(0, 20));
    if (suggestions.tags) setTags(suggestions.tags);
    if (suggestions.best_time) setPublicationTime(suggestions.best_time);
    if (suggestions.copy_suggestion) setCopy(suggestions.copy_suggestion);
    toast({ title: t("ped.suggestions_applied") });
  };

  const resetForm = () => {
    setCopy(""); setContentUrl(""); setHashtags([]); setTags([]);
    setScheduledDate(""); setPublicationTime(""); setAudio(""); setLocation("");
    setSuggestions(null); setShowForm(false);
    setEditingId(null); setPostType("post_foto");
  };

  const savePost = async () => {
    if (!user || !selectedClient || !copy.trim()) return;
    setSaving(true);

    const baseOk = await deductCredits(user.id, "ped_post");
    if (!baseOk) {
      toast({ title: t("ped.insufficient_credits"), description: t("ped.credits_needed", { cost: String(CREDIT_COSTS.ped_post) }), variant: "destructive" });
      setSaving(false);
      return;
    }

    const isOverLimit = items.length >= maxPedContents;
    if (isOverLimit) {
      const extraOk = await deductCredits(user.id, "ped_extra_post");
      if (!extraOk) {
        toast({ title: t("ped.insufficient_credits"), description: t("ped.over_limit_desc", { max: String(maxPedContents), plan: planLabel, extra: String(EXTRA_POST_COST), base: String(CREDIT_COSTS.ped_post) }), variant: "destructive" });
        setSaving(false);
        return;
      }
    }

    const row = {
      user_id: user.id,
      client_id: selectedClient.id,
      copy,
      content_url: contentUrl || null,
      hashtags,
      tags,
      scheduled_date: scheduledDate || null,
      publication_time: publicationTime || null,
      audio: audio || null,
      location: location || null,
      platform: activeTab,
      status: "pending",
      approval_status: "draft",
      media_urls: [],
      cover_url: null,
      social_account_id: null,
      post_type: postType,
    };

    const { error } = await supabase.from("scheduled_slots").insert(row as any);

    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({
        title: t("ped.post_saved"),
        description: isOverLimit ? t("ped.extra_credits_charged", { cost: String(EXTRA_POST_COST) }) : undefined,
      });
      resetForm();
      await loadItems();
    }
    setSaving(false);
  };

  const updateApproval = async (id: string, newStatus: string) => {
    const updateData: any = { approval_status: newStatus };
    // When approved, mark the post as approved
    if (newStatus === "approved") {
      updateData.status = "approved";
    }
    const { error } = await supabase
      .from("scheduled_slots")
      .update(updateData)
      .eq("id", id);
    if (error) toast({ title: t("error"), description: error.message, variant: "destructive" });
    else {
      if (newStatus === "approved") {
        toast({ title: t("ped.post_approved_scheduled"), description: t("ped.auto_scheduled_desc") });
      }
      await loadItems();
    }
  };

  const deleteItem = async (id: string) => {
    const { error } = await supabase.from("scheduled_slots").delete().eq("id", id);
    if (error) toast({ title: t("error"), description: error.message, variant: "destructive" });
    else { toast({ title: t("ped.permanently_deleted") }); await loadItems(); }
  };

  const trashItem = async (id: string) => {
    const { error } = await supabase.from("scheduled_slots").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    if (error) toast({ title: t("error"), description: error.message, variant: "destructive" });
    else { toast({ title: t("ped.trashed") }); await loadItems(); }
  };

  const restoreItem = async (id: string) => {
    const { error } = await supabase.from("scheduled_slots").update({ deleted_at: null } as any).eq("id", id);
    if (error) toast({ title: t("error"), description: error.message, variant: "destructive" });
    else { toast({ title: t("ped.restored") }); await loadItems(); }
  };

  const startEdit = (item: PedItem) => {
    setEditingId(item.id);
    setCopy(item.copy || "");
    setContentUrl(item.content_url || "");
    setHashtags((item.hashtags as string[]) || []);
    setTags((item.tags as string[]) || []);
    setScheduledDate(item.scheduled_date || "");
    setPublicationTime(item.publication_time || "");
    setAudio(item.audio || "");
    setLocation(item.location || "");
    setPlatform(item.platform || "instagram");
    setPostType(item.post_type || "post_foto");
    setShowForm(true);
  };

  const saveEdit = async () => {
    if (!user || !editingId || !copy.trim()) return;
    setSaving(true);

    const updatePayload: any = {
      copy,
      content_url: contentUrl || null,
      hashtags,
      tags,
      scheduled_date: scheduledDate || null,
      publication_time: publicationTime || null,
      audio: audio || null,
      location: location || null,
      platform: activeTab,
      social_account_id: null,
      post_type: postType,
    };

    const { error } = await supabase
      .from("scheduled_slots")
      .update(updatePayload)
      .eq("id", editingId);

    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      toast({ title: t("ped.post_updated") });
      setEditingId(null);
      resetForm();
      await loadItems();
    }
    setSaving(false);
  };

  const sendForApproval = async (id: string) => {
    await updateApproval(id, "pending_approval");
    toast({ title: t("ped.sent_approval") });
  };

  const sendPedNotification = async () => {
    if (!selectedClient) return;
    setSendingApproval(true);
    try {
      // Get collaborator emails for this client
      const { data: collabs } = await supabase
        .from("client_collaborators")
        .select("email")
        .eq("client_id", selectedClient.id);

      const emails = collabs?.map(c => c.email).filter(Boolean) || [];
      if (emails.length === 0) {
        toast({ title: t("ped.no_collaborators"), variant: "destructive" });
        setSendingApproval(false);
        setShowSendApproval(false);
        return;
      }

      const pedUrl = `${window.location.origin}/ped`;

      // Send PED notification via our backend
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      await fetch(`${backendUrl}/api/email/ped-notification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emails: emails,
          brand_name: selectedClient.name,
          ped_url: pedUrl
        })
      });

      toast({ title: t("ped.notification_sent") });
      setShowSendApproval(false);
    } catch (e: any) {
      toast({ title: t("error"), description: e.message, variant: "destructive" });
    }
    setSendingApproval(false);
  };

  const platformLabels: Record<string, string> = {
    instagram: "Instagram",
    facebook: "Facebook",
    instagram_facebook: "Instagram + Facebook",
    tiktok: "TikTok",
  };

  const platformIcons: Record<string, string> = {
    instagram: "📸",
    facebook: "📘",
    tiktok: "🎵",
  };

  const getPlatformIcon = (platformName: string) => platformIcons[platformName] || "📱";

  const postTypeLabels: Record<string, string> = {
    post_foto: "Post foto",
    reel: "Reel",
    reel_prova: "Reel di prova",
  };

  // Filter items by active platform tab
  const filteredItems = items.filter((item) => item.platform === activeTab);
  const filteredTrashedItems = trashedItems.filter((item) => item.platform === activeTab);
  const igCount = items.filter((i) => i.platform === "instagram").length;
  const tkCount = items.filter((i) => i.platform === "tiktok").length;


  return (
    <div className="space-y-5 sm:space-y-6 max-w-5xl mx-auto">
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("ped.title")}</h1>
          <p className="text-muted-foreground text-sm mt-2">{t("ped.subtitle")}</p>
        </div>
        {!isCollaborator && (
          <div className="flex items-center gap-3">
            {!planLoading && (
              <div className="text-left sm:text-right">
                <p className="text-sm sm:text-xs text-muted-foreground">
                  {items.length}/{maxPedContents} post
                  <span className="ml-1 text-xs sm:text-[10px]">({planLabel})</span>
                </p>
                {items.length >= maxPedContents && (
                  <p className="text-xs sm:text-[10px] text-warning flex items-center gap-1 sm:justify-end">
                    <Coins className="w-3 h-3" /> {EXTRA_POST_COST} {t("ped.credits_per_extra")}
                  </p>
                )}
              </div>
            )}
            <Button size="sm" className="gap-2" onClick={() => setShowForm(!showForm)}>
              <Plus className="w-4 h-4" /> <span className="hidden sm:inline">{t("ped.new_post")}</span><span className="sm:hidden">{t("ped.new_post")}</span>
            </Button>
          </div>
        )}
      </div>

      {/* Platform Tabs */}
      <div className="flex gap-2">
        <Button
          variant={activeTab === "instagram" ? "default" : "outline"}
          size="sm"
          className="gap-2"
          onClick={() => setActiveTab("instagram")}
        >
          📸 Instagram ({igCount})
        </Button>
        <Button
          variant={activeTab === "tiktok" ? "default" : "outline"}
          size="sm"
          className="gap-2"
          onClick={() => setActiveTab("tiktok")}
        >
          🎵 TikTok ({tkCount})
        </Button>
      </div>

      {/* Inspiration Section */}
      <InspirationSection recentPosts={filteredItems} platform={activeTab} clientName={selectedClient?.name} />

      <AnimatePresence>
        {showForm && !isCollaborator && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="p-4 sm:p-6 space-y-5 border-2 border-primary/20">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-semibold text-lg">{editingId ? t("ped.edit") : t("ped.new_content")}</h3>
              </div>

              {/* Tipo di post */}
              <div className="space-y-2">
                <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Tipo di post
                </Label>
                <Select value={postType} onValueChange={setPostType}>
                  <SelectTrigger className="text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="post_foto">Post foto</SelectItem>
                    <SelectItem value="reel">Reel</SelectItem>
                    <SelectItem value="reel_prova">Reel di prova</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Link del post */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Link2 className="w-3.5 h-3.5" /> Link del post
                </Label>
                <Input
                  value={contentUrl}
                  onChange={e => setContentUrl(e.target.value)}
                  placeholder="https://..."
                  className="text-sm"
                />
                <p className="text-xs text-muted-foreground">Inserisci il link al contenuto da pubblicare</p>
              </div>

              {/* Copy */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Copy
                </Label>
                <Textarea
                  value={copy}
                  onChange={e => setCopy(e.target.value)}
                  placeholder={t("ped.write_copy")}
                  rows={4}
                  className="resize-none"
                />
              </div>



              {/* Hashtags */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Hash className="w-3.5 h-3.5" /> Hashtag
                </Label>
                <div className="flex gap-2">
                  <Input
                    value={hashtagInput}
                    onChange={e => setHashtagInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addHashtag())}
                    placeholder={t("ped.add_hashtag")}
                    className="text-sm"
                  />
                  <Button variant="outline" size="sm" onClick={addHashtag} className="shrink-0">
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {hashtags.map(h => (
                      <Badge key={h} variant="secondary" className="cursor-pointer text-xs hover:bg-destructive/10 hover:text-destructive transition-colors" onClick={() => removeHashtag(h)}>
                        #{h} ×
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Tags — Instagram/Facebook only (TikTok: tags go in copy) */}
              {showTagsField && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <AtSign className="w-3.5 h-3.5" /> {t("ped.tag_accounts")}
                    
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      value={tagInput}
                      onChange={e => setTagInput(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addTag())}
                      placeholder={t("ped.add_tag")}
                      className="text-sm"
                    />
                    <Button variant="outline" size="sm" onClick={addTag} className="shrink-0">
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {tags.map(t => (
                        <Badge key={t} variant="outline" className="cursor-pointer text-xs hover:bg-destructive/10 hover:text-destructive transition-colors" onClick={() => removeTag(t)}>
                          @{t} ×
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <CalendarDays className="w-3.5 h-3.5" /> {t("ped.date")} *
                  </Label>
                  <Input type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    <Clock className="w-3.5 h-3.5" /> {t("ped.time")} *
                  </Label>
                  <Input type="time" value={publicationTime} onChange={e => setPublicationTime(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Audio
                  </Label>
                  <Input value={audio} onChange={e => setAudio(e.target.value)} placeholder={t("ped.trending_audio_ph")} />
                </div>
                {showLocationField && (
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Location
                    </Label>
                    <Input value={location} onChange={e => setLocation(e.target.value)} placeholder={t("ped.location_ph")} />
                  </div>
                )}
              </div>

              {/* Save */}
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => { resetForm(); }}>{t("cancel")}</Button>
                <Button 
                  onClick={editingId ? saveEdit : savePost} 
                  disabled={!copy.trim() || !scheduledDate || !publicationTime || saving} 
                  className="gap-2"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  {editingId ? t("ped.confirm_edit") : t("ped.save_ped")}
                </Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Posts List with Tabs */}
      <Tabs defaultValue="active" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="active">{t("ped.tab_active")} ({filteredItems.length})</TabsTrigger>
          <TabsTrigger value="trash">{t("ped.tab_trash")} ({filteredTrashedItems.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {loading ? (
            <Card className="p-12 text-center">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-muted-foreground" />
            </Card>
          ) : filteredItems.length === 0 ? (
            <Card className="p-12 text-center space-y-2">
              <p className="text-muted-foreground">{t("ped.no_content")}</p>
              <Button variant="outline" size="sm" onClick={() => setShowForm(true)} className="gap-2">
                <Plus className="w-4 h-4" /> {t("ped.create_first")}
              </Button>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item, i) => {
                const approval = approvalConfig[item.approval_status] || approvalConfig.draft;
                const ApprovalIcon = approval.icon;
                const typeLabel = postTypeLabels[item.post_type] || item.post_type || "Post foto";

                return (
                  <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <div className="flex gap-4 items-stretch">
                      {/* Post Card */}
                      <Card className="overflow-hidden transition-all hover:shadow-md flex-1 min-w-0 flex flex-col">
                        <div className="flex items-center gap-4 p-4 flex-1">
                          {/* Date square */}
                          <div className="shrink-0 w-16 h-16 rounded-xl bg-muted flex flex-col items-center justify-center">
                            <span className="text-[10px] uppercase text-muted-foreground font-medium">
                              {item.scheduled_date ? format(new Date(item.scheduled_date), "MMM") : "---"}
                            </span>
                            <span className="text-lg font-heading font-bold leading-none">
                              {item.scheduled_date ? format(new Date(item.scheduled_date), "dd") : "--"}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            {item.content_url && (
                              <a href={item.content_url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 truncate">
                                <Link2 className="w-3 h-3 shrink-0" />
                                <span className="truncate">{item.content_url}</span>
                              </a>
                            )}
                            <p className="text-sm font-heading font-bold line-clamp-2">{item.copy || t("ped.no_copy")}</p>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              {item.publication_time && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {item.publication_time.slice(0, 5)}
                                </span>
                              )}
                              <span>{typeLabel}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.status === "published" ? (
                              <Badge className="bg-primary/15 text-primary border-0 text-xs gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                {t("ped.status_published")}
                              </Badge>
                            ) : (
                              <Badge className={`${approval.className} border-0 text-xs gap-1`}>
                                <ApprovalIcon className="w-3 h-3" />
                                {approval.label}
                              </Badge>
                            )}
                            {!isCollaborator && (
                              <>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                  onClick={(e) => { e.stopPropagation(); startEdit(item); }}>
                                  <Pencil className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                  onClick={(e) => { e.stopPropagation(); setTrashConfirmId(item.id); }}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                        {/* Approve/Reject inside the card */}
                        <div className="flex gap-2 px-4 pb-3">
                          <Button
                            size="sm"
                            variant={item.approval_status === "approved" ? "default" : "outline"}
                            className="gap-1.5 text-xs flex-1"
                            disabled={item.approval_status === "approved"}
                            onClick={() => updateApproval(item.id, "approved")}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {item.approval_status === "approved" ? "Approvato" : "Approva"}
                          </Button>
                          <Button
                            size="sm"
                            variant={item.approval_status === "rejected" ? "destructive" : "outline"}
                            className="gap-1.5 text-xs flex-1"
                            disabled={item.approval_status === "rejected"}
                            onClick={() => updateApproval(item.id, "rejected")}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {item.approval_status === "rejected" ? "Rifiutato" : "Rifiuta"}
                          </Button>
                        </div>
                      </Card>

                      {/* Comment & Approval Panel — to the right */}
                      <div className="w-[280px] shrink-0 hidden md:block">
                        <PostCommentPanel
                          slotId={item.id}
                        />
                      </div>
                    </div>

                    {/* Mobile: comment panel below */}
                    <div className="md:hidden mt-3">
                      <PostCommentPanel
                        slotId={item.id}
                      />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}

          {filteredItems.length > 0 && !isCollaborator && (
            <div className="flex justify-center pt-4">
              <Button size="lg" className="gap-2" onClick={() => setShowSendApproval(true)}>
                <Send className="w-4 h-4" /> {t("ped.send_approval_title")}
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="trash">
          {filteredTrashedItems.length === 0 ? (
            <Card className="p-12 text-center">
              <Trash2 className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-muted-foreground">{t("ped.trash_empty")}</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredTrashedItems.map((item, i) => {
                const typeLabel = postTypeLabels[item.post_type] || item.post_type || "Post foto";
                return (
                  <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                    <Card className="overflow-hidden opacity-70">
                      <div className="flex items-center gap-4 p-4">
                        <div className="shrink-0 w-16 h-16 rounded-xl bg-muted flex flex-col items-center justify-center">
                          <span className="text-[10px] uppercase text-muted-foreground font-medium">
                            {item.scheduled_date ? format(new Date(item.scheduled_date), "MMM") : "---"}
                          </span>
                          <span className="text-lg font-heading font-bold leading-none">
                            {item.scheduled_date ? format(new Date(item.scheduled_date), "dd") : "--"}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-heading font-bold line-clamp-1">{item.copy || t("ped.no_copy")}</p>
                          <p className="text-xs text-muted-foreground mt-1">{typeLabel}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => restoreItem(item.id)}>
                            <RotateCcw className="w-3.5 h-3.5" /> {t("ped.restore")}
                          </Button>
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => setPermanentDeleteId(item.id)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Trash Confirmation */}
      <AlertDialog open={!!trashConfirmId} onOpenChange={(open) => !open && setTrashConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("ped.trash_confirm_title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("ped.trash_confirm_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => { if (trashConfirmId) { await trashItem(trashConfirmId); setTrashConfirmId(null); } }}
            >
              {t("ped.confirm_trash")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Permanent Delete Confirmation */}
      <AlertDialog open={!!permanentDeleteId} onOpenChange={(open) => !open && setPermanentDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("ped.permanent_delete_title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("ped.permanent_delete_desc")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => { if (permanentDeleteId) { await deleteItem(permanentDeleteId); setPermanentDeleteId(null); } }}
            >
              {t("ped.permanent_delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Send for Approval Popup */}
      <Dialog open={showSendApproval} onOpenChange={setShowSendApproval}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("ped.send_approval_title")}</DialogTitle>
            <DialogDescription>{t("ped.send_approval_desc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowSendApproval(false)}>{t("cancel")}</Button>
            <Button onClick={sendPedNotification} disabled={sendingApproval} className="gap-2">
              {sendingApproval ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t("ped.send_approval_confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
