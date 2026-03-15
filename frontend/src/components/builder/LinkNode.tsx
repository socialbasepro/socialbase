import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Youtube, Instagram, Music2, Link2, Trash2, ExternalLink, Pencil, Check, Loader2 } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";

const platformConfig = {
  youtube: { icon: Youtube, label: "YouTube", color: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/30" },
  instagram: { icon: Instagram, label: "Instagram", color: "text-primary", bg: "bg-primary/10", border: "border-primary/30" },
  tiktok: { icon: Music2, label: "TikTok", color: "text-foreground", bg: "bg-foreground/10", border: "border-foreground/30" },
  other: { icon: Link2, label: "Link", color: "text-muted-foreground", bg: "bg-muted", border: "border-border" },
};

type PreviewData = {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
};

function LinkNode({ id, data, selected }: { id: string; selected?: boolean; data: { url: string; platform: string; preview?: PreviewData; isGrouped?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editUrl, setEditUrl] = useState(data.url);
  const [preview, setPreview] = useState<PreviewData | null>(data.preview || null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const config = platformConfig[data.platform as keyof typeof platformConfig] || platformConfig.other;
  const Icon = config.icon;

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  // Fetch preview on mount if not already loaded
  useEffect(() => {
    if (!data.preview && data.url && data.url !== "https://" && !loadingPreview) {
      fetchPreview(data.url);
    }
  }, []);

  const fetchPreview = async (url: string) => {
    if (!url || url === "https://") return;
    setLoadingPreview(true);
    try {
      const { data: previewData, error } = await invokeSupabaseFunction("link-preview", { url });
      if (!error && previewData && (previewData.title || previewData.image)) {
        setPreview(previewData);
        data.onUpdate?.(id, { preview: previewData });
      }
    } catch (err) {
      console.error("Link preview fetch failed:", err);
    } finally {
      setLoadingPreview(false);
    }
  };

  const detectPlatform = (url: string) => {
    if (/youtube\.com|youtu\.be/i.test(url)) return "youtube";
    if (/instagram\.com/i.test(url)) return "instagram";
    if (/tiktok\.com/i.test(url)) return "tiktok";
    return "other";
  };

  const handleSave = () => {
    if (editUrl.trim()) {
      const newPlatform = detectPlatform(editUrl.trim());
      data.onUpdate?.(id, { url: editUrl.trim(), platform: newPlatform, preview: null });
      setPreview(null);
      setTimeout(() => fetchPreview(editUrl.trim()), 100);
    }
    setEditing(false);
  };

  return (
    <div className="min-w-[200px] rounded-xl bg-card shadow-lg overflow-hidden">
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      {/* Preview image */}
      {preview?.image && !editing && (
        <div className="w-full aspect-[9/16] bg-muted relative overflow-hidden max-h-[400px]">
          <img
            src={preview.image}
            alt={preview.title || ""}
            className="w-full h-full object-cover"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card/80 to-transparent" />
        </div>
      )}

      {loadingPreview && !preview && (
        <div className="w-full h-[80px] bg-muted/50 flex items-center justify-center">
          <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
        </div>
      )}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            {preview?.favicon && (
              <img src={preview.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" onError={(e) => (e.currentTarget.style.display = "none")} />
            )}
            <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${config.bg} ${config.color}`}>
              <Icon className="w-3 h-3" />
              {preview?.siteName || config.label}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <>
                <button onClick={() => { setEditUrl(data.url); setEditing(true); }} className="p-1 rounded hover:bg-muted transition-colors">
                  <Pencil className="w-3 h-3 text-muted-foreground" />
                </button>
                <a href={data.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-muted transition-colors">
                  <ExternalLink className="w-3 h-3 text-muted-foreground" />
                </a>
              </>
            )}
            {editing && (
              <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
                <Check className="w-3 h-3 text-primary" />
              </button>
            )}
            {confirmDelete ? (
              <div className="flex items-center gap-1 text-xs">
                <span className="text-destructive font-medium">Sicuro/a?</span>
                <button onClick={() => data.onDelete(id)} className="p-1 rounded hover:bg-destructive/10 text-destructive font-semibold">✓</button>
                <button onClick={() => setConfirmDelete(false)} className="p-1 rounded hover:bg-muted text-muted-foreground">✗</button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
                <Trash2 className="w-3 h-3 text-destructive" />
              </button>
            )}
          </div>
        </div>

        {editing ? (
          <input
            ref={inputRef}
            value={editUrl}
            onChange={(e) => setEditUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
            className="w-full text-xs text-foreground bg-muted/50 rounded-lg px-2 py-1.5 border border-border focus:outline-none focus:ring-1 focus:ring-primary"
          />
        ) : (
          <div className="cursor-pointer" onDoubleClick={() => { setEditUrl(data.url); setEditing(true); }}>
            {preview?.title && (
              <p className="text-xs font-medium text-foreground line-clamp-2 mb-1">{preview.title}</p>
            )}
            {preview?.description && (
              <p className="text-[10px] text-muted-foreground line-clamp-2 mb-1">{preview.description}</p>
            )}
            <p className="text-[10px] text-muted-foreground/60 truncate">{data.url}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(LinkNode);
