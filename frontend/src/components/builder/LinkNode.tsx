import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Youtube, Instagram, Music2, Link2, ExternalLink, Pencil, Check, Loader2 } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { NodeDeleteButton } from "./NodeDeleteButton";

const platformConfig = {
  youtube: { icon: Youtube, label: "YouTube", color: "text-red-400" },
  instagram: { icon: Instagram, label: "Instagram", color: "text-pink-400" },
  tiktok: { icon: Music2, label: "TikTok", color: "text-cyan-400" },
  other: { icon: Link2, label: "Link", color: "text-white/40" },
};

type PreviewData = {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
};

function LinkNode({ id, data, selected }: { id: string; selected?: boolean; data: { url: string; platform: string; preview?: PreviewData; isGrouped?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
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
    <div className={`min-w-[200px] builder-node overflow-hidden ${selected ? "selected" : ""}`} data-testid={`link-node-${id}`}>
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      {/* Preview image */}
      {preview?.image && !editing && (
        <div className="w-full aspect-[9/16] bg-black/30 relative overflow-hidden max-h-[400px]">
          <img
            src={preview.image}
            alt={preview.title || ""}
            className="w-full h-full object-cover opacity-80"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121212] via-transparent to-transparent" />
        </div>
      )}

      {loadingPreview && !preview && (
        <div className="w-full h-[80px] bg-white/3 flex items-center justify-center">
          <Loader2 className="w-4 h-4 animate-spin text-white/20" />
        </div>
      )}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            {preview?.favicon && (
              <img src={preview.favicon} alt="" className="w-3.5 h-3.5 rounded-sm" onError={(e) => (e.currentTarget.style.display = "none")} />
            )}
            <div className={`flex items-center gap-1 builder-badge ${config.color}`}>
              <Icon className="w-3 h-3" />
              {preview?.siteName || config.label}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <>
                <button onClick={() => { setEditUrl(data.url); setEditing(true); }} className="p-1 rounded hover:bg-white/5 transition-colors">
                  <Pencil className="w-3 h-3 text-white/30" />
                </button>
                <a href={data.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-white/5 transition-colors">
                  <ExternalLink className="w-3 h-3 text-white/30" />
                </a>
              </>
            )}
            {editing && (
              <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
                <Check className="w-3 h-3 text-primary" />
              </button>
            )}
            <NodeDeleteButton id={id} onDelete={data.onDelete} />
          </div>
        </div>

        {editing ? (
          <input
            ref={inputRef}
            value={editUrl}
            onChange={(e) => setEditUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
            className="w-full text-xs text-white/80 bg-white/4 rounded-lg px-2 py-1.5 border border-white/8 focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        ) : (
          <div className="cursor-pointer" onDoubleClick={() => { setEditUrl(data.url); setEditing(true); }}>
            {preview?.title && (
              <p className="text-xs font-medium text-white/80 line-clamp-2 mb-1">{preview.title}</p>
            )}
            {preview?.description && (
              <p className="text-[10px] text-white/35 line-clamp-2 mb-1">{preview.description}</p>
            )}
            <p className="text-[10px] text-white/20 truncate">{data.url}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(LinkNode);
