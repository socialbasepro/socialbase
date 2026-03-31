import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Instagram, Youtube, Music2, UserCheck, Users, Eye, Zap, Heart, Play } from "lucide-react";
import { memo } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

const platformIcons: Record<string, React.ElementType> = {
  instagram: Instagram,
  youtube: Youtube,
  tiktok: Music2,
};

interface AccountNodeData {
  username: string;
  displayName?: string;
  platform: string;
  avatarUrl?: string;
  analytics?: any;
  isGrouped?: boolean;
  onDelete: (id: string) => void;
}

const fmt = (n: number) => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
};

function AccountNode({ id, data, selected }: { id: string; selected?: boolean; data: AccountNodeData }) {
  const Icon = platformIcons[data.platform] || UserCheck;
  const isTikTok = data.platform === "tiktok";
  const analytics = data.analytics;

  const followers = isTikTok 
    ? analytics?.profile?.follower_count 
    : (analytics?.profile?.followers_count || analytics?.profile?.follower_count);
  
  const following = isTikTok ? analytics?.profile?.following_count : 0;
  const tiktokLikes = isTikTok ? analytics?.profile?.likes_count : 0;
  const tiktokViews = isTikTok ? analytics?.aggregates?.totalViews : 0;

  const getInsightValue = (name: string) => {
    const metric = analytics?.insights?.find((m: any) => m.name === name);
    if (!metric) return 0;
    if (metric.total_value?.value !== undefined) return metric.total_value.value;
    if (metric.values) return metric.values.reduce((sum: number, v: any) => sum + (v.value || 0), 0);
    return 0;
  };

  const reach = analytics && !isTikTok ? getInsightValue("reach") : 0;
  const interactions = analytics && !isTikTok ? getInsightValue("total_interactions") : 0;
  const likes = analytics && !isTikTok ? (analytics.profile?.likes_count || getInsightValue("likes")) : 0;

  return (
    <div className={`min-w-[180px] builder-node ${selected ? "selected" : ""}`} data-testid={`account-node-${id}`}>
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      <div className="builder-node-header px-3 py-2 rounded-t-[11px] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <UserCheck className="w-3 h-3 text-emerald-400/70" />
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">Account</span>
        </div>
        <NodeDeleteButton id={id} onDelete={data.onDelete} />
      </div>

      <div className="p-3">
        <div className="flex items-center gap-2.5">
          {data.avatarUrl ? (
            <img src={data.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover border border-white/10" />
          ) : (
            <div className="w-9 h-9 rounded-full flex items-center justify-center bg-white/5">
              <Icon className="w-4 h-4 text-white/30" />
            </div>
          )}
          <div className="min-w-0">
            {data.displayName && (
              <p className="text-sm font-medium text-white/85 truncate">{data.displayName}</p>
            )}
            <p className="text-xs text-white/40 truncate">@{data.username}</p>
            <p className="text-[10px] text-white/25 capitalize mt-0.5">{data.platform}</p>
          </div>
        </div>

        {analytics && (
          <div className="mt-3 pt-2.5 border-t border-white/5">
            <p className="text-[9px] font-medium text-white/30 uppercase tracking-wider mb-1.5">
              {isTikTok ? "Statistiche TikTok" : "Dashboard (28g)"}
            </p>
            
            {isTikTok ? (
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {following !== undefined && (
                  <div className="builder-stat flex flex-col items-center">
                    <p className="text-sm font-bold text-white/80">{fmt(following)}</p>
                    <p className="text-[9px] text-white/30">Seguiti</p>
                  </div>
                )}
                {followers !== undefined && followers > 0 && (
                  <div className="builder-stat flex flex-col items-center">
                    <p className="text-sm font-bold text-white/80">{fmt(followers)}</p>
                    <p className="text-[9px] text-white/30">Follower</p>
                  </div>
                )}
                {tiktokLikes !== undefined && tiktokLikes > 0 && (
                  <div className="builder-stat flex flex-col items-center">
                    <p className="text-sm font-bold text-white/80">{fmt(tiktokLikes)}</p>
                    <p className="text-[9px] text-white/30">Mi piace</p>
                  </div>
                )}
                {tiktokViews > 0 && (
                  <div className="col-span-3 flex items-center justify-center gap-1.5 builder-stat mt-1">
                    <Play className="w-3 h-3 text-cyan-400/60" />
                    <span className="text-xs font-semibold text-white/80">{fmt(tiktokViews)}</span>
                    <span className="text-[9px] text-white/30">views</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {followers > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Users className="w-3 h-3 text-primary/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Follower</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(followers)}</p>
                    </div>
                  </div>
                )}
                {reach > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Eye className="w-3 h-3 text-primary/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Copertura</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(reach)}</p>
                    </div>
                  </div>
                )}
                {interactions > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Zap className="w-3 h-3 text-primary/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Interazioni</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(interactions)}</p>
                    </div>
                  </div>
                )}
                {likes > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Heart className="w-3 h-3 text-primary/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Like</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(likes)}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(AccountNode);
