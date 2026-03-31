import { Handle, Position, NodeResizer } from "@xyflow/react";
import { ExternalLink, Pencil, Check, Loader2, BadgeCheck, Instagram, Youtube, UserCircle } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction, callBackendApi } from "@/lib/supabaseProxy";
import { NodeDeleteButton } from "./NodeDeleteButton";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.69a8.24 8.24 0 0 0 4.76 1.51v-3.5a4.85 4.85 0 0 1-1-.01z" />
    </svg>
  );
}

const platformIcons: Record<string, React.FC<{ className?: string }>> = {
  instagram: Instagram,
  youtube: Youtube,
  tiktok: TikTokIcon,
};

type ProfilePreview = {
  avatar: string | null;
  displayName: string | null;
  bio: string | null;
  followers: string | null;
  following: string | null;
  posts: string | null;
  likes?: string | null;
  verified: boolean;
};

function ProfileNode({ id, data, selected }: { id: string; selected?: boolean; data: { username: string; platform: string; url?: string; preview?: ProfilePreview; isGrouped?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState(data.username);
  const [editPlatform, setEditPlatform] = useState(data.platform);
  const [preview, setPreview] = useState<ProfilePreview | null>(data.preview || null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const platformAccents: Record<string, { color: string; gradient: string }> = {
    instagram: { color: "text-pink-400", gradient: "from-pink-500/30 via-purple-500/20 to-orange-400/10" },
    youtube: { color: "text-red-400", gradient: "from-red-600/30 to-red-500/10" },
    tiktok: { color: "text-cyan-400", gradient: "from-cyan-400/20 via-pink-500/15 to-pink-600/10" },
    other: { color: "text-white/40", gradient: "from-white/5 to-white/2" },
  };

  const accent = platformAccents[data.platform] || platformAccents.other;

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  useEffect(() => {
    if (!data.preview && data.username && data.username !== "username" && !loading) {
      fetchProfile(data.username, data.platform);
    }
  }, []);

  const fetchProfile = async (username: string, platform: string) => {
    if (!username || username === "username") return;
    setLoading(true);
    try {
      const profileData = await callBackendApi<any>("/api/profile-preview", { username, platform });
      if (profileData.avatar || profileData.followers || profileData.displayName) {
        const preview: ProfilePreview = {
          avatar: profileData.avatar || null,
          displayName: profileData.displayName || null,
          bio: profileData.bio || null,
          followers: profileData.followers || null,
          following: profileData.following || null,
          posts: profileData.posts || null,
          verified: profileData.verified || false,
        };
        if (platform === 'tiktok' && profileData.likes) {
          (preview as any).likes = profileData.likes;
        }
        setPreview(preview);
        data.onUpdate?.(id, { preview });
      }
    } catch (err) {
      console.error("Profile preview fetch failed:", err);
      try {
        const { data: profileData, error } = await invokeSupabaseFunction("profile-preview", { username, platform });
        if (!error && profileData) {
          if (profileData.avatar || profileData.followers || profileData.displayName) {
            setPreview(profileData);
            data.onUpdate?.(id, { preview: profileData });
          }
        }
      } catch { /* Ignore fallback errors */ }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = () => {
    if (editUsername.trim()) {
      const cleanUsername = editUsername.trim().replace(/^@/, "");
      data.onUpdate?.(id, { username: cleanUsername, platform: editPlatform, preview: null });
      setPreview(null);
      setTimeout(() => fetchProfile(cleanUsername, editPlatform), 100);
    }
    setEditing(false);
  };

  const formatNumber = (num: string | null) => num;

  const profileUrl = data.url || (
    data.platform === "instagram" ? `https://www.instagram.com/${data.username}/` :
    data.platform === "tiktok" ? `https://www.tiktok.com/@${data.username}` :
    data.platform === "youtube" ? `https://www.youtube.com/@${data.username}` : undefined
  );

  return (
    <div className={`min-w-[200px] builder-node overflow-hidden ${selected ? "selected" : ""}`} data-testid={`profile-node-${id}`}>
      <NodeResizer minWidth={180} minHeight={100} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      {/* Gradient header */}
      <div className={`h-12 bg-gradient-to-r ${accent.gradient} relative`}>
        <div className="absolute -bottom-5 left-3">
          <div className="w-10 h-10 rounded-full border-2 border-[#121212] overflow-hidden bg-white/5">
            {preview?.avatar ? (
              <img src={preview.avatar} alt={data.username} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
            ) : loading ? (
              <div className="w-full h-full flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin text-white/20" />
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UserCircle className="w-7 h-7 text-white/20" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions row */}
      <div className="flex items-center justify-between px-3 pt-2 pb-0">
        <div className="pl-12">
          <div className={`flex items-center gap-1 builder-badge ${accent.color}`}>
            {(() => {
              const PIcon = platformIcons[data.platform];
              return PIcon ? <PIcon className="w-3 h-3" /> : <UserCircle className="w-2.5 h-2.5" />;
            })()}
            {data.platform.charAt(0).toUpperCase() + data.platform.slice(1)}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {!editing && (
            <>
              <button onClick={() => { setEditUsername(data.username); setEditPlatform(data.platform); setEditing(true); }} className="p-1 rounded hover:bg-white/5 transition-colors">
                <Pencil className="w-2.5 h-2.5 text-white/30" />
              </button>
              {profileUrl && (
                <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-white/5 transition-colors">
                  <ExternalLink className="w-2.5 h-2.5 text-white/30" />
                </a>
              )}
            </>
          )}
          {editing && (
            <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
              <Check className="w-2.5 h-2.5 text-primary" />
            </button>
          )}
          <NodeDeleteButton id={id} onDelete={data.onDelete} size="sm" />
        </div>
      </div>

      {/* Profile info */}
      <div className="px-3 pt-3 pb-3">
        {editing ? (
          <div className="space-y-1.5">
            <div className="flex gap-1">
              {["instagram", "youtube", "tiktok"].map((p) => (
                <button
                  key={p}
                  onClick={() => setEditPlatform(p)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-medium capitalize transition-all ${
                    editPlatform === p ? "bg-primary/20 text-primary border border-primary/30" : "bg-white/4 text-white/40 border border-white/5"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              ref={inputRef}
              value={editUsername}
              onChange={(e) => setEditUsername(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
              className="w-full text-xs text-white/80 bg-white/4 rounded-lg px-2 py-1.5 border border-white/8 focus:outline-none focus:ring-1 focus:ring-primary/50"
              placeholder="@username"
            />
          </div>
        ) : (
          <div onDoubleClick={() => { setEditUsername(data.username); setEditPlatform(data.platform); setEditing(true); }} className="cursor-pointer text-center">
            <div className="flex items-center justify-center gap-1">
              <p className="text-sm font-semibold text-white/85 truncate">
                {preview?.displayName || data.username}
              </p>
              {preview?.verified && <BadgeCheck className="w-3.5 h-3.5 text-primary shrink-0" />}
            </div>
            <p className="text-[10px] text-white/35 mt-0.5">@{data.username}</p>

            {data.platform === "tiktok" && (preview?.followers || preview?.following || (preview as any)?.likes) && (
              <div className="flex items-center justify-center gap-4 mt-2.5 mb-2">
                {preview?.following && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber(preview.following)}</p>
                    <p className="text-[9px] text-white/30">Seguiti</p>
                  </div>
                )}
                {preview?.followers && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber(preview.followers)}</p>
                    <p className="text-[9px] text-white/30">Follower</p>
                  </div>
                )}
                {(preview as any)?.likes && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber((preview as any).likes)}</p>
                    <p className="text-[9px] text-white/30">Mi piace</p>
                  </div>
                )}
              </div>
            )}

            {data.platform !== "tiktok" && (preview?.followers || preview?.following || preview?.posts) && (
              <div className="flex items-center justify-center gap-4 mt-2.5 mb-2">
                {preview?.posts && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber(preview.posts)}</p>
                    <p className="text-[9px] text-white/30">Posts</p>
                  </div>
                )}
                {preview?.followers && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber(preview.followers)}</p>
                    <p className="text-[9px] text-white/30">Followers</p>
                  </div>
                )}
                {preview?.following && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-white/80">{formatNumber(preview.following)}</p>
                    <p className="text-[9px] text-white/30">Following</p>
                  </div>
                )}
              </div>
            )}

            {preview?.bio && (
              <p className="text-[10px] text-white/35 line-clamp-3 mt-1.5 text-left leading-relaxed">{preview.bio}</p>
            )}

            {loading && !preview && (
              <div className="flex items-center justify-center gap-1.5 mt-2 text-white/30">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="text-[10px]">Caricamento...</span>
              </div>
            )}
            {!loading && !preview?.followers && !preview?.bio && (
              <p className="text-[10px] text-white/20 mt-2 text-center italic">Connetti l'account per vedere i dati reali</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ProfileNode);
