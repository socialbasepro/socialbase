import { useState, useCallback, useRef, useEffect, DragEvent } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  Panel,
  BackgroundVariant,
  useReactFlow,
  ReactFlowProvider,
  SelectionMode,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Link2,
  MessageSquare,
  Sparkles,
  ArrowRight,
  X,
  UserCircle,
  UserCheck,
  FolderOpen,
  Loader2,
  Image,
  Upload,
  BarChart3,
  Box,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction, getStreamUrl, getAuthHeaders } from "@/lib/supabaseProxy";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { deductCredits } from "@/lib/deductCredits";
import { useLanguage } from "@/i18n/LanguageContext";
import LinkNode from "@/components/builder/LinkNode";
import TextNode from "@/components/builder/TextNode";
import ProfileNode from "@/components/builder/ProfileNode";
import AccountNode from "@/components/builder/AccountNode";
import BrandProjectNode from "@/components/builder/BrandProjectNode";
import ImageNode from "@/components/builder/ImageNode";
import DashboardNode from "@/components/builder/DashboardNode";
import GroupNode from "@/components/builder/GroupNode";
import CompetitorVideoNode from "@/components/builder/CompetitorVideoNode";
import AiChatPanel from "@/components/builder/AiChatPanel";

const nodeTypes = {
  linkNode: LinkNode,
  textNode: TextNode,
  profileNode: ProfileNode,
  accountNode: AccountNode,
  brandProjectNode: BrandProjectNode,
  imageNode: ImageNode,
  dashboardNode: DashboardNode,
  groupNode: GroupNode,
  competitorVideoNode: CompetitorVideoNode,
};

