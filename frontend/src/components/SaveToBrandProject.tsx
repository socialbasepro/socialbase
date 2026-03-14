import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FolderDown, Loader2, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";

interface SaveToBrandProjectProps {
  title: string;
  data: Record<string, any>;
  className?: string;
}

export function SaveToBrandProject({ title, data, className }: SaveToBrandProjectProps) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const { toast } = useToast();
  const { t } = useLanguage();

  const handleSave = async () => {
    if (!user || saved) return;
    if (!selectedClient) {
      toast({ title: t("save_project.select_brand"), description: t("save_project.select_brand_desc"), variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.from("brand_projects" as any).insert({
        user_id: user.id,
        client_id: selectedClient.id,
        title,
        ai_results: [JSON.stringify(data)],
        canvas_data: {},
      });
      if (error) throw error;
      setSaved(true);
      toast({ title: t("save_project.saved"), description: t("save_project.saved_desc", { title }) });
    } catch (e: any) {
      toast({ title: t("error"), description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Button
      onClick={handleSave}
      disabled={saving || saved}
      variant={saved ? "secondary" : "outline"}
      className={`gap-2 ${className || ""}`}
    >
      {saving ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : saved ? (
        <Check className="w-4 h-4" />
      ) : (
        <FolderDown className="w-4 h-4" />
      )}
      {saved ? t("save_project.saved_btn") : t("save_project.save")}
    </Button>
  );
}
