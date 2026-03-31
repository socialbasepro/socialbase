import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { WorkspaceProvider } from "@/hooks/useWorkspace";
import { AppLayout } from "@/components/layout/AppLayout";
import ErrorBoundary from "@/components/ErrorBoundary";
import Landing from "./pages/Landing";
import Dashboard from "./pages/Dashboard";
import Builder from "./pages/Builder";
import Profile from "./pages/Profile";
import PED from "./pages/PED";
import Credits from "./pages/Credits";
import Accounts from "./pages/Accounts";
import Collaborators from "./pages/Collaborators";
import Affiliates from "./pages/Affiliates";
import Competitors from "./pages/Competitors";
import BrandProfile from "./pages/BrandProfile";
import TikTokDashboard from "./pages/TikTokDashboard";

import Auth from "./pages/Auth";
import AuthCallback from "./pages/AuthCallback";
import TikTokCallback from "./pages/TikTokCallback";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false, // Prevent refetch that might cause re-renders
      staleTime: 30000, // Cache data for 30 seconds
    },
  },
});

// Check localStorage as fallback for race conditions with React state
function hasStoredSession(): boolean {
  try {
    const raw = localStorage.getItem("sb-session");
    if (!raw) return false;
    const s = JSON.parse(raw);
    const payload = JSON.parse(atob(s.access_token.split(".")[1]));
    return payload.exp * 1000 > Date.now();
  } catch { return false; }
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Caricamento...</p></div>;
  if (!session && !hasStoredSession()) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

function AuthRoute() {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Caricamento...</p></div>;
  if (session || hasStoredSession()) return <Navigate to="/accounts" replace />;
  return <Auth />;
}

function LandingRoute() {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><p className="text-muted-foreground">Caricamento...</p></div>;
  if (session || hasStoredSession()) return <Navigate to="/accounts" replace />;
  return <Landing />;
}

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <LanguageProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingRoute />} />
                <Route path="/auth" element={<AuthRoute />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/callback" element={<TikTokCallback />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                <Route element={<ProtectedRoute><WorkspaceProvider><AppLayout /></WorkspaceProvider></ProtectedRoute>}>
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/builder" element={<ErrorBoundary><Builder /></ErrorBoundary>} />
                  <Route path="/pubblicazioni" element={<PED />} />
                  <Route path="/credits" element={<Credits />} />
                  <Route path="/accounts" element={<Accounts />} />
                  <Route path="/collaborators" element={<Collaborators />} />
                  <Route path="/affiliates" element={<Affiliates />} />
                  <Route path="/competitors" element={<Competitors />} />
                  <Route path="/brand-profile" element={<BrandProfile />} />
                  <Route path="/tiktok" element={<TikTokDashboard />} />
                  <Route path="/video-analysis" element={<Navigate to="/competitors?tab=analysis" replace />} />
                  
                </Route>
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </LanguageProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
