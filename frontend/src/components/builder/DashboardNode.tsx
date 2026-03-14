import { Handle, Position, NodeResizer } from "@xyflow/react";
import { BarChart3, Trash2, Users, Eye, Zap, Heart, TrendingUp, Play, UserPlus } from "lucide-react";
import { memo, useState } from "react";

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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const analytics = data.analytics;
  const periodLabel = data.period === "7d" ? "7 giorni" : "30 giorni";

  const isInstagram = data.platform === "instagram";
  const isTiktok = data.platform === "tiktok";

  // TikTok profile stats (from social-analytics response)
  const tiktokProfile = isTiktok ? analytics?.profile : null;
  const tiktokAggregates = isTiktok ? analytics?.aggregates : null;

  const followers = isInstagram 
    ? (analytics?.profile?.followers_count || analytics?.profile?.follower_count || 0)
    : (tiktokProfile?.follower_count || 0);
  
  const following = isInstagram
    ? (analytics?.profile?.follows_count || analytics?.profile?.following_count || 0)
    : (tiktokProfile?.following_count || 0);
  
  const tiktokLikesTotal = tiktokProfile?.likes_count || 0;

  // Instagram insights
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
  
  // Calculate engagement rate for TikTok
  const engagementRate = isTiktok && views > 0 
    ? ((likes + comments + shares) / views) * 100 
    : 0;

  const platformColor = isInstagram
    ? "from-pink-500 to-purple-600"
    : "from-pink-500 to-cyan-400";

  return (
    <div className="min-w-[220px] rounded-xl bg-card shadow-lg overflow-hidden">
      <NodeResizer minWidth={200} minHeight={100} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      {/* Header */}
      <div className={`bg-gradient-to-r ${platformColor} px-3 py-2 flex items-center justify-between`}>
        <div className="flex items-center gap-2">
          <BarChart3 className={`w-4 h-4 ${isInstagram ? "text-white" : "text-background"}`} />
          <span className={`text-xs font-semibold capitalize ${isInstagram ? "text-white" : "text-background"}`}>
            Dashboard {data.platform}
          </span>
          <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-medium ${isInstagram ? "bg-white/20 text-white" : "bg-background/20 text-background"}`}>
            {periodLabel}
          </span>
        </div>
        {confirmDelete ? (
          <div className="flex items-center gap-1 text-xs">
            <button onClick={() => data.onDelete(id)} className={`p-1 rounded hover:bg-white/20 font-semibold ${isInstagram ? "text-white" : "text-background"}`}>✓</button>
            <button onClick={() => setConfirmDelete(false)} className={`p-1 rounded hover:bg-white/20 ${isInstagram ? "text-white/70" : "text-background/70"}`}>✗</button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-white/20 transition-colors">
            <Trash2 className={`w-3 h-3 ${isInstagram ? "text-white/80" : "text-background/80"}`} />
          </button>
        )}
      </div>

      <div className="p-3 space-y-3">
        {/* Profile row */}
        {(data.username || data.displayName) && (
          <div className="flex items-center gap-2">
            {data.avatarUrl ? (
              <img src={data.avatarUrl} alt="" className="w-7 h-7 rounded-full object-cover border border-border" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <Users className="w-3 h-3 text-primary" />
              </div>
            )}
            <div className="min-w-0">
              {data.displayName && <p className="text-xs font-medium text-foreground truncate">{data.displayName}</p>}
              {data.username && <p className="text-[10px] text-muted-foreground truncate">@{data.username}</p>}
            </div>
          </div>
        )}

        {/* Stats grid */}
        {analytics ? (
          isTiktok ? (
            /* TikTok layout - like TikTok profile */
            <div className="space-y-2">
              {/* Main stats row - Seguiti | Follower | Mi piace */}
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                  <p className="text-sm font-bold text-foreground">{fmt(following)}</p>
                  <p className="text-[9px] text-muted-foreground">Seguiti</p>
                </div>
                <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                  <p className="text-sm font-bold text-foreground">{fmt(followers)}</p>
                  <p className="text-[9px] text-muted-foreground">Follower</p>
                </div>
                <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                  <p className="text-sm font-bold text-foreground">{fmt(tiktokLikesTotal)}</p>
                  <p className="text-[9px] text-muted-foreground">Mi piace</p>
                </div>
              </div>
              
              {/* Period stats */}
              <p className="text-[9px] font-medium text-muted-foreground uppercase tracking-wider">Ultimi {periodLabel}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {views > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                    <Play className="w-3 h-3 text-pink-500" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Views</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(views)}</p>
                    </div>
                  </div>
                )}
                {likes > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                    <Heart className="w-3 h-3 text-pink-500" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Like</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(likes)}</p>
                    </div>
                  </div>
                )}
                {comments > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                    <Zap className="w-3 h-3 text-pink-500" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Commenti</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(comments)}</p>
                    </div>
                  </div>
                )}
                {shares > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                    <TrendingUp className="w-3 h-3 text-pink-500" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Condivisioni</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(shares)}</p>
                    </div>
                  </div>
                )}
                {engagementRate > 0 && (
                  <div className="col-span-2 flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-gradient-to-r from-pink-500/10 to-cyan-400/10">
                    <TrendingUp className="w-3 h-3 text-pink-500" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Engagement Rate</p>
                      <p className="text-xs font-semibold text-foreground">{engagementRate.toFixed(2)}%</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Instagram layout */
            <div className="grid grid-cols-2 gap-1.5">
              {followers > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                  <Users className="w-3 h-3 text-primary" />
                  <div>
                    <p className="text-[9px] text-muted-foreground">Follower</p>
                    <p className="text-xs font-semibold text-foreground">{fmt(followers)}</p>
                  </div>
                </div>
              )}

              {reach > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                  <Eye className="w-3 h-3 text-primary" />
                  <div>
                    <p className="text-[9px] text-muted-foreground">Copertura</p>
                    <p className="text-xs font-semibold text-foreground">{fmt(reach)}</p>
                  </div>
                </div>
              )}

              {impressions > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                  <Eye className="w-3 h-3 text-muted-foreground" />
                  <div>
                    <p className="text-[9px] text-muted-foreground">Impression</p>
                    <p className="text-xs font-semibold text-foreground">{fmt(impressions)}</p>
                  </div>
                </div>
              )}

              {interactions > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                  <Zap className="w-3 h-3 text-primary" />
                  <div>
                    <p className="text-[9px] text-muted-foreground">Interazioni</p>
                    <p className="text-xs font-semibold text-foreground">{fmt(interactions)}</p>
                  </div>
                </div>
              )}

              {likes > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-muted/50">
                  <Heart className="w-3 h-3 text-primary" />
                  <div>
                    <p className="text-[9px] text-muted-foreground">Like</p>
                    <p className="text-xs font-semibold text-foreground">{fmt(likes)}</p>
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          <p className="text-[11px] text-muted-foreground text-center py-2">Nessun dato disponibile</p>
        )}
      </div>
    </div>
  );
}

export default memo(DashboardNode);
