import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Instagram, Youtube, Music2, Trash2, UserCheck, Users, Eye, Zap, Heart, UserPlus, Play } from "lucide-react";
import { memo, useState } from "react";

const platformIcons: Record<string, React.ElementType> = {
  instagram: Instagram,
  youtube: Youtube,
  tiktok: Music2,
};

const platformColors: Record<string, { text: string; bg: string; border: string }> = {
  instagram: { text: "text-primary", bg: "bg-primary/10", border: "border-primary/30" },
  youtube: { text: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/30" },
  tiktok: { text: "text-pink-500", bg: "bg-pink-500/10", border: "border-pink-500/30" },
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const Icon = platformIcons[data.platform] || UserCheck;
  const colors = platformColors[data.platform] || { text: "text-muted-foreground", bg: "bg-muted", border: "border-border" };

  const analytics = data.analytics;
  const isTikTok = data.platform === "tiktok";
  
  // Handle both Instagram and TikTok follower counts
  const followers = isTikTok 
    ? analytics?.profile?.follower_count 
    : (analytics?.profile?.followers_count || analytics?.profile?.follower_count);
  
  // TikTok specific: following and likes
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

  // Instagram specific metrics
  const reach = analytics && !isTikTok ? getInsightValue("reach") : 0;
  const interactions = analytics && !isTikTok ? getInsightValue("total_interactions") : 0;
  const likes = analytics && !isTikTok ? (analytics.profile?.likes_count || getInsightValue("likes")) : 0;

  return (
    <div className="min-w-[180px] rounded-xl bg-card shadow-lg">
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2.5">
          <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium ${colors.bg} ${colors.text}`}>
            <UserCheck className="w-3 h-3" />
            Account
          </div>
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

        <div className="flex items-center gap-2.5">
          {data.avatarUrl ? (
            <img src={data.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover border-2 border-border" />
          ) : (
            <div className={`w-9 h-9 rounded-full flex items-center justify-center ${colors.bg}`}>
              <Icon className={`w-4 h-4 ${colors.text}`} />
            </div>
          )}
          <div className="min-w-0">
            {data.displayName && (
              <p className="text-sm font-medium text-foreground truncate">{data.displayName}</p>
            )}
            <p className="text-xs text-muted-foreground truncate">@{data.username}</p>
            <p className="text-[10px] text-muted-foreground/70 capitalize mt-0.5">{data.platform}</p>
          </div>
        </div>

        {analytics && (
          <div className="mt-3 pt-2.5 border-t border-border">
            <p className="text-[9px] font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              {isTikTok ? "Statistiche TikTok" : "Dashboard (28g)"}
            </p>
            
            {isTikTok ? (
              /* TikTok specific layout - exactly like TikTok profile */
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {following !== undefined && (
                  <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                    <p className="text-sm font-bold text-foreground">{fmt(following)}</p>
                    <p className="text-[9px] text-muted-foreground">Seguiti</p>
                  </div>
                )}
                {followers !== undefined && followers > 0 && (
                  <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                    <p className="text-sm font-bold text-foreground">{fmt(followers)}</p>
                    <p className="text-[9px] text-muted-foreground">Follower</p>
                  </div>
                )}
                {tiktokLikes !== undefined && tiktokLikes > 0 && (
                  <div className="flex flex-col items-center px-2 py-1.5 rounded-lg bg-pink-500/5">
                    <p className="text-sm font-bold text-foreground">{fmt(tiktokLikes)}</p>
                    <p className="text-[9px] text-muted-foreground">Mi piace</p>
                  </div>
                )}
                {tiktokViews > 0 && (
                  <div className="col-span-3 flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg bg-pink-500/5 mt-1">
                    <Play className="w-3 h-3 text-pink-500" />
                    <span className="text-xs font-semibold text-foreground">{fmt(tiktokViews)}</span>
                    <span className="text-[9px] text-muted-foreground">visualizzazioni</span>
                  </div>
                )}
              </div>
            ) : (
              /* Instagram layout */
              <div className="grid grid-cols-2 gap-1.5">
                {followers > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/50">
                    <Users className="w-3 h-3 text-primary" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Follower</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(followers)}</p>
                    </div>
                  </div>
                )}
                {reach > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/50">
                    <Eye className="w-3 h-3 text-primary" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Copertura</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(reach)}</p>
                    </div>
                  </div>
                )}
                {interactions > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/50">
                    <Zap className="w-3 h-3 text-primary" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Interazioni</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(interactions)}</p>
                    </div>
                  </div>
                )}
                {likes > 0 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-muted/50">
                    <Heart className="w-3 h-3 text-primary" />
                    <div>
                      <p className="text-[9px] text-muted-foreground">Like</p>
                      <p className="text-xs font-semibold text-foreground">{fmt(likes)}</p>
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
