import { Outlet, useLocation } from "react-router-dom";
import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";
import { PageTransition } from "./PageTransition";

const fullWidthRoutes = ["/builder", "/video-analysis"];

export function AppLayout() {
  const location = useLocation();
  const isFullWidth = fullWidthRoutes.includes(location.pathname);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AppSidebar mobileOpen={mobileMenuOpen} onMobileClose={() => setMobileMenuOpen(false)} />
      <div className="flex-1 flex flex-col overflow-auto min-w-0">
        <TopBar onMenuToggle={() => setMobileMenuOpen(true)} />
        <main className="flex-1">
          <AnimatePresence mode="wait">
            <PageTransition key={location.pathname}>
              {isFullWidth ? (
                <Outlet />
              ) : (
                <div className="px-4 py-5 sm:p-6 lg:p-8 max-w-7xl mx-auto">
                  <Outlet />
                </div>
              )}
            </PageTransition>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
