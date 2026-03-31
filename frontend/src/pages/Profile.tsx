import { useState, useEffect, useRef, useCallback } from "react";
import Cropper, { Area } from "react-easy-crop";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { emailApi } from "@/lib/supabaseProxy";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import {
  Link2, ListChecks, CalendarDays,
  Coins, Pencil, Save, X, Loader2, Camera, Upload, Trash2,
  Mail, Lock, KeyRound, AlertTriangle, Shield, Settings, Bell, Gift
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "@/i18n/LanguageContext";
import { useWorkspace } from "@/hooks/useWorkspace";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";

interface ProfileStats {
  socialAccounts: number;
  brandProjects: number;
  peds: number;
  scheduledPosts: number;
  publishedPosts: number;
  brandIds: number;
  marketingPlans: number;
  credits: number;
}

export default function Profile() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { t, language, setLanguage } = useLanguage();
  const { clients, refetchClients } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState(user?.user_metadata?.full_name || "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const brandLogoInputRef = useRef<HTMLInputElement>(null);
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [uploadingBrandLogo, setUploadingBrandLogo] = useState(false);

  // Crop state
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [showCropDialog, setShowCropDialog] = useState(false);

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  // Email change
  const [newEmail, setNewEmail] = useState("");
  const [changingEmail, setChangingEmail] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  // Delete account
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // Notification settings
  type NotifSettings = {
    email_post_published: boolean;
    email_post_failed: boolean;
    email_approval_request: boolean;
    inapp_post_published: boolean;
    inapp_post_failed: boolean;
    inapp_approval_request: boolean;
  };
  const [notifSettings, setNotifSettings] = useState<NotifSettings>({
    email_post_published: true,
    email_post_failed: true,
    email_approval_request: true,
    inapp_post_published: true,
    inapp_post_failed: true,
    inapp_approval_request: true,
  });
  const [notifLoading, setNotifLoading] = useState(false);

  const [stats, setStats] = useState<ProfileStats>({
    socialAccounts: 0, brandProjects: 0, peds: 0,
    scheduledPosts: 0, publishedPosts: 0, brandIds: 0,
    marketingPlans: 0, credits: 0,
  });

  const userId = user?.id;
  const isOAuthUser = user?.app_metadata?.provider === "google" || user?.app_metadata?.providers?.includes("google");

  useEffect(() => {
    if (!userId) return;
    const fetchStats = async () => {
      setLoading(true);
      const [
        { count: socialAccounts },
        { count: scheduledAll },
        { count: publishedPosts },
        profileRes,
      ] = await Promise.all([
        supabase.from("social_accounts").select("*", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("scheduled_slots").select("*", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("scheduled_slots").select("*", { count: "exact", head: true }).eq("user_id", userId).eq("status", "published"),
        supabase.from("profiles").select("credits, avatar_url").eq("user_id", userId).single(),
      ]);

      setAvatarUrl(profileRes.data?.avatar_url ?? null);
      setStats({
        socialAccounts: socialAccounts ?? 0,
        brandProjects: 0,
        peds: 0,
        scheduledPosts: scheduledAll ?? 0,
        publishedPosts: publishedPosts ?? 0,
        brandIds: 0,
        marketingPlans: 0,
        credits: profileRes.data?.credits ?? 0,
      });
      setLoading(false);
    };
    fetchStats();
  }, [userId]);

  // Load notification settings
  useEffect(() => {
    if (!userId) return;
    const loadNotifSettings = async () => {
      const { data } = await supabase
        .from("notification_settings")
        .select("*")
        .eq("user_id", userId)
        .single();
      if (data) {
        setNotifSettings({
          email_post_published: data.email_post_published,
          email_post_failed: data.email_post_failed,
          email_approval_request: data.email_approval_request,
          inapp_post_published: data.inapp_post_published,
          inapp_post_failed: data.inapp_post_failed,
          inapp_approval_request: data.inapp_approval_request,
        });
      }
    };
    loadNotifSettings();
  }, [userId]);

  const toggleNotifSetting = async (key: keyof NotifSettings) => {
    if (!userId) return;
    const newVal = !notifSettings[key];
    setNotifSettings((prev) => ({ ...prev, [key]: newVal }));
    await supabase
      .from("notification_settings")
      .upsert({ user_id: userId, [key]: newVal }, { onConflict: "user_id" });
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: fullName } });
    if (error) {
      toast({ title: t("error"), description: t("profile.update_error"), variant: "destructive" });
    } else {
      if (userId) await supabase.from("profiles").update({ full_name: fullName }).eq("user_id", userId);
      toast({ title: t("profile.updated"), description: t("profile.updated_desc") });
      setEditing(false);
    }
    setSaving(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCropFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setCropImage(reader.result as string);
      setShowCropDialog(true);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    };
    reader.readAsDataURL(file);
    // Reset input so same file can be re-selected
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  };

  const getCroppedBlob = async (): Promise<Blob> => {
    return new Promise((resolve) => {
      const image = new Image();
      image.src = cropImage!;
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d")!;
        const { x, y, width, height } = croppedAreaPixels!;
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.92);
      };
    });
  };

  const handleCropConfirm = async () => {
    if (!userId || !croppedAreaPixels || !cropImage) return;
    setUploadingAvatar(true);
    setShowCropDialog(false);
    try {
      const blob = await getCroppedBlob();
      const path = `${userId}/avatar.jpg`;
      await supabase.storage.from("avatars").remove([path]);
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (uploadError) {
        toast({ title: t("error"), description: uploadError.message, variant: "destructive" });
        setUploadingAvatar(false);
        return;
      }
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
      const newUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      await supabase.from("profiles").update({ avatar_url: newUrl }).eq("user_id", userId);
      setAvatarUrl(newUrl);
      toast({ title: t("profile.avatar_updated") });
    } catch {
      toast({ title: t("error"), variant: "destructive" });
    }
    setUploadingAvatar(false);
    setCropImage(null);
    setCropFile(null);
  };

  const handleRemoveAvatar = async () => {
    if (!userId) return;
    setUploadingAvatar(true);
    const { data: files } = await supabase.storage.from("avatars").list(userId);
    if (files && files.length > 0) {
      await supabase.storage.from("avatars").remove(files.map(f => `${userId}/${f.name}`));
    }
    await supabase.from("profiles").update({ avatar_url: null }).eq("user_id", userId);
    setAvatarUrl(null);
    toast({ title: t("profile.avatar_removed") });
    setUploadingAvatar(false);
  };

  const handleChangeEmail = async () => {
    if (!newEmail.trim()) return;
    setChangingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
      if (error) {
        toast({ title: t("error"), description: error.message, variant: "destructive" });
      } else {
        // Send email change confirmation via our backend
        try {
          await emailApi.sendEmailChange(
            user?.email || "",
            newEmail.trim(),
            `${window.location.origin}/auth?email_change=true`
          );
        } catch (e) {
          console.warn('Email change notification failed:', e);
        }
        toast({ title: t("profile.email_change_sent"), description: t("profile.email_change_sent_desc") });
        setNewEmail("");
      }
    } catch (e) {
      toast({ title: t("error"), description: String(e), variant: "destructive" });
    }
    setChangingEmail(false);
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      toast({ title: t("error"), description: t("profile.password_min_length"), variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: t("error"), description: t("profile.passwords_no_match"), variant: "destructive" });
      return;
    }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      toast({ title: t("error"), description: error.message, variant: "destructive" });
    } else {
      // Send password changed notification
      try {
        await emailApi.sendNotification(
          user?.email || "",
          "Password modificata",
          "Password modificata con successo",
          "La password del tuo account Socialbase è stata modificata. Se non sei stato tu, contattaci immediatamente.",
          "https://socialbase.pro",
          "Vai a Socialbase"
        );
      } catch (e) {
        console.warn('Password change notification failed:', e);
      }
      toast({ title: t("profile.password_changed"), description: t("profile.password_changed_desc") });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
    setChangingPassword(false);
  };

  const handleDeleteAccount = async () => {
    // Send account deletion email
    try {
      await emailApi.sendAccountDeleted(
        user?.email || "",
        fullName || user?.user_metadata?.full_name || "Utente"
      );
    } catch (e) {
      console.warn('Delete email notification failed:', e);
    }
    toast({ title: t("profile.delete_requested"), description: t("profile.delete_requested_desc") });
    await supabase.auth.signOut();
    navigate("/");
  };

  const handleBrandLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingBrandId) return;
    setUploadingBrandLogo(true);
    const ext = file.name.split(".").pop();
    const path = `${editingBrandId}/logo.${ext}`;
    await supabase.storage.from("brand-logos").remove([path]);
    const { error: uploadError } = await supabase.storage.from("brand-logos").upload(path, file, { upsert: true });
    if (uploadError) {
      toast({ title: t("error"), description: uploadError.message, variant: "destructive" });
      setUploadingBrandLogo(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("brand-logos").getPublicUrl(path);
    const newUrl = `${urlData.publicUrl}?t=${Date.now()}`;
    await supabase.from("clients").update({ logo_url: newUrl }).eq("id", editingBrandId);
    refetchClients();
    toast({ title: t("profile.brand_logo_updated") });
    setUploadingBrandLogo(false);
    setEditingBrandId(null);
  };

  const handleRemoveBrandLogo = async (clientId: string) => {
    setUploadingBrandLogo(true);
    try {
      await supabase.from("clients").update({ logo_url: null }).eq("id", clientId);
      refetchClients();
      toast({ title: "Logo rimosso" });
    } catch {
      toast({ title: t("error"), description: "Errore rimozione logo", variant: "destructive" });
    }
    setUploadingBrandLogo(false);
    setEditingBrandId(null);
  };

  const initials = fullName
    ? fullName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.slice(0, 2).toUpperCase() ?? "??";

  const summaryItems = [
    { label: t("profile.linked_profiles"), value: stats.socialAccounts, icon: Link2, path: "/accounts", color: "text-blue-500" },
    { label: t("profile.peds_created"), value: stats.peds, icon: ListChecks, path: "/ped", color: "text-green-500" },
    { label: t("profile.scheduled_posts"), value: stats.scheduledPosts, icon: CalendarDays, path: "/ped", color: "text-orange-500" },
    { label: t("profile.published_posts"), value: stats.publishedPosts, icon: CalendarDays, path: "/ped", color: "text-emerald-500" },
    { label: t("profile.available_credits"), value: stats.credits, icon: Coins, path: "/credits", color: "text-amber-500" },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 max-w-4xl mx-auto">
      <div className="flex items-center justify-between">
        <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("profile.title")}</h1>
      </div>

      {/* Profile Card */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-start gap-5 sm:gap-6">
          <div className="relative group shrink-0 mx-auto sm:mx-0">
            <div className="w-24 h-24 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-primary/10 flex items-center justify-center">
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl sm:text-2xl font-bold text-primary">{initials}</span>
              )}
            </div>
            {uploadingAvatar ? (
              <div className="absolute inset-0 rounded-full bg-background/70 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : (
              <div className="absolute inset-0 rounded-full bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                <button onClick={() => avatarInputRef.current?.click()} className="p-1.5 rounded-full bg-primary text-primary-foreground hover:bg-primary/90">
                  <Camera className="w-3.5 h-3.5" />
                </button>
                {avatarUrl && (
                  <button onClick={handleRemoveAvatar} className="p-1.5 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          </div>

          <div className="flex-1 space-y-4 min-w-0">
            {editing ? (
              <div className="space-y-3 max-w-md">
                <div>
                  <Label htmlFor="fullName">{t("profile.full_name")}</Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t("profile.your_name")} />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input value={user?.email ?? ""} disabled className="opacity-60" />
                </div>
                <div>
                  <Label>{t("profile.language")}</Label>
                  <div className="flex gap-2 mt-1">
                    <Button size="sm" variant={language === "it" ? "default" : "outline"} onClick={() => setLanguage("it")} className="gap-1.5">
                      🇮🇹 Italiano
                    </Button>
                    <Button size="sm" variant={language === "en" ? "default" : "outline"} onClick={() => setLanguage("en")} className="gap-1.5">
                      🇬🇧 English
                    </Button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleSave} disabled={saving} size="sm">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Save className="w-4 h-4 mr-1" />}
                    {t("save")}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setEditing(false)}>
                    <X className="w-4 h-4 mr-1" /> {t("cancel")}
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="text-lg font-semibold">{fullName || t("profile.user")}</h2>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {language === "it" ? "🇮🇹 Italiano" : "🇬🇧 English"}
                </p>
                {isOAuthUser && (
                  <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                    <Shield className="w-3 h-3" /> {t("profile.connected_via_google")}
                  </p>
                )}
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setEditing(true)}>
                  <Pencil className="w-4 h-4 mr-1" /> {t("profile.edit_profile")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {summaryItems.map((item, i) => (
          <motion.div key={item.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <Card className="p-4 sm:p-4 cursor-pointer hover:shadow-md transition-shadow group" onClick={() => navigate(item.path)}>
              <div className="flex items-center gap-2 sm:gap-3 mb-2">
                <item.icon className={`w-5 h-5 ${item.color}`} />
                <span className="text-sm sm:text-xs text-muted-foreground font-medium">{item.label}</span>
              </div>
              <p className="text-3xl sm:text-2xl font-bold">
                {loading ? <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /> : item.value}
              </p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Settings Section */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-muted-foreground" />
          <h2 className="text-lg font-heading font-semibold">{t("profile.settings")}</h2>
        </div>

        {/* Change Email */}
        {!isOAuthUser && (
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-medium text-sm">{t("profile.change_email")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">{t("profile.change_email_desc")}</p>
            <div className="flex flex-col sm:flex-row gap-2 max-w-md">
              <Input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder={t("profile.new_email_placeholder")}
                className="flex-1"
              />
              <Button size="sm" onClick={handleChangeEmail} disabled={changingEmail || !newEmail.trim()}>
                {changingEmail ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Mail className="w-4 h-4 mr-1" />}
                {t("profile.send_verification")}
              </Button>
            </div>
          </Card>
        )}

        {/* Change Password */}
        {!isOAuthUser && (
          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-muted-foreground" />
              <h3 className="font-medium text-sm">{t("profile.change_password")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">{t("profile.change_password_desc")}</p>
            <div className="space-y-2 max-w-md">
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("profile.new_password")}
              />
              <Input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("profile.confirm_password")}
              />
              <Button size="sm" onClick={handleChangePassword} disabled={changingPassword || !newPassword || !confirmPassword}>
                {changingPassword ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <KeyRound className="w-4 h-4 mr-1" />}
                {t("profile.update_password")}
              </Button>
            </div>
          </Card>
        )}

        {/* Brand Logos */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-medium text-sm">{t("profile.brand_logos")}</h3>
          </div>
          <p className="text-xs text-muted-foreground">{t("profile.brand_logos_desc")}</p>

          {clients.length === 0 ? (
            <p className="text-sm text-muted-foreground py-2">{t("profile.no_brands")}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {clients.map((client) => (
                <div key={client.id} className="flex items-center gap-3 p-3 rounded-lg border border-border">
                  <div className="relative group shrink-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-primary/10 flex items-center justify-center">
                      {client.logo_url ? (
                        <img src={client.logo_url} alt={client.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-primary">{client.name[0]?.toUpperCase()}</span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setEditingBrandId(client.id);
                        setTimeout(() => brandLogoInputRef.current?.click(), 100);
                      }}
                      className="absolute inset-0 rounded-lg bg-background/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      {uploadingBrandLogo && editingBrandId === client.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      ) : (
                        <Camera className="w-3.5 h-3.5 text-primary" />
                      )}
                    </button>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{client.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {client.logo_url ? t("profile.logo_set") : t("profile.no_logo")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingBrandId(client.id);
                        setTimeout(() => brandLogoInputRef.current?.click(), 100);
                      }}
                      className="h-8 text-xs"
                      data-testid={`upload-logo-${client.id}`}
                    >
                      <Upload className="w-3.5 h-3.5 mr-1" />
                      {t("profile.change_logo")}
                    </Button>
                    {client.logo_url && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveBrandLogo(client.id)}
                        className="h-8 text-xs text-destructive hover:text-destructive"
                        disabled={uploadingBrandLogo}
                        data-testid={`remove-logo-${client.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <input ref={brandLogoInputRef} type="file" accept="image/*" className="hidden" onChange={handleBrandLogoUpload} />
        </Card>

        {/* Notification Settings */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-muted-foreground" />
            <h3 className="font-medium text-sm">{t("notifications.settings_title")}</h3>
          </div>
          <p className="text-xs text-muted-foreground">{t("notifications.settings_desc")}</p>
          <div className="space-y-3">
            {([
              { key: "inapp_post_published" as const, label: t("notifications.inapp_post_published") },
              { key: "inapp_post_failed" as const, label: t("notifications.inapp_post_failed") },
              { key: "inapp_approval_request" as const, label: t("notifications.inapp_approval_request") },
              { key: "email_post_published" as const, label: t("notifications.email_post_published") },
              { key: "email_post_failed" as const, label: t("notifications.email_post_failed") },
              { key: "email_approval_request" as const, label: t("notifications.email_approval_request") },
            ]).map((item) => (
              <div key={item.key} className="flex items-center justify-between py-1">
                <span className="text-sm">{item.label}</span>
                <Switch
                  checked={notifSettings[item.key]}
                  onCheckedChange={() => toggleNotifSetting(item.key)}
                />
              </div>
            ))}
          </div>
        </Card>

        {/* Danger Zone */}
        <Card className="p-5 space-y-3 border-destructive/30">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            <h3 className="font-medium text-sm text-destructive">{t("profile.danger_zone")}</h3>
          </div>
          <p className="text-xs text-muted-foreground">{t("profile.danger_zone_desc")}</p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="w-4 h-4 mr-1" />
                {t("profile.delete_account")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("profile.delete_account_title")}</AlertDialogTitle>
                <AlertDialogDescription>{t("profile.delete_account_desc")}</AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2">
                <Label className="text-xs">{t("profile.type_delete")}</Label>
                <Input
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeleteConfirmText("")}>{t("cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteConfirmText !== "DELETE"}
                  onClick={handleDeleteAccount}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {t("profile.confirm_delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Card>
      </div>

      {/* Diventa Affiliato */}
      <Card className="p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold">Diventa affiliato</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Guadagna commissioni invitando nuovi utenti a SocialBase.</p>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 rounded-xl gap-1.5" onClick={() => navigate("/affiliates")} data-testid="affiliate-link-profile">
          <Gift className="w-3.5 h-3.5" /> Scopri
        </Button>
      </Card>

      {/* Avatar Crop Dialog */}
      <Dialog open={showCropDialog} onOpenChange={(open) => { if (!open) { setShowCropDialog(false); setCropImage(null); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("profile.crop_avatar")}</DialogTitle>
          </DialogHeader>
          {cropImage && (
            <div className="space-y-4">
              <div className="relative w-full h-[300px] bg-muted rounded-lg overflow-hidden">
                <Cropper
                  image={cropImage}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  cropShape="round"
                  showGrid={false}
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={onCropComplete}
                />
              </div>
              <div className="flex items-center gap-3 px-1">
                <span className="text-xs text-muted-foreground">{t("profile.zoom")}</span>
                <Slider
                  min={1}
                  max={3}
                  step={0.1}
                  value={[zoom]}
                  onValueChange={(v) => setZoom(v[0])}
                  className="flex-1"
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setShowCropDialog(false); setCropImage(null); }}>
              {t("cancel")}
            </Button>
            <Button onClick={handleCropConfirm} disabled={uploadingAvatar}>
              {uploadingAvatar ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
              {t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
