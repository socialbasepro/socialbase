import { supabase } from "@/integrations/supabase/client";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";

/**
 * Invoke a Supabase Edge Function through the local backend proxy.
 * This avoids CORS issues by routing the request server-to-server.
 */
export async function invokeSupabaseFunction<T = any>(
  functionName: string,
  body: Record<string, any>
): Promise<{ data: T | null; error: Error | null }> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    let session = sessionData?.session;
    if (!session?.access_token) {
      const { data: refreshed } = await supabase.auth.refreshSession();
      session = refreshed?.session ?? null;
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }

    const resp = await fetch(`${BACKEND_URL}/api/supabase-fn/${functionName}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { data: null, error: new Error(errText || `HTTP ${resp.status}`) };
    }

    const data = await resp.json();
    if (data?.error) {
      return { data: null, error: new Error(data.error) };
    }
    return { data: data as T, error: null };
  } catch (err: any) {
    return { data: null, error: err };
  }
}

/**
 * Get the streaming URL for a Supabase Edge Function through the proxy.
 */
export function getStreamUrl(functionName: string): string {
  return `${BACKEND_URL}/api/supabase-fn-stream/${functionName}`;
}

/**
 * Get auth headers for streaming requests.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
