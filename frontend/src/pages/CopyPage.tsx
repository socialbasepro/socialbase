import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Copy, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { invokeSupabaseFunction } from "@/lib/supabaseProxy";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { deductCredits } from "@/lib/deductCredits";

type GeneratedCopy = { hook: string; body: string; cta: string; hashtags: string[]; };

export default function CopyPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState("");
  const [contentType, setContentType] = useState("");
  const [tone, setTone] = useState("");
  const [openingCta, setOpeningCta] = useState("");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState<GeneratedCopy | null>(null);
  const { toast } = useToast();
  const { t } = useLanguage();

  const canGenerate = useMemo(() => username.trim() && contentType && tone && topic.trim(), [username, contentType, tone, topic]);

  const handleGenerate = async () => {
    if (!canGenerate || !user) return;
    setLoading(true);
    try {
      const ok = await deductCredits(user.id, "copy_generation");
      if (!ok) {
        toast({ title: t("credits.insufficient"), description: t("credits.insufficient_desc"), variant: "destructive" });
        setLoading(false);
        return;
      }
      const { data, error } = await invokeSupabaseFunction("ai-content-generator", {
        mode: "copy", payload: { username, contentType, tone, openingCta, topic },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setGenerated(data.result as GeneratedCopy);
      toast({ title: t("copy.copy_generated"), description: t("copy.ready") });
    } catch (error: any) {
      toast({ title: t("copy.generation_error"), description: error?.message || t("copy.generation_error_desc"), variant: "destructive" });
    } finally { setLoading(false); }
  };

  const copyText = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); toast({ title: `${label} ${t("copy.copied_label")}` }); }
    catch { toast({ title: t("copy.copy_error"), variant: "destructive" }); }
  };

  const fullCopy = generated ? `${generated.hook}\n\n${generated.body}\n\n${generated.cta}\n\n${generated.hashtags.join(" ")}` : "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">{t("copy.title")}</h1>
        <p className="text-muted-foreground text-sm mt-1">{t("copy.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6 space-y-5">
            <h3 className="font-heading font-semibold">{t("copy.parameters")}</h3>
            <div className="space-y-2">
              <Label>{t("copy.username")}</Label>
              <Input placeholder="@tuoaccount" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t("copy.content_type")}</Label>
              <Select value={contentType} onValueChange={setContentType}>
                <SelectTrigger><SelectValue placeholder={t("copy.select_type")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="carousel">Carousel</SelectItem>
                  <SelectItem value="reel">Reel</SelectItem>
                  <SelectItem value="story">Story</SelectItem>
                  <SelectItem value="post">{t("copy.single_post")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("copy.tone")}</Label>
              <Select value={tone} onValueChange={setTone}>
                <SelectTrigger><SelectValue placeholder={t("copy.select_tone")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="professionale">{t("copy.professional")}</SelectItem>
                  <SelectItem value="casual">{t("copy.casual")}</SelectItem>
                  <SelectItem value="bold">{t("copy.bold")}</SelectItem>
                  <SelectItem value="ispirazionale">{t("copy.inspirational")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("copy.initial_cta")}</Label>
              <Textarea placeholder={t("copy.initial_cta_ph")} rows={2} value={openingCta} onChange={(e) => setOpeningCta(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t("copy.topic")}</Label>
              <Textarea placeholder={t("copy.topic_ph")} rows={3} value={topic} onChange={(e) => setTopic(e.target.value)} />
            </div>
            <Button className="w-full gap-2" onClick={handleGenerate} disabled={!canGenerate || loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? t("copy.generating") : t("copy.generate")}
            </Button>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="p-6">
            <h3 className="font-heading font-semibold mb-4">{t("copy.generated_title")}</h3>
            {generated ? (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-primary uppercase tracking-wider">{t("copy.hook")}</span>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => copyText(generated.hook, "Hook")}><Copy className="w-3 h-3" /></Button>
                  </div>
                  <p className="text-sm">{generated.hook}</p>
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("copy.body")}</span>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => copyText(generated.body, t("copy.body"))}><Copy className="w-3 h-3" /></Button>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{generated.body}</p>
                </div>
                <div className="p-4 rounded-lg bg-success/5 border border-success/20">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-success uppercase tracking-wider">{t("copy.final_cta")}</span>
                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => copyText(generated.cta, "CTA")}><Copy className="w-3 h-3" /></Button>
                  </div>
                  <p className="text-sm">{generated.cta}</p>
                  {generated.hashtags.length > 0 && <p className="text-xs text-muted-foreground mt-2">{generated.hashtags.join(" ")}</p>}
                </div>
                <Button variant="outline" className="w-full gap-2 mt-2" onClick={() => copyText(fullCopy, t("copy.complete_copy"))}>
                  <Copy className="w-4 h-4" /> {t("copy_all")}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Sparkles className="w-10 h-10 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">{t("copy.fill_params")}</p>
              </div>
            )}
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
