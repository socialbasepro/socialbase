import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useAuth } from "./useAuth";

type Workspace = {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
};

type SocialAccount = {
  id: string;
  platform: string;
  provider: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  account_id: string | null;
  token_expires_at: string | null;
  workspace_id: string | null;
  client_id: string | null;
};

type Client = {
  id: string;
  workspace_id: string;
  name: string;
  logo_url: string | null;
  niche: string | null;
  country: string | null;
};

type WorkspaceContextType = {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  setCurrentWorkspace: (ws: Workspace) => void;
  clients: Client[];
  selectedClient: Client | null;
  setSelectedClient: (client: Client | null) => void;
  socialAccounts: SocialAccount[];
  selectedAccount: SocialAccount | null;
  setSelectedAccount: (acc: SocialAccount | null) => void;
  loading: boolean;
  refetchAccounts: () => void;
  refetchClients: () => void;
  connectMeta: () => void;
  connectTikTok: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextType>({} as WorkspaceContextType);
export const useWorkspace = () => useContext(WorkspaceContext);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClient, setSelectedClientRaw] = useState<Client | null>(null);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null);
  const [loading, setLoading] = useState(true);

  // Persist selected client to localStorage
  const setSelectedClient = useCallback((clientOrFn: Client | null | ((prev: Client | null) => Client | null)) => {
    setSelectedClientRaw(prev => {
      const next = typeof clientOrFn === "function" ? clientOrFn(prev) : clientOrFn;
      if (next?.id) {
        localStorage.setItem("sb-selected-client", next.id);
      }
      return next;
    });
  }, []);

  const ensureOwnerMembership = useCallback(async (workspaceId: string) => {
    if (!user) return;
    const { data: memberships, error: membershipReadError } = await supabase
      .from("workspace_members")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .limit(1);
    if (membershipReadError || !memberships || memberships.length === 0) {
      const { error: membershipInsertError } = await supabase.from("workspace_members").insert({
        workspace_id: workspaceId,
        user_id: user.id,
        role: "owner",
      });
      if (membershipInsertError && !membershipInsertError.message.toLowerCase().includes("duplicate")) {
        console.error("Errore bootstrap membership:", membershipInsertError.message);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const bootstrapWorkspace = useCallback(async (): Promise<Workspace | null> => {
    if (!user) return null;
    const { data: existingOwned } = await supabase
      .from("workspaces")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1);
    let workspace = existingOwned?.[0] ?? null;
    if (!workspace) {
      const { data: createdWorkspace, error: createError } = await supabase
        .from("workspaces")
        .insert({ name: "My Workspace", owner_id: user.id })
        .select("*")
        .single();
      if (createError || !createdWorkspace) {
        console.error("Errore creazione workspace:", createError?.message);
        return null;
      }
      workspace = createdWorkspace;
    }
    await ensureOwnerMembership(workspace.id);
    return workspace;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, ensureOwnerMembership]);

  // Load workspaces once auth is ready
  useEffect(() => {
    if (authLoading) return;
    if (!user) { setLoading(false); return; }
    let cancelled = false;
    const load = async () => {
      // Only show loading state on first load, not on token refresh
      if (workspaces.length === 0) setLoading(true);
      
      // Fetch user's own workspaces
      const { data: ownedData } = await supabase
        .from("workspaces").select("*").eq("owner_id", user.id).order("created_at", { ascending: true });
      
      // Fetch workspaces where user is a member
      const { data: memberData } = await supabase
        .from("workspace_members").select("workspace_id").eq("user_id", user.id);
      
      if (cancelled) return;
      
      let nextWorkspaces = ownedData ?? [];
      
      // Add shared workspaces (where user is member but not owner)
      if (memberData && memberData.length > 0) {
        const memberWsIds = memberData.map((m: any) => m.workspace_id);
        const ownedIds = new Set(nextWorkspaces.map((w: any) => w.id));
        for (const wsId of memberWsIds) {
          if (!ownedIds.has(wsId)) {
            const { data: sharedWs } = await supabase
              .from("workspaces").select("*").eq("id", wsId).single();
            if (sharedWs) nextWorkspaces.push(sharedWs);
          }
        }
      }
      
      if ((!nextWorkspaces || nextWorkspaces.length === 0)) {
        const bootstrapped = await bootstrapWorkspace();
        if (bootstrapped) nextWorkspaces = [bootstrapped];
      }
      if (nextWorkspaces.length > 0) {
        setWorkspaces(nextWorkspaces);
        setCurrentWorkspace(prev => prev || nextWorkspaces[0]);
      }
      setLoading(false);
    };
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, authLoading, bootstrapWorkspace]);

  // Load clients when workspace changes
  useEffect(() => {
    if (!currentWorkspace) return;
    let cancelled = false;
    const loadClients = async () => {
      if (user && currentWorkspace.owner_id === user.id) {
        await ensureOwnerMembership(currentWorkspace.id);
      }
      const { data } = await supabase
        .from("clients")
        .select("*")
        .eq("workspace_id", currentWorkspace.id);
      if (cancelled) return;
      const fetchedClients = data || [];
      setClients(fetchedClients);
      setSelectedClient((prev) => {
        if (prev && fetchedClients.some((c) => c.id === prev.id)) return prev;
        // Restore from localStorage if available
        const savedId = localStorage.getItem("sb-selected-client");
        if (savedId) {
          const savedClient = fetchedClients.find((c) => c.id === savedId);
          if (savedClient) return savedClient;
        }
        return fetchedClients[0] || null;
      });
    };
    loadClients();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWorkspace?.id, user?.id, ensureOwnerMembership]);

  // Load social accounts only for selected brand
  useEffect(() => {
    if (!currentWorkspace || !selectedClient) {
      setSocialAccounts([]);
      setSelectedAccount(null);
      return;
    }
    let cancelled = false;
    const loadAccounts = async () => {
      const { data } = await supabase
        .from("social_accounts")
        .select("*")
        .eq("workspace_id", currentWorkspace.id)
        .eq("client_id", selectedClient.id);
      if (cancelled) return;
      const fetchedAccounts = data || [];
      setSocialAccounts(fetchedAccounts);
      setSelectedAccount((prev) => {
        if (prev && fetchedAccounts.some((a) => a.id === prev.id)) return prev;
        return fetchedAccounts[0] || null;
      });
    };
    loadAccounts();
    return () => {
      cancelled = true;
    };
  }, [currentWorkspace?.id, selectedClient?.id]);

  const refetchAccounts = useCallback(async () => {
    if (!currentWorkspace || !selectedClient) {
      setSocialAccounts([]);
      setSelectedAccount(null);
      return;
    }
    const { data } = await supabase
      .from("social_accounts")
      .select("*")
      .eq("workspace_id", currentWorkspace.id)
      .eq("client_id", selectedClient.id);
    const fetchedAccounts = data || [];
    setSocialAccounts(fetchedAccounts);
    setSelectedAccount((prev) => {
      if (prev && fetchedAccounts.some((a) => a.id === prev.id)) return prev;
      return fetchedAccounts[0] || null;
    });
  }, [currentWorkspace, selectedClient]);

  const refetchClients = useCallback(async () => {
    if (!currentWorkspace) return;
    const { data } = await supabase.from("clients").select("*").eq("workspace_id", currentWorkspace.id);
    setClients(data || []);
  }, [currentWorkspace]);

  const connectMeta = useCallback(async () => {
    if (!user) { alert("Devi effettuare il login prima di collegare un account."); return; }
    if (!selectedClient) { alert("Seleziona prima un brand in alto a destra."); return; }
    let workspace = currentWorkspace;
    if (!workspace) {
      workspace = await bootstrapWorkspace();
      if (workspace) {
        setWorkspaces(prev => (prev.length > 0 ? prev : [workspace as Workspace]));
        setCurrentWorkspace(workspace);
      }
    }
    if (!workspace) { alert("Workspace non ancora caricato. Attendi qualche secondo e riprova."); return; }
    const state = btoa(JSON.stringify({
      userId: user.id,
      workspaceId: workspace.id,
      clientId: selectedClient.id,
      redirectUrl: window.location.origin + "/accounts",
    }));
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!supabaseUrl) { alert("URL backend non configurato."); return; }
    const redirectUri = `${supabaseUrl}/functions/v1/meta-oauth-callback`;
    const appId = "1952475205378811";
    const scopes = [
      "instagram_basic","instagram_manage_insights","instagram_content_publish",
      "pages_show_list","pages_read_engagement","pages_read_user_content",
      "pages_manage_metadata","pages_manage_posts","business_management",
    ].join(",");
    const oauthParams = new URLSearchParams({
      client_id: appId, redirect_uri: redirectUri, scope: scopes, state,
      response_type: "code", auth_type: "reauthenticate", return_scopes: "true", enable_profile_selector: "true",
    });
    oauthParams.set("auth_nonce", crypto.randomUUID());
    window.open(`https://www.facebook.com/v21.0/dialog/oauth?${oauthParams.toString()}`, "_blank", "noopener,noreferrer");
  }, [user, selectedClient, currentWorkspace, bootstrapWorkspace]);

  const connectTikTok = useCallback(async () => {
    if (!user) { alert("Devi effettuare il login prima di collegare un account."); return; }
    if (!selectedClient) { alert("Seleziona prima un brand in alto a destra."); return; }
    let workspace = currentWorkspace;
    if (!workspace) {
      workspace = await bootstrapWorkspace();
      if (workspace) {
        setWorkspaces(prev => (prev.length > 0 ? prev : [workspace as Workspace]));
        setCurrentWorkspace(workspace);
      }
    }
    if (!workspace) { alert("Workspace non ancora caricato. Attendi qualche secondo e riprova."); return; }
    const state = btoa(JSON.stringify({
      userId: user.id,
      workspaceId: workspace.id,
      clientId: selectedClient.id,
      redirectUrl: window.location.origin + "/accounts",
    }));
    const backendUrl = import.meta.env.VITE_BACKEND_URL || "";
    if (!backendUrl) { alert("URL backend non configurato."); return; }
    // Use VITE_TIKTOK_REDIRECT_URI if set, otherwise use origin + /callback
    const redirectUri = encodeURIComponent(import.meta.env.VITE_TIKTOK_REDIRECT_URI || `${window.location.origin}/callback`);
    // Get TikTok client key - try direct fetch first, fallback to proxy
    let clientKey = "";
    try {
      const directResp = await fetch(`${backendUrl}/api/supabase-fn/tiktok-client-key`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const directData = await directResp.json();
      clientKey = directData?.client_key || "";
    } catch {
      const { data: keyData } = await invokeSupabaseFunction("tiktok-client-key", {});
      clientKey = keyData?.client_key || "";
    }
    if (!clientKey) { alert("TikTok Client Key non configurato."); return; }
    const scopes = "user.info.basic,user.info.stats,video.list,video.publish";
    window.open(`https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&scope=${scopes}&response_type=code&redirect_uri=${redirectUri}&state=${state}`, "_blank", "noopener,noreferrer");
  }, [user, selectedClient, currentWorkspace, bootstrapWorkspace]);

  return (
    <WorkspaceContext.Provider value={{
      workspaces, currentWorkspace, setCurrentWorkspace,
      clients, selectedClient, setSelectedClient,
      socialAccounts, selectedAccount, setSelectedAccount,
      loading, refetchAccounts, refetchClients, connectMeta, connectTikTok,
    }}>
      {children}
    </WorkspaceContext.Provider>
  );
}
