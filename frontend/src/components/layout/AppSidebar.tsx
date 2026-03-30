import { NavLink, useLocation } from "react-router-dom";
import { 
  BarChart3, PenTool, CalendarCheck,
  Wallet, ChevronLeft, LogOut, Globe, UserCircle, UsersRound, X,
  Info, KanbanSquare, Trophy, Scissors
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/i18n/LanguageContext";
import { SocialbaseLogo } from "@/components/SocialbaseLogo";
import { supabase } from "@/integrations/supabase/client";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { useWorkspace } from "@/hooks/useWorkspace";
import type { TranslationKey } from "@/i18n/translations";

const allNavItems: { labelKey: TranslationKey; icon: typeof UserCircle; path: string; pageKey?: string }[] = [
  { labelKey: "nav.accounts", icon: Globe, path: "/accounts", pageKey: "accounts" },
  { labelKey: "nav.dashboard", icon: BarChart3, path: "/dashboard", pageKey: "dashboard" },
  { labelKey: "nav.builder", icon: PenTool, path: "/builder", pageKey: "builder" },
  { labelKey: "nav.competitors" as TranslationKey, icon: Trophy, path: "/competitors", pageKey: "competitors" },
  { labelKey: "nav.video_analysis" as TranslationKey, icon: Scissors, path: "/video-analysis", pageKey: "video_analysis" },
  { labelKey: "nav.ped", icon: CalendarCheck, path: "/ped", pageKey: "ped" },
  { labelKey: "nav.workflow" as TranslationKey, icon: KanbanSquare, path: "/workflow", pageKey: "workflow" },
  { labelKey: "nav.collaborators", icon: UsersRound, path: "/collaborators", pageKey: "collaborators" },
];

export function AppSidebar({ mobileOpen, onMobileClose }: { mobileOpen?: boolean; onMobileClose?: () => void }) {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const { maxCredits } = usePlanLimits();
  const { selectedClient } = useWorkspace();
  const [visiblePages, setVisiblePages] = useState<string[] | null>(null);
  const tawkLoaded = useRef(false);

  // Pre-load Tawk.to widget (hidden) on mount
  useEffect(() => {
    if (tawkLoaded.current) return;
    tawkLoaded.current = true;
    (window as any).Tawk_API = (window as any).Tawk_API || {};
    (window as any).Tawk_API.onLoad = () => {
      if ((window as any).Tawk_API?.hideWidget) {
        (window as any).Tawk_API.hideWidget();
      }
    };
    (window as any).Tawk_LoadStart = new Date();
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://embed.tawk.to/69ab625d44500c1c344695d7/1jj2ngfob";
    s.charset = "UTF-8";
    s.setAttribute("crossorigin", "*");
    document.body.appendChild(s);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    supabase.from("profiles").select("avatar_url, credits").eq("user_id", user.id).single()
      .then(({ data }) => {
        setAvatarUrl(data?.avatar_url ?? null);
        setCredits(data?.credits ?? 0);
      });
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !selectedClient) { setVisiblePages(null); return; }
    supabase
      .from("client_collaborators")
      .select("visible_pages")
      .eq("client_id", selectedClient.id)
      .eq("user_id", user.id)
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setVisiblePages((data[0] as any).visible_pages || []);
        } else {
          setVisiblePages(null);
        }
      });
  }, [user?.id, selectedClient]);

  const navItems = visiblePages !== null
    ? allNavItems.filter(item => item.pageKey === "competitors" || (item.pageKey && visiblePages.includes(item.pageKey)))
    : allNavItems;

  const initials = user?.user_metadata?.full_name
    ? user.user_metadata.full_name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2)
    : user?.email?.slice(0, 2).toUpperCase() ?? "??";
  const displayName = user?.user_metadata?.full_name || user?.email || "Utente";

  const sidebarContent = (isMobile: boolean) => (
    <>
      {/* Logo */}
      <div className="flex items-center justify-between px-4 h-14 shrink-0">
        {collapsed && !isMobile ? (
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0 mx-auto">
            <span className="text-primary-foreground font-heading font-bold text-sm">S</span>
          </div>
        ) : (
          <SocialbaseLogo size="sm" variant="light" />
        )}
        {isMobile && (
          <button onClick={onMobileClose} className="text-sidebar-foreground hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* User + Profile link */}
      <div className="px-3 mb-3">
        <NavLink
          to="/profile"
          className={cn(
            "flex items-center gap-3 rounded-xl p-2.5 transition-all",
            location.pathname === "/profile"
              ? "bg-primary/10"
              : "hover:bg-white/[0.04]",
            collapsed && !isMobile && "justify-center"
          )}
        >
          <div className="w-8 h-8 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs font-medium text-sidebar-foreground">{initials}</span>
            )}
          </div>
          <AnimatePresence>
            {(!collapsed || isMobile) && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="overflow-hidden flex-1">
                <p className={cn("text-sm font-medium truncate", location.pathname === "/profile" ? "text-primary" : "text-sidebar-accent-foreground")}>{displayName}</p>
                <p className="text-xs text-sidebar-foreground/60 truncate">{user?.email}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </NavLink>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={isMobile ? onMobileClose : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 relative",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-white/[0.04]",
                collapsed && !isMobile && "justify-center px-0"
              )}
              data-testid={`nav-${item.pageKey}`}
            >
              <item.icon className="w-[18px] h-[18px] shrink-0" />
              <AnimatePresence>
                {(!collapsed || isMobile) && (
                  <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="whitespace-nowrap">
                    {t(item.labelKey)}
                  </motion.span>
                )}
              </AnimatePresence>
            </NavLink>
          );
        })}
      </nav>

      {/* Fixed bottom section */}
      <div className="mt-auto px-3 pt-2 pb-3 space-y-0.5">
        {/* Assistenza button */}
        <button
          onClick={() => {
            if ((window as any).Tawk_API?.maximize) {
              (window as any).Tawk_API.showWidget();
              (window as any).Tawk_API.maximize();
            }
          }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-white/[0.04]",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <Info className="w-[18px] h-[18px] shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.support" as any) || "Assistenza"}</span>}
        </button>

        {/* Credits */}
        <NavLink
          to="/credits"
          onClick={isMobile ? onMobileClose : undefined}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all",
            location.pathname === "/credits"
              ? "bg-primary/10 text-primary"
              : "text-sidebar-foreground/70 hover:text-sidebar-accent-foreground hover:bg-white/[0.04]",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <Wallet className="w-[18px] h-[18px] shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.credits")}</span>}
        </NavLink>
        
        {(!collapsed || isMobile) && (
          <div className="bg-white/[0.03] rounded-xl p-3 mt-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] text-sidebar-foreground/60">{t("nav.available_credits")}</span>
              <span className="text-sm font-bold text-primary">{credits ?? 0}</span>
            </div>
            <div className="w-full h-1 rounded-full bg-white/[0.05] overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${maxCredits > 0 ? Math.min(100, Math.round(((credits ?? 0) / maxCredits) * 100)) : 0}%` }} />
            </div>
            <NavLink
              to="/credits"
              onClick={isMobile ? onMobileClose : undefined}
              className="mt-2.5 w-full py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity text-center block"
            >
              {t("nav.upgrade")}
            </NavLink>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={async () => { await signOut(); window.location.href = "/"; }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sidebar-foreground/60 hover:text-destructive hover:bg-white/[0.04] transition-colors text-sm",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.logout")}</span>}
        </button>

        {/* Collapse toggle - desktop only */}
        {!isMobile && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center py-2 rounded-xl text-sidebar-foreground/40 hover:text-sidebar-accent-foreground hover:bg-white/[0.04] transition-colors"
          >
            <ChevronLeft className={cn("w-4 h-4 transition-transform", collapsed && "rotate-180")} />
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar — floating card */}
      <div className="hidden lg:block sticky top-0 h-screen p-3 z-30 shrink-0">
        <motion.aside
          animate={{ width: collapsed ? 72 : 248 }}
          transition={{ duration: 0.2, ease: "easeInOut" }}
          className="h-full flex flex-col rounded-2xl overflow-hidden"
          style={{
            background: "rgba(18, 18, 18, 0.92)",
            backdropFilter: "blur(24px) saturate(150%)",
            boxShadow: "0 4px 32px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.06)",
            border: "1px solid rgba(255,255,255,0.06)",
          }}
          data-testid="sidebar-floating"
        >
          {sidebarContent(false)}
        </motion.aside>
      </div>

      {/* Mobile sidebar overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
              onClick={onMobileClose}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="fixed left-3 top-3 bottom-3 w-[256px] flex flex-col z-50 lg:hidden overflow-hidden rounded-2xl"
              style={{
                background: "rgba(14, 14, 14, 0.92)",
                backdropFilter: "blur(24px) saturate(150%)",
                boxShadow: "0 8px 40px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.04)",
              }}
            >
              {sidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