const getId = () => `node_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

// Ensure parent (group) nodes appear before their children in the array
function sortNodesForParenting(nodes: Node[]): Node[] {
  const groups: Node[] = [];
  const children: Node[] = [];
  const others: Node[] = [];
  for (const n of nodes) {
    if (n.type === "groupNode") groups.push(n);
    else if (n.parentId) children.push(n);
    else others.push(n);
  }
  return [...groups, ...others, ...children];
}

type ChatMessage = { role: "user" | "assistant"; content: string };

const toolDefs = [
  { id: "account", labelKey: "builder.account" as const, icon: UserCheck },
  { id: "profile", labelKey: "builder.social" as const, icon: UserCircle },
  { id: "dashboard", labelKey: "builder.dashboard" as const, icon: BarChart3 },
  { id: "project", labelKey: "builder.project" as const, icon: FolderOpen },
  { id: "link", labelKey: "builder.link" as const, icon: Link2 },
  { id: "image", labelKey: "builder.image" as const, icon: Image },
  { id: "text", labelKey: "builder.text" as const, icon: MessageSquare },
] as const;

type ToolType = typeof toolDefs[number]["id"];

type SocialAccount = {
  id: string;
  username: string;
  display_name: string | null;
  platform: string;
  avatar_url: string | null;
};

type BrandProject = {
  id: string;
  title: string;
  ai_results: string[] | null;
  canvas_data: any;
  created_at: string;
};

function BuilderInner() {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [activeTool, setActiveTool] = useState<ToolType | null>(null);
  const [activeToolLeft, setActiveToolLeft] = useState(12);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const [linkInput, setLinkInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [profileInput, setProfileInput] = useState("");
  
  const [profilePlatform, setProfilePlatform] = useState("tiktok");
  const [loading, setLoading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [projects, setProjects] = useState<BrandProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [accountAnalytics, setAccountAnalytics] = useState<Record<string, any>>({});
  const [analyticsLoading, setAnalyticsLoading] = useState<string | null>(null);
  const [dashPlatform, setDashPlatform] = useState<"tiktok">("tiktok");
  const [dashPeriod, setDashPeriod] = useState<"7d" | "30d">("30d");
  const [dashLoading, setDashLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();

  // Fetch connected social accounts for selected brand
  useEffect(() => {
    if (!user || !selectedClient) {
      setAccounts([]);
      return;
    }
    supabase
      .from("social_accounts")
      .select("id, username, display_name, platform, avatar_url")
      .eq("user_id", user.id)
      .eq("client_id", selectedClient.id)
      .then(({ data }) => {
        if (data) setAccounts(data);
      });
  }, [user, selectedClient]);

  // Fetch brand projects for selected brand when project tool is opened
  useEffect(() => {
    if (activeTool !== "project" || !user || !selectedClient) {
      setProjects([]);
      setProjectsLoading(false);
      return;
    }
    setProjectsLoading(true);
    supabase
      .from("brand_projects")
      .select("id, title, ai_results, canvas_data, created_at")
      .eq("user_id", user.id)
      .eq("client_id", selectedClient.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setProjects(data);
        setProjectsLoading(false);
      });
  }, [activeTool, user, selectedClient]);

  // Fetch analytics when account tool is opened
  const fetchAccountAnalytics = async (account: SocialAccount) => {
    if (accountAnalytics[account.id]) return; // already cached
    setAnalyticsLoading(account.id);
    try {
      const { data, error } = await invokeSupabaseFunction("social-analytics", {
        accountId: account.id, platform: account.platform, period: "28d",
      });
      if (!error && data && !data.error) {
        setAccountAnalytics((prev) => ({ ...prev, [account.id]: data }));
      }
    } catch {
      // silently fail - analytics is optional enrichment
    } finally {
      setAnalyticsLoading(null);
    }
  };

  useEffect(() => {
    if (activeTool === "account" && accounts.length > 0) {
      accounts.forEach((acc) => fetchAccountAnalytics(acc));
    }
  }, [activeTool, accounts]);

  const getStorageKey = (clientId: string | undefined) => `builder_draft_${clientId || "none"}`;

  // Restore draft from sessionStorage on mount / brand change
  useEffect(() => {
    const key = getStorageKey(selectedClient?.id);
    const saved = sessionStorage.getItem(key);
    if (saved) {
      try {
        const draft = JSON.parse(saved);
        if (draft.nodes?.length > 0 || draft.edges?.length > 0) {
          setNodes(draft.nodes || []);
          setEdges(draft.edges || []);
          setChatMessages(draft.chatMessages || []);
          setAccountAnalytics({});
          setActiveTool(null);
          return;
        }
      } catch { /* ignore corrupt data */ }
    }
    setNodes([]);
    setEdges([]);
    setChatMessages([]);
    setAccountAnalytics({});
    setActiveTool(null);
  }, [selectedClient?.id, setNodes, setEdges]);

  // Auto-save draft to sessionStorage on every change
  useEffect(() => {
    const key = getStorageKey(selectedClient?.id);
    const serializableNodes = nodes.map(({ id, type, position, data, style, parentId, extent }) => ({
      id, type, position, style, parentId, extent,
      data: {
        url: data.url, platform: data.platform, text: data.text,
        username: data.username, displayName: data.displayName,
        avatarUrl: data.avatarUrl, title: data.title,
        projectType: data.projectType, aiResults: data.aiResults,
        aiResultsPreview: data.aiResultsPreview, canvasData: data.canvasData,
        createdAt: data.createdAt, fileName: data.fileName,
        analytics: data.analytics, period: data.period,
        label: data.label, color: data.color, preview: data.preview,
        description: data.description, cover_url: data.cover_url,
        likes: data.likes, plays: data.plays, engagement: data.engagement,
      },
    }));
    const draft = { nodes: serializableNodes, edges, chatMessages };
    sessionStorage.setItem(key, JSON.stringify(draft));
  }, [nodes, edges, chatMessages, selectedClient?.id]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ ...params, animated: true, style: { stroke: "hsl(var(--primary))" } }, eds)),
    [setEdges]
  );

  const detectPlatform = (url: string): "youtube" | "instagram" | "tiktok" | "other" => {
    if (/youtube\.com|youtu\.be/i.test(url)) return "youtube";
    if (/instagram\.com/i.test(url)) return "instagram";
    if (/tiktok\.com/i.test(url)) return "tiktok";
    return "other";
  };

  const deleteNode = useCallback(
    (id: string) => {
      setNodes((nds) => {
        // If deleting a group, unparent its children
        const deletedNode = nds.find((n) => n.id === id);
        if (deletedNode?.type === "groupNode") {
          return nds
            .filter((n) => n.id !== id)
            .map((n) =>
              n.parentId === id
                ? {
                    ...n,
                    parentId: undefined,
                    extent: undefined,
                    position: {
                      x: n.position.x + (deletedNode.position?.x || 0),
                      y: n.position.y + (deletedNode.position?.y || 0),
                    },
                  }
                : n
            );
        }
        return nds.filter((n) => n.id !== id);
      });
      setEdges((eds) => eds.filter((e) => e.source !== id && e.target !== id));
    },
    [setNodes, setEdges]
  );

  // Group selected nodes into a container
  const groupSelectedNodes = useCallback(() => {
    setNodes((nds) => {
      const selectedNodes = nds.filter((n) => n.selected && n.type !== "groupNode" && !n.parentId);
      if (selectedNodes.length < 2) return nds;

      // Calculate bounding box
      const padding = 30;
      const headerH = 48;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of selectedNodes) {
        const w = (n as any).measured?.width || 260;
        const h = (n as any).measured?.height || 200;
        minX = Math.min(minX, n.position.x);
        minY = Math.min(minY, n.position.y);
        maxX = Math.max(maxX, n.position.x + w);
        maxY = Math.max(maxY, n.position.y + h);
      }

      const groupId = getId();
      const groupX = minX - padding;
      const groupY = minY - headerH - padding;
      const groupW = maxX - minX + padding * 2;
      const groupH = maxY - minY + headerH + padding * 2;

      const groupNode: Node = {
        id: groupId,
        type: "groupNode",
        position: { x: groupX, y: groupY },
        data: { label: "Gruppo", color: "green", onDelete: deleteNode },
        style: { width: groupW, height: groupH },
      };

      // Reparent selected nodes
      const updatedNodes = nds.map((n) => {
        if (selectedNodes.find((s) => s.id === n.id)) {
          return {
            ...n,
            parentId: groupId,
            selected: false,
            position: {
              x: n.position.x - groupX,
              y: n.position.y - groupY,
            },
          };
        }
        return n;
      });

      return sortNodesForParenting([groupNode, ...updatedNodes]);
    });
  }, [setNodes, deleteNode]);

  // --- Drag & Drop ---
  const onDragOver = useCallback((event: DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData("application/reactflow-type");
      const extraData = event.dataTransfer.getData("application/reactflow-data");
      if (!type) return;

      const position = screenToFlowPosition({ x: event.clientX, y: event.clientY });

      let nodeData: Record<string, any> = { onDelete: deleteNode };

      if (type === "linkNode") {
        nodeData = { ...nodeData, url: "https://", platform: "other" };
      } else if (type === "textNode") {
        nodeData = { ...nodeData, text: "Nuovo testo..." };
      } else if (type === "profileNode") {
        nodeData = { ...nodeData, username: "username", platform: "tiktok" };
      } else if (type === "accountNode" && extraData) {
        try {
          const acc = JSON.parse(extraData);
          nodeData = { ...nodeData, username: acc.username, displayName: acc.display_name, platform: acc.platform, avatarUrl: acc.avatar_url, analytics: acc.analytics };
        } catch { return; }
      } else if (type === "brandProjectNode" && extraData) {
        try {
          const proj = JSON.parse(extraData);
          nodeData = { ...nodeData, ...proj };
        } catch { return; }
      }

      const newNode: Node = {
        id: getId(),
        type,
        position,
        data: nodeData,
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [screenToFlowPosition, deleteNode, setNodes]
  );

  const onDragStart = (event: DragEvent<HTMLButtonElement>, toolId: string, extraData?: string) => {
    const typeMap: Record<string, string> = { link: "linkNode", text: "textNode", profile: "profileNode", account: "accountNode", project: "brandProjectNode", image: "imageNode" };
    event.dataTransfer.setData("application/reactflow-type", typeMap[toolId] || "");
    if (extraData) event.dataTransfer.setData("application/reactflow-data", extraData);
    event.dataTransfer.effectAllowed = "move";
  };

  const addLinkNode = () => {
    if (!linkInput.trim()) return;
    const platform = detectPlatform(linkInput);
    const newNode: Node = {
      id: getId(),
      type: "linkNode",
      position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
      data: { url: linkInput.trim(), platform, onDelete: deleteNode },
    };
    setNodes((nds) => [...nds, newNode]);
    setLinkInput("");
    setActiveTool(null);
  };

  const addTextNode = () => {
    if (!textInput.trim()) return;
    const newNode: Node = {
      id: getId(),
      type: "textNode",
      position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
      data: { text: textInput.trim(), onDelete: deleteNode },
    };
    setNodes((nds) => [...nds, newNode]);
    setTextInput("");
    setActiveTool(null);
  };

  const addProfileNode = () => {
    if (!profileInput.trim()) return;
    const url = profileInput.startsWith("http") ? profileInput : undefined;
    const username = profileInput.replace(/^@/, "").replace(/https?:\/\/(www\.)?(instagram|youtube|tiktok)\.com\/@?/i, "").split("/")[0].split("?")[0];
    const newNode: Node = {
      id: getId(),
      type: "profileNode",
      position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
      data: { username, platform: profilePlatform, url, onDelete: deleteNode },
    };
    setNodes((nds) => [...nds, newNode]);
    setProfileInput("");
    setActiveTool(null);
  };

  const addAccountNode = (account: SocialAccount) => {
    const analytics = accountAnalytics[account.id];
    const newNode: Node = {
      id: getId(),
      type: "accountNode",
      position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
      data: {
        username: account.username,
        displayName: account.display_name,
        platform: account.platform,
        avatarUrl: account.avatar_url,
        analytics: analytics || null,
        onDelete: deleteNode,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setActiveTool(null);
  };

  const imageInputRef = useRef<HTMLInputElement>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "File non valido", description: "Carica un'immagine (JPG, PNG, WEBP...)", variant: "destructive" });
      return;
    }
    setImageUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `builder/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("media").upload(path, file);
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("media").getPublicUrl(path);
      const newNode: Node = {
        id: getId(),
        type: "imageNode",
        position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
        data: { url: urlData.publicUrl, fileName: file.name, onDelete: deleteNode },
      };
      setNodes((nds) => [...nds, newNode]);
      setActiveTool(null);
      toast({ title: "Immagine aggiunta!" });
    } catch (err: any) {
      toast({ title: "Errore upload", description: err?.message || "Impossibile caricare.", variant: "destructive" });
    } finally {
      setImageUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };


  // Load competitor insights from sessionStorage - auto-group the video nodes
  useEffect(() => {
    const raw = sessionStorage.getItem("competitor_insights");
    if (!raw) return;
    try {
      const insights = JSON.parse(raw) as Array<{
        url: string; description: string; username: string;
        platform: string; engagement: number;
        likes: number; plays: number; cover_url?: string;
      }>;
      if (insights.length === 0) return;

      const padding = 30;
      const headerH = 48;
      const nodeW = 210;
      const nodeH = 420;
      const gap = 16;

      // Create competitor video nodes with cover + stats
      const videoNodes: Node[] = insights.map((item, i) => ({
        id: getId(),
        type: "competitorVideoNode",
        position: { x: padding + i * (nodeW + gap), y: headerH + padding },
        data: {
          url: item.url,
          platform: item.platform || "tiktok",
          username: item.username,
          description: item.description,
          cover_url: item.cover_url,
          likes: item.likes || 0,
          plays: item.plays || 0,
          engagement: item.engagement || 0,
          onDelete: deleteNode,
        },
      }));

      // Create a group node containing all video nodes
      const groupId = getId();
      const groupW = insights.length * (nodeW + gap) - gap + padding * 2;
      const groupH = nodeH + headerH + padding * 2;
      const groupNode: Node = {
        id: groupId,
        type: "groupNode",
        position: { x: 100, y: 80 },
        data: { label: `Top ${insights.length} Competitor`, color: "green", onDelete: deleteNode },
        style: { width: groupW, height: groupH },
      };

      // Assign parent to video nodes
      const parentedVideos = videoNodes.map(n => ({ ...n, parentId: groupId }));

      setNodes((nds) => sortNodesForParenting([...nds, groupNode, ...parentedVideos]));
      sessionStorage.removeItem("competitor_insights");
      toast({ title: `${insights.length} video competitor raggruppati nel canvas!` });
    } catch { /* ignore parse errors */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addBrandProjectNode = (proj: BrandProject) => {
    const preview = proj.ai_results?.[0]?.substring(0, 150) || "";
    const newNode: Node = {
      id: getId(),
      type: "brandProjectNode",
      position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
      data: {
        title: proj.title,
        projectType: "builder",
        aiResultsPreview: preview,
        aiResults: proj.ai_results,
        canvasData: proj.canvas_data,
        createdAt: new Date(proj.created_at).toLocaleDateString("it-IT"),
        onDelete: deleteNode,
      },
    };
    setNodes((nds) => [...nds, newNode]);
    setActiveTool(null);
  };

  const addDashboardNode = async (account: SocialAccount) => {
    setDashLoading(true);
    try {
      const periodMap: Record<string, string> = { "7d": "7d", "30d": "28d" };
      const { data, error } = await invokeSupabaseFunction("social-analytics", {
        accountId: account.id, platform: account.platform, period: periodMap[dashPeriod] || "28d",
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Errore analytics");
      const newNode: Node = {
        id: getId(),
        type: "dashboardNode",
        position: { x: 200 + Math.random() * 300, y: 100 + Math.random() * 300 },
        data: {
          platform: account.platform,
          period: dashPeriod,
          analytics: data,
          username: account.username,
          displayName: account.display_name,
          avatarUrl: account.avatar_url,
          onDelete: deleteNode,
        },
      };
      setNodes((nds) => [...nds, newNode]);
      setActiveTool(null);
      toast({ title: t("builder.dashboard_added") });
    } catch (err: any) {
      toast({ title: t("error"), description: err?.message || "Impossibile caricare la dashboard", variant: "destructive" });
    } finally {
      setDashLoading(false);
    }
  };

  const updateNodeData = useCallback(
    (nodeId: string, newData: Record<string, any>) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...newData } } : n))
      );
    },
    [setNodes]
  );

  const nodesWithCallbacks = nodes.map((n) => ({
    ...n,
    data: { ...n.data, onDelete: deleteNode, onUpdate: updateNodeData, isGrouped: !!n.parentId },
  }));

  const buildCanvasContext = () => {
    // Build rich context for AI analysis
    const nodeLabel = (n: any): { id: string; type: string; label: string; data: any; position: { x: number; y: number } } => {
      const baseInfo = { id: n.id, position: { x: Math.round(n.position?.x || 0), y: Math.round(n.position?.y || 0) } };
      
      switch (n.type) {
        case "linkNode": {
          const platform = n.data.platform || "web";
          const url = n.data.url || "";
          return { 
            ...baseInfo, 
            type: "link", 
            label: `Link ${platform}: ${url}`, 
            data: { 
              url, 
              platform,
              preview: n.data.preview || null,
              // Se è un video TikTok/YouTube, includi più contesto
              isVideo: url.includes("tiktok.com") || url.includes("youtube.com") || url.includes("instagram.com/reel"),
            } 
          };
        }
        case "textNode":
          return { 
            ...baseInfo, 
            type: "nota", 
            label: `Nota: "${(n.data.text || "").slice(0, 100)}${(n.data.text?.length > 100) ? '...' : ''}"`, 
            data: { 
              text: n.data.text,
              fullText: n.data.text,
            } 
          };
        case "profileNode": {
          const preview = n.data.preview || {};
          return { 
            ...baseInfo, 
            type: "profilo_competitor", 
            label: `Competitor: @${n.data.username} (${n.data.platform})`, 
            data: { 
              username: n.data.username, 
              platform: n.data.platform, 
              displayName: preview.displayName || n.data.username,
              bio: preview.bio || n.data.bio || null,
              followers: preview.followers || n.data.followers || null,
              following: preview.following || null,
              posts: preview.posts || n.data.posts || null,
              likes: preview.likes || null,
              verified: preview.verified || false,
              avatar: preview.avatar || n.data.avatarUrl || null,
            } 
          };
        }
        case "accountNode": {
          const analytics = n.data.analytics || {};
          const profile = analytics.profile || {};
          const insights = analytics.insights || [];
          
          // Estrai metriche chiave
          const getInsightValue = (name: string) => {
            const metric = insights.find((i: any) => i.name === name);
            if (!metric) return null;
            if (metric.total_value?.value !== undefined) return metric.total_value.value;
            if (metric.values) return metric.values.reduce((s: number, v: any) => s + (v.value || 0), 0);
            return null;
          };
          
          return { 
            ...baseInfo, 
            type: "account_connesso", 
            label: `Il MIO Account: @${n.data.username} (${n.data.platform})`, 
            data: {
              username: n.data.username, 
              platform: n.data.platform, 
              displayName: n.data.displayName || profile.name || n.data.username,
              isMyAccount: true, // Differenzia dall'account competitor
              followers: profile.followers_count || profile.follower_count || null,
              following: profile.follows_count || profile.following_count || null,
              posts: profile.media_count || null,
              // Metriche TikTok
              reach: getInsightValue("reach"),
              impressions: getInsightValue("impressions"),
              totalInteractions: getInsightValue("total_interactions"),
              profileViews: getInsightValue("profile_views"),
              websiteClicks: getInsightValue("website_clicks"),
              // Metriche TikTok
              likes: profile.likes_count || analytics.aggregates?.totalLikes || null,
              videoViews: analytics.aggregates?.totalViews || null,
              // Engagement rate calcolato
              engagementRate: profile.followers_count > 0 
                ? ((getInsightValue("total_interactions") || 0) / profile.followers_count * 100).toFixed(2) + "%"
                : null,
            }
          };
        }
        case "dashboardNode": {
          const analytics = n.data.analytics || {};
          const profile = analytics.profile || {};
          return {
            ...baseInfo,
            type: "dashboard_analytics",
            label: `Dashboard: @${n.data.username} (${n.data.platform}) - ${n.data.period}`,
            data: {
              username: n.data.username,
              platform: n.data.platform,
              period: n.data.period,
              followers: profile.followers_count || profile.follower_count,
              analytics: analytics,
            }
          };
        }
        case "brandProjectNode":
          return { 
            ...baseInfo, 
            type: "progetto_brand", 
            label: `Progetto: ${n.data.title}`, 
            data: { 
              title: n.data.title, 
              type: n.data.projectType, 
              aiResults: n.data.aiResults,
              createdAt: n.data.createdAt,
            } 
          };
        case "imageNode":
          return { 
            ...baseInfo, 
            type: "immagine", 
            label: `Immagine`, 
            data: { src: n.data.src } 
          };
        case "competitorVideoNode":
          return {
            ...baseInfo,
            type: "video_competitor",
            label: `Video Competitor: @${n.data.username} (${n.data.platform})`,
            data: {
              url: n.data.url,
              platform: n.data.platform,
              username: n.data.username,
              description: n.data.description,
              likes: n.data.likes,
              plays: n.data.plays,
              engagement: n.data.engagement,
            }
          };
        default:
          return { ...baseInfo, type: n.type || "altro", label: `Elemento: ${n.type}`, data: n.data };
      }
    };

    const contentNodes = nodes.filter((n) => n.type !== "groupNode");
    const elementi = contentNodes.map(nodeLabel);

    // Build connections with semantic meaning
    const collegamenti = edges.map((e) => {
      const sourceNode = nodes.find((n) => n.id === e.source);
      const targetNode = nodes.find((n) => n.id === e.target);
      if (!sourceNode || !targetNode) return null;
      const s = nodeLabel(sourceNode);
      const t = nodeLabel(targetNode);
      
      // Genera significato semantico basato sui tipi di nodo
      let significato = "";
      if (s.type === "profilo_competitor" && t.type === "account_connesso") {
        significato = "CONFRONTO: L'utente vuole confrontare il competitor con il proprio account. Analizza differenze in follower, engagement, contenuti.";
      } else if (s.type === "profilo_competitor" && t.type === "profilo_competitor") {
        significato = "BENCHMARK COMPETITOR: L'utente sta confrontando due competitor. Identifica chi performa meglio e perché.";
      } else if (s.type === "link" && t.type.includes("profilo")) {
        significato = "CONTENUTO -> PROFILO: L'utente collega un contenuto specifico a un profilo. Analizza se quel contenuto è un buon esempio da studiare.";
      } else if (s.type === "nota" && t.type.includes("profilo")) {
        significato = "ANNOTAZIONE: L'utente ha aggiunto una nota su questo profilo. Considera questa nota nel contesto dell'analisi.";
      } else if (s.type === "nota" && t.type === "link") {
        significato = "ANNOTAZIONE CONTENUTO: L'utente annota qualcosa su questo contenuto. Usa questa nota per contestualizzare l'analisi.";
      } else {
        significato = `RELAZIONE: "${s.label}" collegato a "${t.label}". Analizza il motivo di questa connessione.`;
      }
      
      return {
        from: { id: s.id, type: s.type, label: s.label },
        to: { id: t.id, type: t.type, label: t.label },
        significato,
        source_data: s.data,
        target_data: t.data,
      };
    }).filter(Boolean);

    // Aggiungi statistiche generali del canvas
    const canvasStats = {
      totale_elementi: elementi.length,
      totale_collegamenti: collegamenti.length,
      profili_competitor: elementi.filter(e => e.type === "profilo_competitor").length,
      account_propri: elementi.filter(e => e.type === "account_connesso").length,
      link_contenuti: elementi.filter(e => e.type === "link").length,
      note: elementi.filter(e => e.type === "nota").length,
    };

    return { 
      elementi, 
      collegamenti,
      statistiche_canvas: canvasStats,
      istruzioni_ai: "ANALIZZA ATTENTAMENTE: 1) I dati numerici reali (follower, like, engagement), 2) I collegamenti tra elementi e il loro significato semantico, 3) Le note dell'utente. Fornisci insight SPECIFICI e ACTIONABLE basati SOLO su questi dati."
    };
  };

  const canvasContextString = nodes.length > 0 ? JSON.stringify(buildCanvasContext()) : "";

  const handleAnalyze = async (chatMessage?: string) => {
    const contentNodes = nodes.filter((n) => n.type !== "groupNode");
    if (contentNodes.length === 0) {
      setChatMessages((prev) => [
        ...prev,
        { role: "user", content: chatMessage || "Analizza il canvas" },
        { role: "assistant", content: "Non vedo nulla nel Canvas. Aggiungi elementi come link, profili o note per iniziare l'analisi. 🎨" },
      ]);
      return;
    }

    // Deduct credits for Builder AI
    if (user) {
      const ok = await deductCredits(user.id, "builder_ai");
      if (!ok) {
        toast({ title: t("builder.insufficient_credits"), description: t("builder.buy_credits_ai"), variant: "destructive" });
        return;
      }
    }

    const userMsg = chatMessage || "Analizza tutti gli elementi sul canvas e dammi insight strategici dettagliati.";
    setChatMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);

    try {
      const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";
      const resp = await fetch(`${BACKEND_URL}/api/ai/builder-chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          history: chatMessages,
          payload: buildCanvasContext(),
        }),
      });

      if (!resp.ok) {
        if (resp.status === 429) throw new Error(t("builder.too_many_messages"));
        if (resp.status === 402) throw new Error(t("builder.credits_exhausted"));
        throw new Error(t("builder.ai_error"));
      }
      if (!resp.body) throw new Error(t("builder.no_response"));

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let assistantSoFar = "";

      const upsert = (chunk: string) => {
        assistantSoFar += chunk;
        setChatMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === "assistant") {
            return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
          }
          return [...prev, { role: "assistant", content: assistantSoFar }];
        });
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        if (text) upsert(text);
      }
    } catch (error: any) {
      toast({ title: t("error"), description: error?.message || t("builder.unable_complete"), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleIntegrate = async () => {
    const assistantMessages = chatMessages.filter((m) => m.role === "assistant").map((m) => m.content);
    if (assistantMessages.length === 0) {
      toast({ title: t("builder.no_result"), description: t("builder.no_result_desc"), variant: "destructive" });
      return;
    }
    if (!user || !selectedClient) {
      toast({ title: t("builder.select_brand"), description: t("builder.select_brand_desc_full"), variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase.from("brand_projects").insert({
        user_id: user.id,
        client_id: selectedClient.id,
        title: `${t("builder.project_title")} ${new Date().toLocaleDateString(language === "en" ? "en-US" : "it-IT")}`,
        canvas_data: {
          nodes: nodes.map(({ id, type, position, data }) => ({ id, type, position, data: { url: data.url, platform: data.platform, text: data.text, username: data.username, displayName: data.displayName, avatarUrl: data.avatarUrl, title: data.title, projectType: data.projectType, aiResults: data.aiResults } })),
          edges,
        },
        ai_results: assistantMessages,
      });

      if (error) throw error;
      toast({ title: t("builder.project_saved"), description: t("builder.redirecting_projects") });
      sessionStorage.removeItem(getStorageKey(selectedClient?.id));
      navigate("/dashboard");
    } catch (error: any) {
      toast({ title: t("error"), description: error?.message || t("builder.unable_save"), variant: "destructive" });
    }
  };

  const formatNumber = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
    return n.toString();
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col">
      {/* Top Toolbar */}
      <div className="shrink-0 bg-background border-b border-border relative z-20">
        <div ref={toolbarRef} className="flex items-center gap-1 px-3 py-2 overflow-x-auto">
          {toolDefs.map((tool) => {
            const isActive = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                draggable
                onDragStart={(e) => onDragStart(e, tool.id)}
                onClick={(e) => {
                  if (isActive) {
                    setActiveTool(null);
                  } else {
                    const btn = e.currentTarget;
                    const toolbar = toolbarRef.current;
                    if (toolbar) {
                      const btnRect = btn.getBoundingClientRect();
                      const toolbarRect = toolbar.getBoundingClientRect();
                      setActiveToolLeft(btnRect.left - toolbarRect.left);
                    }
                    setActiveTool(tool.id);
                  }
                }}
                className={`relative flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-grab active:cursor-grabbing whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted/50"
                }`}
              >
                <tool.icon className="w-4 h-4" />
                <span className="hidden sm:inline">{t(tool.labelKey)}</span>
              </button>
            );
          })}
        </div>

        {/* Floating tool panel */}
        <AnimatePresence>
          {activeTool && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="absolute top-full mt-1 z-50 w-[360px] bg-card border border-border rounded-xl shadow-xl p-3 space-y-2.5"
              style={{ left: `${activeToolLeft}px` }}
            >
                {activeTool === "link" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.link_desc")}</p>
                    <div className="flex gap-2">
                      <Input
                        value={linkInput}
                        onChange={(e) => setLinkInput(e.target.value)}
                        placeholder="https://..."
                        className="h-9 text-sm rounded-xl"
                        onKeyDown={(e) => e.key === "Enter" && addLinkNode()}
                      />
                      <Button size="sm" onClick={addLinkNode} disabled={!linkInput.trim()} className="gap-1.5 rounded-xl h-9 text-xs shrink-0">
                        <ArrowRight className="w-3.5 h-3.5" /> {t("add")}
                      </Button>
                    </div>
                  </>
                )}

                {activeTool === "text" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.text_desc")}</p>
                    <Textarea
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder={t("builder.write_here")}
                      rows={2}
                      className="text-sm rounded-xl resize-none"
                    />
                    <Button size="sm" onClick={addTextNode} disabled={!textInput.trim()} className="gap-1.5 rounded-xl h-8 text-xs">
                      <ArrowRight className="w-3.5 h-3.5" /> {t("add")}
                    </Button>
                  </>
                )}

                {activeTool === "profile" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.profile_desc")}</p>
                    <div className="flex gap-1">
                      {["tiktok", "youtube"].map((p) => (
                        <button
                          key={p}
                          onClick={() => setProfilePlatform(p)}
                          className={`flex-1 py-1 rounded-lg text-[10px] font-medium capitalize transition-all ${
                            profilePlatform === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        value={profileInput}
                        onChange={(e) => setProfileInput(e.target.value)}
                        placeholder={t("builder.profile_desc")}
                        className="h-9 text-sm rounded-xl"
                        onKeyDown={(e) => e.key === "Enter" && addProfileNode()}
                      />
                      <Button size="sm" onClick={addProfileNode} disabled={!profileInput.trim()} className="gap-1.5 rounded-xl h-9 text-xs shrink-0">
                        <ArrowRight className="w-3.5 h-3.5" /> {t("add")}
                      </Button>
                    </div>
                  </>
                )}

                {activeTool === "account" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.account_desc")}</p>
                    {accounts.length === 0 ? (
                      <div className="text-center py-3 space-y-2">
                        <UserCheck className="w-6 h-6 text-muted-foreground/40 mx-auto" />
                        <p className="text-[11px] text-muted-foreground">{t("builder.no_accounts")}</p>
                        <Button size="sm" variant="outline" className="rounded-xl text-xs h-7" onClick={() => navigate("/accounts")}>
                          {t("builder.connect_account")}
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                        {accounts.map((acc) => {
                          const analytics = accountAnalytics[acc.id];
                          const isLoadingAcc = analyticsLoading === acc.id;
                          const isTikTok = acc.platform === "tiktok";
                          const followers = analytics?.profile?.followers_count || analytics?.profile?.follower_count;
                          const tiktokLikes = isTikTok ? analytics?.profile?.likes_count : null;
                          return (
                            <button
                              key={acc.id}
                              draggable
                              onDragStart={(e) => onDragStart(e as any, "account", JSON.stringify({ ...acc, analytics }))}
                              onClick={() => addAccountNode(acc)}
                              className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-border bg-background hover:bg-muted/50 transition-all text-left cursor-grab active:cursor-grabbing"
                            >
                              {acc.avatar_url ? (
                                <img src={acc.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-border" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                  <UserCheck className="w-3.5 h-3.5 text-primary" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                {acc.display_name && <p className="text-xs font-medium text-foreground truncate">{acc.display_name}</p>}
                                <p className="text-[11px] text-muted-foreground truncate">@{acc.username}</p>
                                {isLoadingAcc ? (
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <Loader2 className="w-2.5 h-2.5 animate-spin text-muted-foreground" />
                                    <span className="text-[9px] text-muted-foreground">{t("builder.loading_data")}</span>
                                  </div>
                                ) : analytics ? (
                                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                    {followers && <span className="text-[9px] text-primary font-medium">{formatNumber(followers)} follower</span>}
                                    {tiktokLikes && <span className="text-[9px] text-pink-500 font-medium">{formatNumber(tiktokLikes)} ♥</span>}
                                    <span className="text-[9px] text-muted-foreground">{t("builder.data_included")}</span>
                                  </div>
                                ) : null}
                              </div>
                              <span className={`text-[9px] capitalize px-1.5 py-0.5 rounded-md ${isTikTok ? "bg-pink-500/10 text-pink-500" : "bg-muted text-muted-foreground"}`}>{acc.platform}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {activeTool === "project" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.project_desc")}</p>
                    {projectsLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                      </div>
                    ) : projects.length === 0 ? (
                      <div className="text-center py-3 space-y-2">
                        <FolderOpen className="w-6 h-6 text-muted-foreground/40 mx-auto" />
                        <p className="text-[11px] text-muted-foreground">{t("builder.no_projects")}</p>
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                        {projects.map((proj) => {
                          const preview = proj.ai_results?.[0]?.substring(0, 80) || t("builder.no_result");
                          return (
                            <button
                              key={proj.id}
                              draggable
                              onDragStart={(e) => onDragStart(e as any, "project", JSON.stringify({
                                title: proj.title,
                                projectType: "builder",
                                aiResultsPreview: preview,
                                aiResults: proj.ai_results,
                                canvasData: proj.canvas_data,
                                createdAt: new Date(proj.created_at).toLocaleDateString(language === "en" ? "en-US" : "it-IT"),
                              }))}
                              onClick={() => addBrandProjectNode(proj)}
                              className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-border bg-background hover:bg-muted/50 transition-all text-left cursor-grab active:cursor-grabbing"
                            >
                              <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                                <FolderOpen className="w-4 h-4 text-primary" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-foreground truncate">{proj.title}</p>
                                <p className="text-[10px] text-muted-foreground truncate">{preview}</p>
                              </div>
                              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-muted text-muted-foreground">
                                BUILDER
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {activeTool === "dashboard" && (() => {
                  const filteredAccounts = accounts.filter((a) => a.platform === dashPlatform);
                  return (
                    <>
                      <p className="text-[11px] text-muted-foreground">{t("builder.dashboard_desc")}</p>
                      
                      {/* Platform selector */}
                      <div>
                        <p className="text-[10px] font-medium text-muted-foreground mb-1">{t("builder.dashboard_select_platform")}</p>
                        <div className="flex gap-1">
                          {(["tiktok"] as const).map((p) => (
                            <button
                              key={p}
                              onClick={() => setDashPlatform(p)}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium capitalize transition-all ${
                                dashPlatform === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              TikTok
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Period selector */}
                      <div>
                        <p className="text-[10px] font-medium text-muted-foreground mb-1">{t("builder.dashboard_select_period")}</p>
                        <div className="flex gap-1">
                          {(["7d", "30d"] as const).map((p) => (
                            <button
                              key={p}
                              onClick={() => setDashPeriod(p)}
                              className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                                dashPeriod === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {p === "7d" ? "7 giorni" : "30 giorni"}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Account list */}
                      <div>
                        <p className="text-[10px] font-medium text-muted-foreground mb-1">{t("builder.dashboard_select_account")}</p>
                        {dashLoading ? (
                          <div className="flex items-center justify-center py-4">
                            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-xs text-muted-foreground">{t("builder.dashboard_loading")}</span>
                          </div>
                        ) : filteredAccounts.length === 0 ? (
                          <div className="text-center py-3 space-y-2">
                            <BarChart3 className="w-6 h-6 text-muted-foreground/40 mx-auto" />
                            <p className="text-[11px] text-muted-foreground">
                              {t("builder.dashboard_no_accounts").replace("{platform}", dashPlatform === "instagram" ? "Instagram" : "TikTok")}
                            </p>
                            <Button size="sm" variant="outline" className="rounded-xl text-xs h-7" onClick={() => navigate("/accounts")}>
                              {t("builder.connect_account")}
                            </Button>
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                            {filteredAccounts.map((acc) => (
                              <button
                                key={acc.id}
                                onClick={() => addDashboardNode(acc)}
                                disabled={dashLoading}
                                className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-border bg-background hover:bg-muted/50 transition-all text-left"
                              >
                                {acc.avatar_url ? (
                                  <img src={acc.avatar_url} alt="" className="w-8 h-8 rounded-full object-cover border-2 border-border" />
                                ) : (
                                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                                    <UserCheck className="w-3.5 h-3.5 text-primary" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  {acc.display_name && <p className="text-xs font-medium text-foreground truncate">{acc.display_name}</p>}
                                  <p className="text-[11px] text-muted-foreground truncate">@{acc.username}</p>
                                </div>
                                <span className="text-[9px] text-muted-foreground capitalize px-1.5 py-0.5 rounded-md bg-muted">{acc.platform}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}
                {activeTool === "image" && (
                  <>
                    <p className="text-[11px] text-muted-foreground">{t("builder.image_desc")}</p>
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={imageUploading}
                      className="gap-1.5 rounded-xl h-9 text-xs"
                    >
                      {imageUploading ? (
                        <><Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("loading")}...</>
                      ) : (
                        <><Upload className="w-3.5 h-3.5" /> {t("builder.select_image")}</>
                      )}
                    </Button>
                  </>
                )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Canvas + AI Chat */}
      <div className="flex-1 flex flex-row min-h-0">
        <div className="flex-1 relative min-w-0 flex flex-col" ref={reactFlowWrapper}>
        <div className="flex-1 relative">
          <ReactFlow
            nodes={nodesWithCallbacks}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDragOver={onDragOver}
            onDrop={onDrop}
            nodeTypes={nodeTypes}
            selectionMode={SelectionMode.Partial}
            fitView
            minZoom={0.05}
            maxZoom={2}
            className="bg-background"
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="hsl(var(--muted-foreground) / 0.15)" />
            <Controls className="!bg-card !border-border !rounded-xl !shadow-lg !bottom-4 !left-4" position="bottom-left" />
            <MiniMap
              className="!bg-card !rounded-xl !bottom-4 !left-16 !overflow-hidden hidden sm:block"
              maskColor="transparent"
              style={{ width: 180, height: 120, borderRadius: '0.75rem' }}
              nodeColor={(n) => {
                if (n.type === "groupNode") return "hsl(var(--primary) / 0.3)";
                if (n.type === "linkNode") return "hsl(var(--primary))";
                if (n.type === "profileNode") return "hsl(var(--primary))";
                if (n.type === "accountNode") return "hsl(var(--primary))";
                if (n.type === "brandProjectNode") return "hsl(var(--primary))";
                if (n.type === "dashboardNode") return "hsl(var(--primary))";
                if (n.type === "competitorVideoNode") return "hsl(142 76% 36%)";
                if (n.type === "textNode") return "hsl(var(--muted-foreground))";
                return "hsl(var(--border))";
              }}
            />

            {nodes.length === 0 && (
              <Panel position="top-center" className="!top-1/3">
                <div className="text-center space-y-4 max-w-sm">
                  <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                    <Sparkles className="w-7 h-7 text-primary" />
                  </div>
                  <h2 className="text-lg font-heading font-semibold">{t("builder.start_building")}</h2>
                  <p className="text-sm text-muted-foreground">
                    {t("builder.start_desc")}
                  </p>
                </div>
              </Panel>
            )}
          </ReactFlow>

          {/* Floating Progetta button - bottom left */}
          <div className="absolute bottom-4 right-4 z-10">
            <button
              onClick={() => setChatOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all font-medium text-sm shadow-lg"
            >
              <Sparkles className="w-4 h-4" />
              Progetta
            </button>
          </div>

          {/* Floating group button when 2+ selected */}
          {nodes.filter((n) => n.selected && n.type !== "groupNode" && !n.parentId).length >= 2 && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10">
              <button
                onClick={groupSelectedNodes}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all font-medium text-sm shadow-lg animate-scale-in"
              >
                <Box className="w-4 h-4" />
                Raggruppa ({nodes.filter((n) => n.selected && n.type !== "groupNode" && !n.parentId).length})
              </button>
            </div>
          )}

          {/* Floating node count + clear */}
          {nodes.length > 0 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-10">
              <span className="px-3 py-1.5 rounded-xl bg-card/90 backdrop-blur-sm border border-border text-xs text-muted-foreground shadow-lg">
                {nodes.length} {nodes.length === 1 ? "nodo" : "nodi"}
              </span>
              <button
                onClick={() => { setNodes([]); setEdges([]); }}
                className="px-3 py-1.5 rounded-xl bg-card/90 backdrop-blur-sm border border-border text-xs text-muted-foreground hover:text-destructive shadow-lg transition-colors flex items-center gap-1.5"
              >
                <X className="w-3 h-3" /> Pulisci
              </button>
            </div>
          )}
        </div>
      </div>

      {/* AI Chat Panel */}
      <AiChatPanel
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        onAnalyze={handleAnalyze}
        onIntegrate={handleIntegrate}
        loading={loading}
        messages={chatMessages}
        canIntegrate={chatMessages.some((m) => m.role === "assistant")}
        canvasContext={canvasContextString}
      />
      </div>
    </div>
  );
}

export default function Builder() {
  return (
    <ReactFlowProvider>
      <BuilderInner />
    </ReactFlowProvider>
  );
}
