import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

/**
 * Handles Google OAuth callback from Emergent Auth.
 * URL format: /auth/callback#session_id=xxx
 * Exchanges session_id for JWT, then redirects to /dashboard.
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const hash = window.location.hash;
    const sessionId = new URLSearchParams(hash.replace("#", "?")).get("session_id");

    if (!sessionId) {
      navigate("/auth", { replace: true });
      return;
    }

    const API_BASE = import.meta.env.VITE_BACKEND_URL || "";

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/auth/google/callback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session_id: sessionId }),
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.detail || "Google login failed");
        }

        const data = await res.json();

        // Use the existing auth system to save session
        await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: "",
        });

        navigate("/dashboard", { replace: true });
      } catch (e: any) {
        console.error("Google OAuth callback error:", e);
        navigate("/auth", { replace: true });
      }
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-muted-foreground">Accesso in corso...</p>
      </div>
    </div>
  );
}
