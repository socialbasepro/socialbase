import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Heart, MessageCircle, Play, Share2, Trash2, ExternalLink, Instagram } from "lucide-react";
import { memo, useState } from "react";
import { cn } from "@/lib/utils";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" />
    </svg>
  );
}

function formatK(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString("it-IT");
}

type CompetitorVideoData = {
  url: string;
  platform: string;
  username: string;
  description?: string;
  cover_url?: string;
  likes: number;
  plays: number;
  engagement?: number;
  isGrouped?: boolean;
  onDelete: (id: string) => void;
};

function CompetitorVideoNode({ id, data, selected }: { id: string; selected?: boolean; data: CompetitorVideoData }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isTikTok = data.platform === "tiktok";

  return (
    <div className="w-[200px] rounded-xl bg-card shadow-lg overflow-hidden border border-border/50" data-testid={`competitor-video-node-${id}`}>
      <NodeResizer minWidth={160} minHeight={120} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      {/* Cover image */}
      <div className="relative aspect-[9/16] bg-muted/30 overflow-hidden">
        {data.cover_url && !imgFailed ? (
          <img src={data.cover_url} alt="" className="w-full h-full object-cover" onError={() => setImgFailed(true)} />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-muted/20 to-muted/60">
            <Play className="w-8 h-8 text-muted-foreground/30" />
          </div>
        )}
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />

        {/* Platform badge */}
        <div className={cn("absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold backdrop-blur-sm",
          isTikTok ? "bg-black/50 text-white" : "bg-black/50 text-pink-400"
        )}>
          {isTikTok ? <TikTokIcon className="w-2.5 h-2.5" /> : <Instagram className="w-2.5 h-2.5" />}
          {isTikTok ? "TikTok" : "IG"}
        </div>

        {/* Stats overlay at bottom */}
        <div className="absolute bottom-0 left-0 right-0 p-2">
          <p className="text-[10px] text-white/80 font-medium truncate mb-1">@{data.username}</p>
          <div className="flex items-center gap-2 text-[9px] text-white/90">
            {data.plays > 0 && (
              <span className="flex items-center gap-0.5">
                <Play className="w-2.5 h-2.5 fill-white" />{formatK(data.plays)}
              </span>
            )}
            <span className="flex items-center gap-0.5">
              <Heart className="w-2.5 h-2.5 text-rose-400 fill-rose-400" />{formatK(data.likes)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer with actions */}
      <div className="px-2 py-1.5 flex items-center justify-between">
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-muted transition-colors" data-testid={`video-link-${id}`}>
          <ExternalLink className="w-3 h-3 text-muted-foreground" />
        </a>
        {data.description && (
          <p className="text-[8px] text-muted-foreground truncate flex-1 mx-1" title={data.description}>
            {data.description.slice(0, 40)}
          </p>
        )}
        {confirmDelete ? (
          <div className="flex items-center gap-0.5 text-xs">
            <button onClick={() => data.onDelete(id)} className="p-0.5 rounded hover:bg-destructive/10 text-destructive font-semibold text-[10px]">Si</button>
            <button onClick={() => setConfirmDelete(false)} className="p-0.5 rounded hover:bg-muted text-muted-foreground text-[10px]">No</button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-destructive/10 transition-colors" data-testid={`delete-video-${id}`}>
            <Trash2 className="w-3 h-3 text-destructive/60" />
          </button>
        )}
      </div>
    </div>
  );
}

export default memo(CompetitorVideoNode);
