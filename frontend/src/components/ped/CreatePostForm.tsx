import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Plus, Sparkles, Loader2, Hash, AtSign, X, Upload,
  CalendarDays, Clock, Music, MapPin, ChevronDown,
  Image as ImageIcon, Film, Camera, HardDrive,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useGoogleDrivePicker, type DriveFile } from "@/hooks/useGoogleDrivePicker";
import { cn } from "@/lib/utils";

type AiSuggestions = {
  hashtags?: string[];
  tags?: string[];
  best_time?: string;
  best_day?: string;
  copy_suggestion?: string | null;
  caption_tips?: string[];
};

export type PostFormData = {
  copy: string;
  contentUrl: string;
  hashtags: string[];
  tags: string[];
  scheduledDate: string;
  publicationTime: string;
  audio: string;
  location: string;
  postType: string;
  mediaUrls: string[];
  coverUrl: string | null;
};

interface CreatePostFormProps {
  platform: "instagram" | "tiktok";
  userId: string;
  clientId: string;
  onSave: (data: PostFormData) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
  editMode?: boolean;
  initialData?: Partial<PostFormData>;
}

const POST_TYPES = [
  { value: "post_foto", label: "Post", icon: Camera, color: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  { value: "reel", label: "Reel", icon: Film, color: "bg-purple-500/15 text-purple-400 border-purple-500/30" },
  { value: "reel_prova", label: "Reel di prova", icon: Film, color: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
];

export default function CreatePostForm({
  platform, userId, clientId, onSave, onCancel, saving, editMode, initialData,
}: CreatePostFormProps) {
  const [postType, setPostType] = useState(initialData?.postType || "post_foto");
  const [copy, setCopy] = useState(initialData?.copy || "");
  const [contentUrl, setContentUrl] = useState(initialData?.contentUrl || "");
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtags, setHashtags] = useState<string[]>(initialData?.hashtags || []);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>(initialData?.tags || []);
  const [scheduledDate, setScheduledDate] = useState(initialData?.scheduledDate || "");
  const [publicationTime, setPublicationTime] = useState(initialData?.publicationTime || "");
  const [audio, setAudio] = useState(initialData?.audio || "");
  const [location, setLocation] = useState(initialData?.location || "");
  const [mediaUrls, setMediaUrls] = useState<string[]>(initialData?.mediaUrls || []);
  const [coverUrl, setCoverUrl] = useState<string | null>(initialData?.coverUrl || null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { openPicker, ready: driveReady, connection: driveConnection, downloadDriveFile } = useGoogleDrivePicker();

  const showTags = platform !== "tiktok";
  const showLocation = platform !== "tiktok";

  // Media rules based on post type
  const isPhotoPost = postType === "post_foto";
  const isVideoPost = postType === "reel" || postType === "reel_prova";
  const maxPhotos = platform === "instagram" ? 10 : 35; // IG carousel max 10, TikTok slideshow max 35
  const acceptMedia = isPhotoPost ? "image/jpeg,image/png,image/webp" : "video/mp4,video/quicktime,video/webm";
  const mediaLabel = isPhotoPost ? `foto (max ${maxPhotos})` : "video";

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

  // Upload file to Supabase Storage
  const uploadFile = async (file: File | Blob, fileName: string): Promise<string | null> => {
    const ext = fileName.split(".").pop() || "jpg";
    const path = `${userId}/${clientId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from("post-media").upload(path, file, {
      contentType: file instanceof File ? file.type : "image/jpeg",
      upsert: false,
    });
    if (error) {
      console.error("Upload error:", error);
      return null;
    }
    const { data: urlData } = supabase.storage.from("post-media").getPublicUrl(path);
    return urlData?.publicUrl || null;
  };

  // Handle direct file upload with type validation
  const handleFileUpload = async (files: FileList | File[]) => {
    const fileArr = Array.from(files);
    // Validate file types
    const validFiles = fileArr.filter(file => {
      if (isPhotoPost) {
        return file.type.startsWith("image/");
      } else {
        return file.type.startsWith("video/");
      }
    });
    if (validFiles.length === 0) return;

    // Check max limit for photos
    if (isPhotoPost && mediaUrls.length + validFiles.length > maxPhotos) {
      return; // silently cap
    }
    // For video, allow only 1
    if (isVideoPost && mediaUrls.length >= 1) {
      return;
    }

    setUploading(true);
    const newUrls: string[] = [];
    const toUpload = isVideoPost ? validFiles.slice(0, 1) : validFiles.slice(0, maxPhotos - mediaUrls.length);
    for (const file of toUpload) {
      const url = await uploadFile(file, file.name);
      if (url) newUrls.push(url);
    }
    setMediaUrls(prev => [...prev, ...newUrls]);
    if (!coverUrl && newUrls.length > 0) setCoverUrl(newUrls[0]);
    setUploading(false);
  };

  // Handle Google Drive pick
  const handleDrivePick = async () => {
    try {
      const files: DriveFile[] = await openPicker();
      if (files.length === 0) return;
      setUploading(true);
      const newUrls: string[] = [];
      for (const file of files) {
        try {
          const blob = await downloadDriveFile(file.id);
          const url = await uploadFile(blob, file.name);
          if (url) newUrls.push(url);
        } catch {
          // Use Drive thumbnail as fallback
          newUrls.push(file.thumbnailUrl);
        }
      }
      setMediaUrls(prev => [...prev, ...newUrls]);
      if (!coverUrl && newUrls.length > 0) setCoverUrl(newUrls[0]);
      setUploading(false);
    } catch (e) {
      console.error("Drive pick error:", e);
      setUploading(false);
    }
  };

  const removeMedia = (idx: number) => {
    setMediaUrls(prev => {
      const next = prev.filter((_, i) => i !== idx);
      if (coverUrl === prev[idx]) setCoverUrl(next[0] || null);
      return next;
    });
  };

  // Drag & drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files.length > 0) handleFileUpload(e.dataTransfer.files);
  }, []);

  // AI suggestions
  const askAI = async () => {
    setSuggesting(true);
    try {
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";
      const resp = await fetch(`${BACKEND_URL}/api/ai/ped-suggest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          existingCaption: copy,
          niche: `Platform: ${platform}, Post type: ${postType}`,
          contentType: postType,
        }),
      });
      if (!resp.ok) throw new Error("AI error");
      const data = await resp.json();
      if (data?.suggestion && !copy) setCopy(data.suggestion);
    } catch { /* ignore */ }
    setSuggesting(false);
  };

  const handleSubmit = () => {
    onSave({
      copy, contentUrl, hashtags, tags, scheduledDate, publicationTime,
      audio, location, postType, mediaUrls, coverUrl,
    });
  };

  const isValid = copy.trim().length > 0 && scheduledDate && publicationTime;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      className="rounded-2xl border border-border/60 bg-card/80 backdrop-blur-sm overflow-hidden"
      data-testid="create-post-form"
    >
      {/* Post Type Selector */}
      <div className="flex gap-2 p-4 pb-0">
        {POST_TYPES.map(pt => (
          <button
            key={pt.value}
            onClick={() => { setPostType(pt.value); setMediaUrls([]); setCoverUrl(null); }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all",
              postType === pt.value
                ? pt.color + " shadow-sm"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
            data-testid={`post-type-${pt.value}`}
          >
            <pt.icon className="w-4 h-4" />
            {pt.label}
          </button>
        ))}
      </div>

      <div className="p-4 space-y-4">
        {/* Media Upload Area */}
        <div
          onDragOver={e => e.preventDefault()}
          onDrop={handleDrop}
          className="relative"
        >
          {mediaUrls.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {mediaUrls.map((url, i) => (
                <div key={i} className="relative group aspect-square rounded-xl overflow-hidden bg-muted border border-border/40">
                  {url.match(/\.(mp4|mov|webm)/i) ? (
                    <video src={url} className="w-full h-full object-cover" muted controls preload="metadata" />
                  ) : (
                    <img src={url} alt="" className="w-full h-full object-cover" />
                  )}
                  <button
                    onClick={() => removeMedia(i)}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                  {coverUrl === url && (
                    <span className="absolute bottom-1 left-1 text-[10px] bg-primary/90 text-white px-1.5 py-0.5 rounded-full font-medium">
                      Cover
                    </span>
                  )}
                </div>
              ))}
              {/* Add more button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square rounded-xl border-2 border-dashed border-border/60 hover:border-primary/40 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-primary transition-colors"
              >
                <Plus className="w-5 h-5" />
                <span className="text-[10px] font-medium">Aggiungi</span>
              </button>
            </div>
          ) : (
            <div className="border-2 border-dashed border-border/60 rounded-xl p-6 text-center hover:border-primary/30 transition-colors">
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center gap-2 px-6 py-4 rounded-xl hover:bg-muted/50 transition-colors"
                  data-testid="upload-media-btn"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">Carica media</span>
                </button>
                {driveReady && (
                  <button
                    onClick={handleDrivePick}
                    className="flex flex-col items-center gap-2 px-6 py-4 rounded-xl hover:bg-muted/50 transition-colors"
                    data-testid="google-drive-btn"
                  >
                    <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                      <HardDrive className="w-5 h-5 text-emerald-500" />
                    </div>
                    <span className="text-xs font-medium text-muted-foreground">
                      {driveConnection ? `Drive (${driveConnection.email.split("@")[0]})` : "Google Drive"}
                    </span>
                  </button>
                )}
              </div>
              {uploading && (
                <div className="mt-3 flex items-center justify-center gap-2 text-sm text-primary">
                  <Loader2 className="w-4 h-4 animate-spin" /> Caricamento in corso...
                </div>
              )}
              <p className="text-xs text-muted-foreground/60 mt-3">
                {isPhotoPost
                  ? `Trascina qui le foto (JPG, PNG) — max ${maxPhotos} per carosello`
                  : "Trascina qui il video (MP4, MOV, WebM)"}
              </p>
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptMedia}
            multiple={isPhotoPost}
            className="hidden"
            onChange={e => e.target.files && handleFileUpload(e.target.files)}
          />
        </div>

        {/* Caption / Copy */}
        <Textarea
          value={copy}
          onChange={e => setCopy(e.target.value)}
          placeholder="Scrivi la tua caption..."
          rows={3}
          className="resize-none bg-muted/30 border-border/40 text-sm placeholder:text-muted-foreground/50"
          data-testid="post-caption-input"
        />

        {/* Hashtags + Tags inline */}
        <div className="space-y-3">
          {/* Hashtags */}
          <div className="flex items-center gap-2">
            <Hash className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="flex-1 flex flex-wrap items-center gap-1.5">
              {hashtags.map(h => (
                <Badge
                  key={h}
                  variant="secondary"
                  className="text-xs cursor-pointer hover:bg-destructive/10 hover:text-destructive transition-colors gap-1"
                  onClick={() => setHashtags(prev => prev.filter(x => x !== h))}
                >
                  #{h} <X className="w-2.5 h-2.5" />
                </Badge>
              ))}
              <Input
                value={hashtagInput}
                onChange={e => setHashtagInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter") { e.preventDefault(); addHashtag(); }
                  if (e.key === " ") { e.preventDefault(); addHashtag(); }
                }}
                placeholder="Aggiungi hashtag..."
                className="h-7 w-32 text-xs bg-transparent border-0 shadow-none focus-visible:ring-0 px-1"
                data-testid="hashtag-input"
              />
            </div>
          </div>

          {/* Tags (Instagram/Facebook only) */}
          {showTags && (
            <div className="flex items-center gap-2">
              <AtSign className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="flex-1 flex flex-wrap items-center gap-1.5">
                {tags.map(t => (
                  <Badge
                    key={t}
                    variant="outline"
                    className="text-xs cursor-pointer hover:bg-destructive/10 hover:text-destructive transition-colors gap-1"
                    onClick={() => setTags(prev => prev.filter(x => x !== t))}
                  >
                    @{t} <X className="w-2.5 h-2.5" />
                  </Badge>
                ))}
                <Input
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter") { e.preventDefault(); addTag(); }
                    if (e.key === " ") { e.preventDefault(); addTag(); }
                  }}
                  placeholder="Tagga account..."
                  className="h-7 w-32 text-xs bg-transparent border-0 shadow-none focus-visible:ring-0 px-1"
                  data-testid="tag-input"
                />
              </div>
            </div>
          )}
        </div>

        {/* Schedule Row */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-muted-foreground" />
            <Input
              type="date"
              value={scheduledDate}
              onChange={e => setScheduledDate(e.target.value)}
              className="h-8 w-[150px] text-xs bg-muted/30 border-border/40"
              data-testid="schedule-date-input"
            />
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <Input
              type="time"
              value={publicationTime}
              onChange={e => setPublicationTime(e.target.value)}
              className="h-8 w-[120px] text-xs bg-muted/30 border-border/40"
              data-testid="schedule-time-input"
            />
          </div>
          {/* Link URL inline */}
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <Input
              value={contentUrl}
              onChange={e => setContentUrl(e.target.value)}
              placeholder="Link al contenuto (opzionale)"
              className="h-8 text-xs bg-muted/30 border-border/40"
            />
          </div>
        </div>

        {/* Advanced Options */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showAdvanced && "rotate-180")} />
          Opzioni avanzate
        </button>
        <AnimatePresence>
          {showAdvanced && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-3 pb-1">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <Music className="w-4 h-4 text-muted-foreground shrink-0" />
                  <Input
                    value={audio}
                    onChange={e => setAudio(e.target.value)}
                    placeholder="Audio / musica di tendenza"
                    className="h-8 text-xs bg-muted/30 border-border/40"
                  />
                </div>
                {showLocation && (
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
                    <Input
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                      placeholder="Luogo"
                      className="h-8 text-xs bg-muted/30 border-border/40"
                    />
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-border/30">
          <Button
            variant="ghost"
            size="sm"
            onClick={askAI}
            disabled={suggesting || !copy.trim()}
            className="gap-2 text-xs text-primary hover:text-primary"
            data-testid="ai-suggest-btn"
          >
            {suggesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            AI Suggerisci
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onCancel} className="text-xs">
              Annulla
            </Button>
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={!isValid || saving}
              className="gap-2 text-xs px-5"
              data-testid="save-post-btn"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              {editMode ? "Salva modifiche" : "Programma post"}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
