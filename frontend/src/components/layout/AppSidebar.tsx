import { NavLink, useLocation } from "react-router-dom";
import { 
  BarChart3, PenTool, CalendarCheck,
  Wallet, ChevronLeft, LogOut, Globe, UserCircle, UsersRound, X,
  Info, KanbanSquare, Trophy, Bell
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useRef } from "react";
import { callBackendApi } from "@/lib/supabaseProxy";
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
  { labelKey: "nav.ped", icon: CalendarCheck, path: "/ped", pageKey: "ped" },
  { labelKey: "nav.competitors" as TranslationKey, icon: Trophy, path: "/competitors", pageKey: "competitors" },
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
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  // Pre-load Tawk.to widget (hidden) on mount
  useEffect(() => {
    if (tawkLoaded.current) return;
    tawkLoaded.current = true;
    (window as any).Tawk_API = (window as any).Tawk_API || {};
    (window as any).Tawk_API.onLoad = () => {
      // Hide widget on load - user will open via button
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

  // Check if user is a collaborator and get visible_pages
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
          setVisiblePages(null); // not a collaborator, show all
        }
      });
  }, [user?.id, selectedClient]);

  // Poll for unread notifications
  useEffect(() => {
    if (!user?.id) return;
    const fetchNotifs = async () => {
      try {
        const countRes = await callBackendApi<{ count: number }>(`/api/notifications/unread/${user.id}`, {});
        setUnreadCount(countRes?.count || 0);
      } catch { /* ignore */ }
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 60000); // poll every minute
    return () => clearInterval(interval);
  }, [user?.id]);

  const loadNotifications = async () => {
    if (!user?.id) return;
    try {
      const items = await callBackendApi<any[]>(`/api/notifications/list/${user.id}`, {});
      setNotifications(items || []);
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    if (!user?.id) return;
    try {
      await callBackendApi("/api/notifications/mark-read", { user_id: user.id, mark_all: true });
      setUnreadCount(0);
      setNotifications(n => n.map(x => ({ ...x, read: true })));
    } catch { /* ignore */ }
  };

  // Filter nav items based on collaborator permissions
  // "competitors" is always visible regardless of collaborator permissions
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
      <div className="flex items-center justify-between px-5 h-16 shrink-0">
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
      <div className="px-4 mb-4">
        <NavLink
          to="/profile"
          className={cn(
            "flex items-center gap-3 rounded-lg p-2 transition-colors",
            location.pathname === "/profile"
              ? "bg-primary/10"
              : "hover:bg-sidebar-accent",
            collapsed && !isMobile && "justify-center"
          )}
        >
          <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center shrink-0 overflow-hidden">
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
                <p className="text-xs text-sidebar-foreground truncate">{user?.email}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </NavLink>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={isMobile ? onMobileClose : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
                isActive
                  ? "bg-primary/10 text-primary"
                  : "text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent",
                collapsed && !isMobile && "justify-center px-0"
              )}
            >
              <item.icon className="w-5 h-5 shrink-0" />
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

      {/* Fixed bottom section with separator */}
      <div className="mt-auto px-3 pt-3 pb-3 space-y-1" style={{boxShadow:"0 -1px 0 rgba(255,255,255,0.03)"}}>
        {/* Notification bell */}
        <div className="relative">
          <button
            onClick={() => { setShowNotifs(!showNotifs); if (!showNotifs) loadNotifications(); }}
            className={cn(
              "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent relative",
              collapsed && !isMobile && "justify-center px-0"
            )}
            data-testid="notification-bell"
          >
            <div className="relative">
              <Bell className="w-5 h-5 shrink-0" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-[10px] font-bold text-primary-foreground flex items-center justify-center">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </div>
            {(!collapsed || isMobile) && <span>Notifiche</span>}
          </button>

          {/* Notification dropdown */}
          <AnimatePresence>
            {showNotifs && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="absolute bottom-full left-0 mb-2 w-72 max-h-80 bg-popover border border-border rounded-xl shadow-2xl overflow-hidden z-50"
                data-testid="notification-dropdown"
              >
                <div className="flex items-center justify-between px-3 py-2 border-b border-border/50">
                  <span className="text-xs font-semibold">Notifiche</span>
                  {unreadCount > 0 && (
                    <button onClick={markAllRead} className="text-[10px] text-primary hover:underline">Segna lette</button>
                  )}
                </div>
                <div className="overflow-y-auto max-h-60">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">Nessuna notifica</div>
                  ) : (
                    notifications.slice(0, 20).map((n: any) => (
                      <div key={n.id} className={cn("px-3 py-2.5 border-b border-border/30 hover:bg-muted/30 transition-colors", !n.read && "bg-primary/5")}>
                        <p className="text-xs font-medium">{n.title}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2 whitespace-pre-line">{n.message}</p>
                        <p className="text-[9px] text-muted-foreground/60 mt-1">{n.created_at ? new Date(n.created_at).toLocaleString("it-IT") : ""}</p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Assistenza button */}
        <button
          onClick={() => {
            if ((window as any).Tawk_API?.maximize) {
              (window as any).Tawk_API.showWidget();
              (window as any).Tawk_API.maximize();
            }
          }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <Info className="w-5 h-5 shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.support" as any) || "Assistenza"}</span>}
        </button>

        {/* Credits */}
        <NavLink
          to="/credits"
          onClick={isMobile ? onMobileClose : undefined}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
            location.pathname === "/credits"
              ? "bg-primary/10 text-primary"
              : "text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent",
            collapsed && !isMobile && "justify-center px-0"
          )}
        >
          <Wallet className="w-5 h-5 shrink-0" />
          {(!collapsed || isMobile) && <span>{t("nav.credits")}</span>}
        </NavLink>
        
        {(!collapsed || isMobile) && (
          <div className="bg-sidebar-accent rounded-lg p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-sidebar-foreground">{t("nav.available_credits")}</span>
              <span className="text-sm font-bold text-primary">{credits ?? 0}</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${maxCredits > 0 ? Math.min(100, Math.round(((credits ?? 0) / maxCredits) * 100)) : 0}%` }} />
            </div>
            <NavLink
              to="/credits"
              onClick={isMobile ? onMobileClose : undefined}
              className="mt-3 w-full py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-opacity text-center block"
            >
              {t("nav.upgrade")}
            </NavLink>
          </div>
        )}

        {/* Logout */}
        <button
          onClick={async () => { await signOut(); window.location.href = "/"; }}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sidebar-foreground hover:text-destructive hover:bg-sidebar-accent transition-colors text-sm",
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
            className="w-full flex items-center justify-center py-2 rounded-lg text-sidebar-foreground hover:text-sidebar-accent-foreground hover:bg-sidebar-accent transition-colors"
          >
            <ChevronLeft className={cn("w-4 h-4 transition-transform", collapsed && "rotate-180")} />
          </button>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <motion.aside
        animate={{ width: collapsed ? 72 : 260 }}
        transition={{ duration: 0.2, ease: "easeInOut" }}
        className="sidebar-gradient hidden lg:flex flex-col h-screen sticky top-0 z-30 overflow-hidden"
        style={{boxShadow: "1px 0 0 rgba(255,255,255,0.03)"}}
      >
        {sidebarContent(false)}
      </motion.aside>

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
              className="sidebar-gradient fixed left-0 top-0 bottom-0 w-[260px] flex flex-col z-50 lg:hidden overflow-hidden"
            >
              {sidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
