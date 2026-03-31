import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, XCircle } from "lucide-react";

/**
 * TikTok OAuth Callback Handler.
 * TikTok redirects to: /callback?code=xxx&state=yyy
 * This component forwards code+state to backend /api/tiktok-oauth-callback
 * which exchanges the code for a token and saves the account.
 */
export default function TikTokCallback() {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Connessione TikTok in corso...");

  useEffect(() => {
    const code = searchParams.get("code") || "";
    const state = searchParams.get("state") || "";
    const error = searchParams.get("error") || "";

    // Parse state for redirect URL
    let redirectUrl = "/accounts";
    try {
      const stateData = JSON.parse(atob(state));
      redirectUrl = stateData.redirectUrl || "/accounts";
    } catch { /* use default */ }

    if (error || !code) {
      setStatus("error");
      setMessage("Autorizzazione TikTok negata o annullata.");
      setTimeout(() => { window.location.href = redirectUrl; }, 2500);
      return;
    }

    // Forward to backend API (returns JSON, not redirect)
    const backendUrl = import.meta.env.VITE_BACKEND_URL || "";
    fetch(`${backendUrl}/api/tiktok-oauth-callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`)
      .then(async (res) => {
        const data = await res.json();
        if (data.success) {
          setStatus("success");
          setMessage(`Account TikTok @${data.username || ""} connesso!`);
          setTimeout(() => { window.location.href = data.redirect || redirectUrl; }, 1500);
        } else {
          setStatus("error");
          setMessage(data.error === "token_exchange_failed"
            ? "Scambio token TikTok fallito. Verifica il Redirect URI nel Developer Portal."
            : "Errore durante la connessione TikTok.");
          setTimeout(() => { window.location.href = data.redirect || redirectUrl; }, 3000);
        }
      })
      .catch((err) => {
        console.error("TikTok callback error:", err);
        setStatus("error");
        setMessage("Errore di rete. Riprova.");
        setTimeout(() => { window.location.href = redirectUrl; }, 3000);
      });
  }, [searchParams]);

  return (
    <div className="flex flex-col items-center justify-center h-screen gap-4 bg-background" data-testid="tiktok-callback">
      {status === "loading" && <Loader2 className="w-10 h-10 animate-spin text-primary" />}
      {status === "success" && <CheckCircle2 className="w-12 h-12 text-green-500" />}
      {status === "error" && <XCircle className="w-12 h-12 text-red-500" />}
      <p className="text-sm text-muted-foreground text-center max-w-xs">{message}</p>
    </div>
  );
}
