import { useState, useCallback, useRef, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useAuth } from "./useAuth";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  url: string;
  thumbnailUrl: string;
  type: "image" | "video";
};

type GoogleDriveConfig = {
  apiKey: string;
  clientId: string;
};

export type DriveConnection = {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
};

let gapiLoaded = false;
let gisLoaded = false;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve();
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function useGoogleDrivePicker() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [config, setConfig] = useState<GoogleDriveConfig | null>(null);
  const [connection, setConnection] = useState<DriveConnection | null>(null);
  const [connectionLoading, setConnectionLoading] = useState(true);
  const tokenClientRef = useRef<any>(null);
  const accessTokenRef = useRef<string | null>(null);
  const resolvePickerRef = useRef<((files: DriveFile[]) => void) | null>(null);

  // Load config from edge function
  useEffect(() => {
    invokeSupabaseFunction("google-drive-config", {}).then(({ data, error }) => {
      if (!error && data) {
        setConfig(data as GoogleDriveConfig);
      }
    });
  }, []);

  // Load existing connection
  useEffect(() => {
    if (!user) { setConnectionLoading(false); return; }
    supabase
      .from("google_drive_connections" as any)
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setConnection(data as any);
        setConnectionLoading(false);
      });
  }, [user]);

  const saveConnection = useCallback(async (email: string, displayName?: string) => {
    if (!user) return;
    // Delete existing first (max 1)
    await supabase.from("google_drive_connections" as any).delete().eq("user_id", user.id);
    const { data } = await supabase
      .from("google_drive_connections" as any)
      .insert({ user_id: user.id, email, display_name: displayName || null } as any)
      .select("*")
      .single();
    if (data) setConnection(data as any);
  }, [user]);

  const disconnectDrive = useCallback(async () => {
    if (!user) return;
    await supabase.from("google_drive_connections" as any).delete().eq("user_id", user.id);
    setConnection(null);
    accessTokenRef.current = null;
    // Reset GIS so next connect gets fresh consent
    gisLoaded = false;
    tokenClientRef.current = null;
  }, [user]);

  const initGapi = useCallback(async () => {
    if (!config) return;
    await loadScript("https://apis.google.com/js/api.js");
    await loadScript("https://accounts.google.com/gsi/client");

    if (!gapiLoaded) {
      await new Promise<void>((resolve) => {
        (window as any).gapi.load("picker", () => {
          gapiLoaded = true;
          resolve();
        });
      });
    }

    if (!gisLoaded) {
      tokenClientRef.current = (window as any).google.accounts.oauth2.initTokenClient({
        client_id: config.clientId,
        scope: "https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile",
        callback: async (response: any) => {
          if (response.access_token) {
            accessTokenRef.current = response.access_token;
            // Fetch user info to save connection
            try {
              const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
                headers: { Authorization: `Bearer ${response.access_token}` },
              });
              const info = await res.json();
              if (info.email) {
                await saveConnection(info.email, info.name);
              }
            } catch (e) {
              console.error("Failed to fetch Google user info", e);
            }
            showPicker();
          }
        },
        ux_mode: "popup",
      });
      gisLoaded = true;
    }
  }, [config, saveConnection]);

  const showPicker = useCallback(() => {
    if (!config || !accessTokenRef.current) return;

    const view = new (window as any).google.picker.DocsView()
      .setIncludeFolders(true)
      .setMimeTypes("image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm")
      .setSelectFolderEnabled(false);

    const picker = new (window as any).google.picker.PickerBuilder()
      .addView(view)
      .setOAuthToken(accessTokenRef.current)
      .setDeveloperKey(config.apiKey)
      .setMaxItems(20)
      .enableFeature((window as any).google.picker.Feature.MULTISELECT_ENABLED)
      .setCallback((data: any) => {
        if (data.action === (window as any).google.picker.Action.PICKED) {
          const files: DriveFile[] = data.docs.map((doc: any) => {
            const isVideo = doc.mimeType?.startsWith("video/");
            return {
              id: doc.id,
              name: doc.name,
              mimeType: doc.mimeType,
              url: `https://drive.google.com/uc?id=${doc.id}&export=download`,
              thumbnailUrl: `https://drive.google.com/thumbnail?id=${doc.id}&sz=w200`,
              type: isVideo ? "video" : "image",
            };
          });
          resolvePickerRef.current?.(files);
        } else if (data.action === (window as any).google.picker.Action.CANCEL) {
          resolvePickerRef.current?.([]);
        }
        setLoading(false);
      })
      .setTitle("Seleziona media da Google Drive")
      .build();

    picker.setVisible(true);
  }, [config]);

  const openPicker = useCallback(async (): Promise<DriveFile[]> => {
    if (!config) {
      throw new Error("Configurazione Google Drive non disponibile");
    }

    setLoading(true);

    return new Promise(async (resolve) => {
      resolvePickerRef.current = resolve;

      await initGapi();

      if (accessTokenRef.current) {
        showPicker();
      } else {
        tokenClientRef.current?.requestAccessToken({ prompt: "consent" });
      }
    });
  }, [config, initGapi, showPicker]);

  const downloadDriveFile = useCallback(async (fileId: string): Promise<Blob> => {
    if (!accessTokenRef.current) {
      throw new Error("Sessione Google Drive scaduta. Riapri il picker e seleziona di nuovo i media.");
    }

    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: {
        Authorization: `Bearer ${accessTokenRef.current}`,
      },
    });

    if (!response.ok) {
      throw new Error("Impossibile scaricare il file da Google Drive.");
    }

    return await response.blob();
  }, []);

  return {
    openPicker,
    loading,
    ready: !!config,
    connection,
    connectionLoading,
    disconnectDrive,
    downloadDriveFile,
  };
}

