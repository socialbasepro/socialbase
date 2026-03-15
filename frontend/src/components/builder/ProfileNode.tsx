import { Handle, Position, NodeResizer } from "@xyflow/react";
import { UserCircle, Trash2, ExternalLink, Pencil, Check, Loader2, BadgeCheck } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";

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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editUsername, setEditUsername] = useState(data.username);
  const [editPlatform, setEditPlatform] = useState(data.platform);
  const [preview, setPreview] = useState<ProfilePreview | null>(data.preview || null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const platformColors: Record<string, { text: string; bg: string; border: string; gradient: string }> = {
    instagram: { text: "text-primary", bg: "bg-primary/10", border: "border-primary/30", gradient: "from-pink-500 via-purple-500 to-orange-400" },
    youtube: { text: "text-destructive", bg: "bg-destructive/10", border: "border-destructive/30", gradient: "from-red-600 to-red-500" },
    tiktok: { text: "text-pink-500", bg: "bg-pink-500/10", border: "border-pink-500/30", gradient: "from-cyan-400 via-pink-500 to-pink-600" },
    other: { text: "text-muted-foreground", bg: "bg-muted", border: "border-border", gradient: "from-muted to-muted" },
  };

  const colors = platformColors[data.platform] || platformColors.other;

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
      // Use our backend API for profile preview (more reliable for TikTok)  
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const apiUrl = backendUrl ? `${backendUrl}/api/profile-preview` : '/api/profile-preview';
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, platform }),
      });
      
      if (response.ok) {
        const profileData = await response.json();
        
        // Map backend response to preview format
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
          
          // For TikTok, store likes separately (we'll display it)
          if (platform === 'tiktok' && profileData.likes) {
            (preview as any).likes = profileData.likes;
          }
          
          setPreview(preview);
          data.onUpdate?.(id, { preview });
        }
      } else {
        // Fallback: try Supabase edge function via proxy
        const { data: profileData, error } = await invokeSupabaseFunction("profile-preview", {
          username, platform,
        });
        
        if (!error && profileData) {
          if (profileData.avatar || profileData.followers || profileData.displayName) {
            setPreview(profileData);
            data.onUpdate?.(id, { preview: profileData });
          }
        }
      }
    } catch (err) {
      console.error("Profile preview fetch failed:", err);
      
      // Last resort fallback to proxy
      try {
        const { data: profileData, error } = await invokeSupabaseFunction("profile-preview", {
          username, platform,
        });
        
        if (!error && profileData) {
          if (profileData.avatar || profileData.followers || profileData.displayName) {
            setPreview(profileData);
            data.onUpdate?.(id, { preview: profileData });
          }
        }
      } catch {
        // Ignore fallback errors
      }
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

  const formatNumber = (num: string | null) => {
    if (!num) return null;
    return num;
  };

  const profileUrl = data.url || (
    data.platform === "instagram" ? `https://www.instagram.com/${data.username}/` :
    data.platform === "tiktok" ? `https://www.tiktok.com/@${data.username}` :
    data.platform === "youtube" ? `https://www.youtube.com/@${data.username}` : undefined
  );

  return (
    <div className="min-w-[200px] rounded-xl bg-card shadow-lg overflow-hidden">
      <NodeResizer minWidth={180} minHeight={100} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      {/* Gradient header */}
      <div className={`h-16 bg-gradient-to-r ${colors.gradient} relative`}>
        {/* Avatar */}
        <div className="absolute -bottom-8 left-1/2 -translate-x-1/2">
          <div className="w-16 h-16 rounded-full border-[3px] border-card overflow-hidden bg-muted">
            {preview?.avatar ? (
              <img src={preview.avatar} alt={data.username} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
            ) : loading ? (
              <div className="w-full h-full flex items-center justify-center">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <UserCircle className="w-8 h-8 text-muted-foreground" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Actions row */}
      <div className="flex items-center justify-between px-3 pt-1">
        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${colors.bg} ${colors.text}`}>
          <UserCircle className="w-2.5 h-2.5" />
          {data.platform.charAt(0).toUpperCase() + data.platform.slice(1)}
        </div>
        <div className="flex items-center gap-0.5">
          {!editing && (
            <>
              <button onClick={() => { setEditUsername(data.username); setEditPlatform(data.platform); setEditing(true); }} className="p-1 rounded hover:bg-muted transition-colors">
                <Pencil className="w-2.5 h-2.5 text-muted-foreground" />
              </button>
              {profileUrl && (
                <a href={profileUrl} target="_blank" rel="noopener noreferrer" className="p-1 rounded hover:bg-muted transition-colors">
                  <ExternalLink className="w-2.5 h-2.5 text-muted-foreground" />
                </a>
              )}
            </>
          )}
          {editing && (
            <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
              <Check className="w-2.5 h-2.5 text-primary" />
            </button>
          )}
          {confirmDelete ? (
            <div className="flex items-center gap-0.5 text-[10px]">
              <button onClick={() => data.onDelete(id)} className="p-1 rounded hover:bg-destructive/10 text-destructive font-semibold">✓</button>
              <button onClick={() => setConfirmDelete(false)} className="p-1 rounded hover:bg-muted text-muted-foreground">✗</button>
            </div>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
              <Trash2 className="w-2.5 h-2.5 text-destructive" />
            </button>
          )}
        </div>
      </div>

      {/* Profile info */}
      <div className="px-3 pt-6 pb-3">
        {editing ? (
          <div className="space-y-1.5">
            <div className="flex gap-1">
              {["instagram", "youtube", "tiktok"].map((p) => (
                <button
                  key={p}
                  onClick={() => setEditPlatform(p)}
                  className={`flex-1 py-1 rounded-lg text-[10px] font-medium capitalize transition-all ${
                    editPlatform === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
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
              className="w-full text-xs text-foreground bg-muted/50 rounded-lg px-2 py-1.5 border border-border focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="@username"
            />
          </div>
        ) : (
          <div onDoubleClick={() => { setEditUsername(data.username); setEditPlatform(data.platform); setEditing(true); }} className="cursor-pointer text-center">
            {/* Display name + verified */}
            <div className="flex items-center justify-center gap-1">
              <p className="text-sm font-semibold text-foreground truncate">
                {preview?.displayName || data.username}
              </p>
              {preview?.verified && <BadgeCheck className="w-3.5 h-3.5 text-primary shrink-0" />}
            </div>
            <p className="text-[10px] text-muted-foreground mt-0.5">@{data.username}</p>

            {/* Stats - TikTok layout: Seguiti | Follower | Mi piace (exactly like TikTok) */}
            {data.platform === "tiktok" && (preview?.followers || preview?.following || (preview as any)?.likes) && (
              <div className="flex items-center justify-center gap-4 mt-2.5 mb-2">
                {preview?.following && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber(preview.following)}</p>
                    <p className="text-[9px] text-muted-foreground">Seguiti</p>
                  </div>
                )}
                {preview?.followers && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber(preview.followers)}</p>
                    <p className="text-[9px] text-muted-foreground">Follower</p>
                  </div>
                )}
                {(preview as any)?.likes && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber((preview as any).likes)}</p>
                    <p className="text-[9px] text-muted-foreground">Mi piace</p>
                  </div>
                )}
              </div>
            )}

            {/* Stats - Instagram/YouTube layout: Posts | Followers | Following */}
            {data.platform !== "tiktok" && (preview?.followers || preview?.following || preview?.posts) && (
              <div className="flex items-center justify-center gap-4 mt-2.5 mb-2">
                {preview?.posts && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber(preview.posts)}</p>
                    <p className="text-[9px] text-muted-foreground">Posts</p>
                  </div>
                )}
                {preview?.followers && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber(preview.followers)}</p>
                    <p className="text-[9px] text-muted-foreground">Followers</p>
                  </div>
                )}
                {preview?.following && (
                  <div className="text-center">
                    <p className="text-xs font-bold text-foreground">{formatNumber(preview.following)}</p>
                    <p className="text-[9px] text-muted-foreground">Following</p>
                  </div>
                )}
              </div>
            )}

            {/* Bio */}
            {preview?.bio && (
              <p className="text-[10px] text-muted-foreground line-clamp-3 mt-1.5 text-left leading-relaxed">{preview.bio}</p>
            )}

            {/* Loading state */}
            {loading && !preview && (
              <div className="flex items-center justify-center gap-1.5 mt-2 text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span className="text-[10px]">Caricamento...</span>
              </div>
            )}
            {!loading && !preview?.followers && !preview?.bio && (
              <p className="text-[10px] text-muted-foreground/60 mt-2 text-center italic">Connetti l'account per vedere i dati reali</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ProfileNode);
