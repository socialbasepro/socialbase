import { supabase } from "@/integrations/supabase/client";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";

// ─── Supabase Edge Function Proxy ───

/**
 * Invoke a Supabase Edge Function through the local backend proxy.
 * Routes server-to-server, bypassing CORS restrictions.
 */
export async function invokeSupabaseFunction<T = any>(
  functionName: string,
  body: Record<string, any>
): Promise<{ data: T | null; error: Error | null }> {
  try {
    const headers = await getAuthHeaders();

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
 * Get auth headers for any backend/proxy request.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data: sessionData } = await supabase.auth.getSession();
  let session = sessionData?.session;
  if (!session?.access_token) {
    const { data: refreshed } = await supabase.auth.refreshSession();
    session = refreshed?.session ?? null;
  }
  return {
    "Content-Type": "application/json",
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
}

// ─── Backend API Client ───

/**
 * Call a local backend API endpoint with proper error handling.
 * Returns parsed JSON data or throws on failure.
 */
export async function callBackendApi<T = any>(
  path: string,
  body: Record<string, any>,
  method: "POST" | "GET" | "PUT" | "DELETE" = "POST"
): Promise<T> {
  const opts: RequestInit = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (method === "POST" || method === "PUT") {
    opts.body = JSON.stringify(body);
  }
  const resp = await fetch(`${BACKEND_URL}${path}`, opts);

  if (!resp.ok) {
    const errBody = await resp.text().catch(() => "");
    let message = `API error ${resp.status}`;
    try {
      const parsed = JSON.parse(errBody);
      message = parsed.detail || parsed.error || message;
    } catch {
      if (errBody) message = errBody;
    }
    throw new Error(message);
  }

  return resp.json();
}

// ─── Email API Helpers ───

export const emailApi = {
  sendWelcome: (recipient_email: string, full_name: string, confirmation_url: string) =>
    callBackendApi("/api/email/welcome", { recipient_email, full_name, confirmation_url }),

  sendCollaboratorInvite: (recipient_email: string, brand_name: string, role: string, inviter_name: string, app_url: string) =>
    callBackendApi("/api/email/collaborator-invite", { recipient_email, brand_name, role, inviter_name, app_url }),

  sendPedNotification: (emails: string[], brand_name: string, ped_url: string) =>
    callBackendApi("/api/email/ped-notification", { emails, brand_name, ped_url }),

  sendEmailChange: (recipient_email: string, new_email: string, confirmation_url: string) =>
    callBackendApi("/api/email/email-change", { recipient_email, new_email, confirmation_url }),

  sendNotification: (recipient_email: string, subject: string, title: string, message: string, action_url: string, action_text: string) =>
    callBackendApi("/api/email/notification", { recipient_email, subject, title, message, action_url, action_text }),

  sendAccountDeleted: (recipient_email: string, full_name: string) =>
    callBackendApi("/api/email/account-deleted", { recipient_email, full_name }),

  sendAffiliatePayout: (recipient_email: string, amount: number, status: string, paypal_email?: string) =>
    callBackendApi("/api/email/affiliate-payout", { recipient_email, amount, status, paypal_email }),

  sendAffiliateReferral: (recipient_email: string, referred_email: string, referral_status: string) =>
    callBackendApi("/api/email/affiliate-referral", { recipient_email, referred_email, referral_status }),
};
