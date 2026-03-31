import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Heart, Play, ExternalLink, Instagram } from "lucide-react";
import { memo, useState } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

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
  const isTikTok = data.platform === "tiktok";

  return (
    <div className={`w-[200px] builder-node overflow-hidden ${selected ? "selected" : ""}`} data-testid={`competitor-video-node-${id}`}>
      <NodeResizer minWidth={160} minHeight={120} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      {/* Cover image */}
      <div className="relative aspect-[9/16] bg-black/30 overflow-hidden">
        {data.cover_url && !imgFailed ? (
          <img src={data.cover_url} alt="" className="w-full h-full object-cover opacity-80" onError={() => setImgFailed(true)} />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-white/3 to-white/8">
            <Play className="w-8 h-8 text-white/15" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d] via-transparent to-transparent" />

        {/* Platform badge */}
        <div className="absolute top-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold backdrop-blur-md bg-black/40 border border-white/8 text-white/70">
          {isTikTok ? <TikTokIcon className="w-2.5 h-2.5" /> : <Instagram className="w-2.5 h-2.5" />}
          {isTikTok ? "TikTok" : "IG"}
        </div>

        {/* Stats overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-2">
          <p className="text-[10px] text-white/60 font-medium truncate mb-1">@{data.username}</p>
          <div className="flex items-center gap-2 text-[9px] text-white/70">
            {data.plays > 0 && (
              <span className="flex items-center gap-0.5">
                <Play className="w-2.5 h-2.5 fill-white/70" />{formatK(data.plays)}
              </span>
            )}
            <span className="flex items-center gap-0.5">
              <Heart className="w-2.5 h-2.5 text-rose-400/80 fill-rose-400/80" />{formatK(data.likes)}
            </span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-2 py-1.5 flex items-center justify-between">
        <a href={data.url} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-white/5 transition-colors" data-testid={`video-link-${id}`}>
          <ExternalLink className="w-3 h-3 text-white/30" />
        </a>
        {data.description && (
          <p className="text-[8px] text-white/25 truncate flex-1 mx-1" title={data.description}>
            {data.description.slice(0, 40)}
          </p>
        )}
        <NodeDeleteButton id={id} onDelete={data.onDelete} size="sm" />
      </div>
    </div>
  );
}

export default memo(CompetitorVideoNode);
