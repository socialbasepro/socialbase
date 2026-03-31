import { Handle, Position, NodeResizer } from "@xyflow/react";
import { BarChart3, Users, Eye, Zap, Heart, TrendingUp, Play } from "lucide-react";
import { memo } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

interface DashboardNodeData {
  platform: string;
  period: string;
  analytics: any;
  username?: string;
  displayName?: string;
  avatarUrl?: string;
  isGrouped?: boolean;
  onDelete: (id: string) => void;
}

const fmt = (n: number) => {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
};

function DashboardNode({ id, data, selected }: { id: string; selected?: boolean; data: DashboardNodeData }) {
  const analytics = data.analytics;
  const periodLabel = data.period === "7d" ? "7 giorni" : "30 giorni";

  const isInstagram = data.platform === "instagram";
  const isTiktok = data.platform === "tiktok";

  const tiktokProfile = isTiktok ? analytics?.profile : null;
  const tiktokAggregates = isTiktok ? analytics?.aggregates : null;

  const followers = isInstagram 
    ? (analytics?.profile?.followers_count || analytics?.profile?.follower_count || 0)
    : (tiktokProfile?.follower_count || 0);
  
  const following = isInstagram
    ? (analytics?.profile?.follows_count || analytics?.profile?.following_count || 0)
    : (tiktokProfile?.following_count || 0);
  
  const tiktokLikesTotal = tiktokProfile?.likes_count || 0;

  const getInsightValue = (name: string) => {
    const metric = analytics?.insights?.find((m: any) => m.name === name);
    if (!metric) return 0;
    if (metric.total_value?.value !== undefined) return metric.total_value.value;
    if (metric.values) return metric.values.reduce((sum: number, v: any) => sum + (v.value || 0), 0);
    return 0;
  };

  const reach = isInstagram ? getInsightValue("reach") : 0;
  const impressions = isInstagram ? getInsightValue("impressions") : 0;
  const interactions = isInstagram ? getInsightValue("total_interactions") : 0;
  const likes = isInstagram ? getInsightValue("likes") : (tiktokAggregates?.totalLikes || 0);
  const views = tiktokAggregates?.totalViews || 0;
  const comments = tiktokAggregates?.totalComments || 0;
  const shares = tiktokAggregates?.totalShares || 0;
  
  const engagementRate = isTiktok && views > 0 
    ? ((likes + comments + shares) / views) * 100 
    : 0;

  return (
    <div className={`min-w-[220px] builder-node overflow-hidden ${selected ? "selected" : ""}`} data-testid={`dashboard-node-${id}`}>
      <NodeResizer minWidth={200} minHeight={100} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      {/* Header */}
      <div className="builder-node-header rounded-t-[11px] px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-3.5 h-3.5 text-blue-400/70" />
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">
            Dashboard {data.platform}
          </span>
          <span className="builder-badge !text-[8px]">
            {periodLabel}
          </span>
        </div>
        <NodeDeleteButton id={id} onDelete={data.onDelete} />
      </div>

      <div className="p-3 space-y-3">
        {/* Profile row */}
        {(data.username || data.displayName) && (
          <div className="flex items-center gap-2">
            {data.avatarUrl ? (
              <img src={data.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover border border-white/10" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center">
                <Users className="w-3 h-3 text-white/30" />
              </div>
            )}
            <div className="min-w-0">
              {data.displayName && <p className="text-xs font-medium text-white/80 truncate">{data.displayName}</p>}
              {data.username && <p className="text-[10px] text-white/35 truncate">@{data.username}</p>}
            </div>
          </div>
        )}

        {analytics ? (
          isTiktok ? (
            <div className="space-y-2">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="builder-stat flex flex-col items-center">
                  <p className="text-sm font-bold text-white/80">{fmt(following)}</p>
                  <p className="text-[9px] text-white/30">Seguiti</p>
                </div>
                <div className="builder-stat flex flex-col items-center">
                  <p className="text-sm font-bold text-white/80">{fmt(followers)}</p>
                  <p className="text-[9px] text-white/30">Follower</p>
                </div>
                <div className="builder-stat flex flex-col items-center">
                  <p className="text-sm font-bold text-white/80">{fmt(tiktokLikesTotal)}</p>
                  <p className="text-[9px] text-white/30">Mi piace</p>
                </div>
              </div>
              
              <p className="text-[9px] font-medium text-white/25 uppercase tracking-wider">Ultimi {periodLabel}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {views > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Play className="w-3 h-3 text-cyan-400/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Views</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(views)}</p>
                    </div>
                  </div>
                )}
                {likes > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Heart className="w-3 h-3 text-pink-400/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Like</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(likes)}</p>
                    </div>
                  </div>
                )}
                {comments > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <Zap className="w-3 h-3 text-amber-400/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Commenti</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(comments)}</p>
                    </div>
                  </div>
                )}
                {shares > 0 && (
                  <div className="flex items-center gap-1.5 builder-stat">
                    <TrendingUp className="w-3 h-3 text-emerald-400/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Condivisioni</p>
                      <p className="text-xs font-semibold text-white/80">{fmt(shares)}</p>
                    </div>
                  </div>
                )}
                {engagementRate > 0 && (
                  <div className="col-span-2 flex items-center gap-1.5 builder-stat">
                    <TrendingUp className="w-3 h-3 text-primary/60" />
                    <div>
                      <p className="text-[9px] text-white/30">Engagement Rate</p>
                      <p className="text-xs font-semibold text-white/80">{engagementRate.toFixed(2)}%</p>
                    </div>
                  </div>
                )}
              </div>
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
              {impressions > 0 && (
                <div className="flex items-center gap-1.5 builder-stat">
                  <Eye className="w-3 h-3 text-white/20" />
                  <div>
                    <p className="text-[9px] text-white/30">Impression</p>
                    <p className="text-xs font-semibold text-white/80">{fmt(impressions)}</p>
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
          )
        ) : (
          <p className="text-[11px] text-white/25 text-center py-2">Nessun dato disponibile</p>
        )}
      </div>
    </div>
  );
}

export default memo(DashboardNode);
