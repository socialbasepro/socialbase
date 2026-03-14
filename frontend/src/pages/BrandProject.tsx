import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Sparkles, Trash2, Calendar, Loader2, Download, Eye, Fingerprint, ArrowLeft, Layers, RotateCcw, Trash } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { BrandIdResults } from "@/components/brand-id/BrandIdResults";
import type { BrandData } from "@/components/brand-id/types";
import { useLanguage } from "@/i18n/LanguageContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

type BrandProject = { id: string; title: string; ai_results: string[]; canvas_data: any; created_at: string; deleted_at: string | null; };

export default function BrandProjectPage() {
  const [projects, setProjects] = useState<BrandProject[]>([]);
  const [trashedProjects, setTrashedProjects] = useState<BrandProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingProject, setViewingProject] = useState<{ brandData: BrandData; logoUrl: string | null; mockups: string[] } | null>(null);
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const { t, language } = useLanguage();
  const locale = language === "en" ? "en-GB" : "it-IT";

  const fetchProjects = async () => {
    if (!user || !selectedClient) { setProjects([]); setTrashedProjects([]); setLoading(false); return; }
    setLoading(true);

    const [activeRes, trashedRes] = await Promise.all([
      supabase.from("brand_projects" as any).select("*").eq("user_id", user.id).eq("client_id", selectedClient.id).is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("brand_projects" as any).select("*").eq("user_id", user.id).eq("client_id", selectedClient.id).not("deleted_at", "is", null).order("deleted_at", { ascending: false }),
    ]);

    if (!activeRes.error && activeRes.data) setProjects(activeRes.data as unknown as BrandProject[]);
    if (!trashedRes.error && trashedRes.data) setTrashedProjects(trashedRes.data as unknown as BrandProject[]);
    setLoading(false);
  };

  useEffect(() => { fetchProjects(); }, [user, selectedClient]);

  const handleSoftDelete = async (id: string) => {
    const { error } = await supabase.from("brand_projects" as any).update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    if (error) { toast({ title: t("error"), description: t("brand_project.delete_error"), variant: "destructive" }); }
    else {
      const project = projects.find((p) => p.id === id);
      if (project) {
        setProjects((p) => p.filter((x) => x.id !== id));
        setTrashedProjects((prev) => [{ ...project, deleted_at: new Date().toISOString() }, ...prev]);
      }
      toast({ title: t("brand_project.moved_to_trash") });
    }
  };

  const handleRestore = async (id: string) => {
    const { error } = await supabase.from("brand_projects" as any).update({ deleted_at: null } as any).eq("id", id);
    if (error) { toast({ title: t("error"), description: t("brand_project.restore_error"), variant: "destructive" }); }
    else {
      const project = trashedProjects.find((p) => p.id === id);
      if (project) {
        setTrashedProjects((p) => p.filter((x) => x.id !== id));
        setProjects((prev) => [{ ...project, deleted_at: null }, ...prev]);
      }
      toast({ title: t("brand_project.restored") });
    }
  };

  const handlePermanentDelete = async (id: string) => {
    const { error } = await supabase.from("brand_projects" as any).delete().eq("id", id);
    if (error) { toast({ title: t("error"), description: t("brand_project.delete_error"), variant: "destructive" }); }
    else {
      setTrashedProjects((p) => p.filter((x) => x.id !== id));
      toast({ title: t("brand_project.permanently_deleted") });
    }
  };

  const [viewingBuilderProject, setViewingBuilderProject] = useState<{ title: string; aiResults: string[]; canvasData: any } | null>(null);

  const isBrandIdProject = (project: BrandProject): boolean => {
    try {
      if (!project.ai_results || project.ai_results.length === 0) return false;
      const parsed = JSON.parse(project.ai_results[0]);
      return parsed.brand_name && parsed.brand_colors;
    } catch { return false; }
  };

  const handleView = (project: BrandProject) => {
    if (isBrandIdProject(project)) {
      try {
        const parsed = JSON.parse(project.ai_results[0]);
        const { mockups, logoUrl, ...brandData } = parsed;
        setViewingProject({ brandData: brandData as BrandData, logoUrl: logoUrl || null, mockups: mockups || [] });
      } catch { toast({ title: t("error"), description: t("brand_project.view_error"), variant: "destructive" }); }
    } else {
      setViewingBuilderProject({ title: project.title, aiResults: project.ai_results || [], canvasData: project.canvas_data });
    }
  };

  if (viewingBuilderProject) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-heading font-bold">{viewingBuilderProject.title}</h1>
            <p className="text-muted-foreground text-sm mt-1">{t("brand_project.ai_analysis")}</p>
          </div>
          <Button variant="outline" onClick={() => setViewingBuilderProject(null)}>
            <ArrowLeft className="w-4 h-4 mr-2" /> {t("back")}
          </Button>
        </div>
        {viewingBuilderProject.aiResults.map((result, i) => (
          <Card key={i} className="p-5">
            <div className="prose prose-sm max-w-none dark:prose-invert whitespace-pre-wrap text-sm text-muted-foreground leading-relaxed">{result}</div>
          </Card>
        ))}
      </div>
    );
  }

  if (viewingProject) {
    return <BrandIdResults brandData={viewingProject.brandData} logoUrl={viewingProject.logoUrl} mockups={viewingProject.mockups} onReset={() => setViewingProject(null)} />;
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  const renderProjectCard = (project: BrandProject, i: number, isTrashed: boolean) => (
    <motion.div key={project.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
      <Card className={`p-0 overflow-hidden ${isTrashed ? "opacity-70" : ""}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-4 sm:px-5 gap-3 sm:gap-0">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              {isBrandIdProject(project) ? <Fingerprint className="w-6 h-6 sm:w-5 sm:h-5 text-primary" /> : <Layers className="w-6 h-6 sm:w-5 sm:h-5 text-primary" />}
            </div>
            <div>
              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1 ${isBrandIdProject(project) ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                {isBrandIdProject(project) ? "Brand ID" : "Builder"}
              </span>
              <h3 className="font-heading font-semibold text-base sm:text-sm">{project.title}</h3>
              <div className="flex items-center gap-1.5 text-sm sm:text-xs text-muted-foreground mt-1 sm:mt-0.5">
                <Calendar className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                {new Date(project.created_at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isTrashed ? (
              <>
                <Button variant="ghost" size="sm" onClick={() => handleRestore(project.id)} title="Ripristina">
                  <RotateCcw className="w-4 h-4 text-primary" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" title="Elimina definitivamente">
                      <Trash className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                   <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t("brand_project.confirm_delete")}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t("brand_project.confirm_delete_desc")}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handlePermanentDelete(project.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        {t("brand_project.delete_permanently")}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => handleView(project)} title={t("download")}><Download className="w-4 h-4" /></Button>
                <Button variant="ghost" size="sm" onClick={() => handleView(project)} title={t("view")}><Eye className="w-4 h-4" /></Button>
                <ConfirmDeleteDialog
                  onConfirm={() => handleSoftDelete(project.id)}
                  trigger={
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" title={t("delete")}><Trash2 className="w-4 h-4" /></Button>
                  }
                />
              </>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-heading font-bold">{t("brand_project.title")}</h1>
        <p className="text-muted-foreground text-sm mt-2">{t("brand_project.subtitle")}</p>
      </div>

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active" className="gap-1.5">
            <Layers className="w-3.5 h-3.5" /> {t("brand_project.projects_tab")} ({projects.length})
          </TabsTrigger>
          <TabsTrigger value="trash" className="gap-1.5">
            <Trash2 className="w-3.5 h-3.5" /> {t("brand_project.trash_tab")} ({trashedProjects.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4">
          {projects.length === 0 ? (
            <Card className="p-12 text-center">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4"><Sparkles className="w-7 h-7 text-primary" /></div>
              <h3 className="font-heading font-semibold mb-1">{t("brand_project.no_projects")}</h3>
              <p className="text-sm text-muted-foreground">{t("brand_project.no_projects_desc")}</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {projects.map((project, i) => renderProjectCard(project, i, false))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="trash" className="mt-4">
          {trashedProjects.length === 0 ? (
            <Card className="p-12 text-center">
             <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4"><Trash2 className="w-7 h-7 text-muted-foreground" /></div>
              <h3 className="font-heading font-semibold mb-1">{t("brand_project.trash_empty")}</h3>
              <p className="text-sm text-muted-foreground">{t("brand_project.trash_empty_desc")}</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {trashedProjects.map((project, i) => renderProjectCard(project, i, true))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
