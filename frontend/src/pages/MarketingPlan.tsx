import { useMemo, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Sparkles, Target, Calendar, Users, Loader2,
  Link2, TrendingUp, Shield, Zap, ChevronRight, Download,
  BarChart3, PieChart, AlertTriangle, FolderKanban
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { SaveToBrandProject } from "@/components/SaveToBrandProject";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip,
  ResponsiveContainer, PieChart as RePieChart, Pie, Cell, RadarChart,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend
} from "recharts";

type CompetitorAnalysis = {
  nome: string;
  punti_forza: string;
  punti_deboli: string;
  strategia_chiave: string;
  cosa_copiare: string;
};

type WeekContent = {
  settimana: number;
  tipo: string;
  descrizione: string;
  hook: string;
};

type MonthPlan = {
  titolo: string;
  obiettivo: string;
  azioni: string[];
  contenuti_settimana: WeekContent[];
};

type BudgetItem = {
  voce: string;
  percentuale: number;
  importo: string;
};

type KpiTarget = {
  kpi: string;
  attuale: string;
  target_mese1: string;
  target_mese2: string;
  target_mese3: string;
};

type RiskItem = {
  rischio: string;
  contromisura: string;
};

type MarketingResult = {
  analisi_competitor: CompetitorAnalysis[];
  posizionamento: string;
  piano_mese_1: MonthPlan;
  piano_mese_2: MonthPlan;
  piano_mese_3: MonthPlan;
  funnel_conversione: { top: string; middle: string; bottom: string };
  budget_allocation: BudgetItem[];
  kpis_target: KpiTarget[];
  hook_formulas: string[];
  rischi_e_contromisure: RiskItem[];
};

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(210, 70%, 55%)",
  "hsl(150, 60%, 45%)",
  "hsl(340, 65%, 50%)",
  "hsl(45, 80%, 50%)",
];

export default function MarketingPlan() {
  const [goal, setGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [audienceValues, setAudienceValues] = useState("");
  const [audienceAge, setAudienceAge] = useState("");
  const [audienceIncome, setAudienceIncome] = useState("");
  const [audienceHobbies, setAudienceHobbies] = useState("");
  const [audienceCircle, setAudienceCircle] = useState("");
  const [competitors, setCompetitors] = useState(["", "", ""]);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState<MarketingResult | null>(null);
  const { toast } = useToast();
  const { selectedClient } = useWorkspace();
  const { user } = useAuth();
  const { t, language } = useLanguage();

  // Brand Projects - filter by selected client like BrandProject page does
  const [brandProjects, setBrandProjects] = useState<{ id: string; title: string; ai_results: string[] | null }[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [loadedProjectContext, setLoadedProjectContext] = useState<string>("");

  useEffect(() => {
    if (!user?.id || !selectedClient?.id) { setBrandProjects([]); return; }
    supabase
      .from("brand_projects")
      .select("id, title, ai_results")
      .eq("user_id", user.id)
      .eq("client_id", selectedClient.id)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setBrandProjects(data as any);
      });
  }, [user?.id, selectedClient?.id]);

  const handleLoadProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    const project = brandProjects.find((p) => p.id === projectId);
    if (!project?.ai_results?.length) return;
    
    // Store full project context for AI generation
    const fullContext = project.ai_results.join("\n\n");
    setLoadedProjectContext(fullContext);

    try {
      const parsed = JSON.parse(project.ai_results[0]);
      if (parsed.target_audience) setAudienceValues(parsed.target_audience);
      if (parsed.tone_of_voice) setAudienceCircle(parsed.tone_of_voice);
      if (parsed.value_proposition && !goal) setGoal(parsed.value_proposition);
      if (parsed.positioning || parsed.posizionamento) {
        if (!goal) setGoal(parsed.positioning || parsed.posizionamento);
      }
      if (parsed.goal) setGoal(parsed.goal);
      toast({ title: t("marketing.project_loaded"), description: t("marketing.project_data_imported", { title: project.title }) });
    } catch {
      if (!goal) setGoal(fullContext.slice(0, 300));
      toast({ title: t("marketing.project_loaded"), description: t("marketing.project_context_imported", { title: project.title }) });
    }
  };
  const target = [
    audienceValues && `${t("marketing.values_label")}: ${audienceValues}`,
    audienceAge && `${t("marketing.age_label")}: ${audienceAge}`,
    audienceIncome && `${t("marketing.income_label")}: ${audienceIncome}`,
    audienceHobbies && `${t("marketing.hobbies_label")}: ${audienceHobbies}`,
    audienceCircle && `${t("marketing.circle_label")}: ${audienceCircle}`,
  ].filter(Boolean).join(". ");

  const canGenerate = useMemo(
    () =>
      goal.trim() &&
      startDate &&
      audienceAge.trim() &&
      competitors.filter((c) => c.trim()).length >= 1,
    [goal, startDate, audienceAge, competitors]
  );

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setLoading(true);

    try {
      // Try to fetch dashboard data
      let dashboardData: any = null;
      try {
        if (selectedClient) {
          const { data: accounts } = await supabase
            .from("social_accounts")
            .select("*")
            .eq("client_id", selectedClient.id)
            .limit(1);
          if (accounts && accounts.length > 0) {
            const account = accounts[0];
          await supabase.auth.refreshSession();
          const { data: analyticsData } = await supabase.functions.invoke("social-analytics", {
            body: { accountId: account.id, platform: account.platform },
          });
          if (analyticsData && !analyticsData.error) {
            dashboardData = {
              followers: analyticsData.followers_count,
              engagement_rate: analyticsData.engagement_rate,
              avg_reach: analyticsData.avg_reach,
              avg_likes: analyticsData.avg_likes,
              avg_comments: analyticsData.avg_comments,
            };
          }
        }
        }
      } catch {
        // No dashboard data available, continue without
      }

      const { data, error } = await supabase.functions.invoke("ai-content-generator", {
        body: {
          mode: "marketing",
          payload: {
            goal,
            start_date: startDate,
            duration: "3 mesi",
            target,
            competitors: competitors.filter((c) => c.trim()),
            dashboard_data: dashboardData,
            brand_project_context: loadedProjectContext || undefined,
          },
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setGenerated(data.result as MarketingResult);
      toast({ title: t("marketing.plan_generated"), description: t("marketing.plan_generated_desc") });
    } catch (error: any) {
      toast({
        title: t("marketing.generation_error"),
        description: error?.message || t("marketing.generation_error_desc"),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const downloadJSON = () => {
    if (!generated) return;
    const blob = new Blob([JSON.stringify(generated, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `marketing-plan-${startDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold">{t("marketing.title")}</h1>
        <p className="text-muted-foreground text-sm mt-1">
          {t("marketing.subtitle")}
        </p>
      </div>

      {!generated ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Parameters */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
            {/* Brand Project Loader */}
            {brandProjects.length > 0 && (
              <Card className="p-4 space-y-3">
                <Label className="flex items-center gap-2 text-sm font-semibold">
                  <FolderKanban className="w-4 h-4 text-primary" /> {t("marketing.load_from_project")}
                </Label>
                <Select value={selectedProjectId} onValueChange={handleLoadProject}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("marketing.select_saved_project")} />
                  </SelectTrigger>
                  <SelectContent>
                    {brandProjects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  {t("marketing.import_project_desc")}
                </p>
              </Card>
            )}

            <Card className="p-6 space-y-5">
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm font-semibold">
                  <Target className="w-4 h-4 text-primary" /> {t("marketing.specific_goal")}
                </Label>
                <Textarea
                  placeholder={t("marketing.goal_placeholder")}
                  rows={2}
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="resize-none"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm font-semibold">
                  <Calendar className="w-4 h-4 text-foreground" /> {t("marketing.start_date")}
                </Label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
            </Card>

            {/* Audience persona card */}
            <Card className="p-6 space-y-5">
              <h3 className="font-heading font-semibold flex items-center gap-2 text-sm">
                <Users className="w-4 h-4 text-primary" /> {t("marketing.your_client")}
              </h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t("marketing.values")}</Label>
                  <Input
                    placeholder={t("marketing.values_ph")}
                    value={audienceValues}
                    onChange={(e) => setAudienceValues(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t("marketing.age")}</Label>
                  <Input
                    placeholder={t("marketing.age_ph")}
                    value={audienceAge}
                    onChange={(e) => setAudienceAge(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t("marketing.income")}</Label>
                  <Input
                    placeholder={t("marketing.income_ph")}
                    value={audienceIncome}
                    onChange={(e) => setAudienceIncome(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs font-medium">{t("marketing.hobbies")}</Label>
                  <Input
                    placeholder={t("marketing.hobbies_ph")}
                    value={audienceHobbies}
                    onChange={(e) => setAudienceHobbies(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-medium">{t("marketing.circle")}</Label>
                <Input
                  placeholder={t("marketing.circle_ph")}
                  value={audienceCircle}
                  onChange={(e) => setAudienceCircle(e.target.value)}
                />
              </div>
            </Card>

            <Button className="w-full gap-2 h-12 text-sm font-semibold" onClick={handleGenerate} disabled={!canGenerate || loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {loading ? t("marketing.generating") : t("marketing.generate_plan")}
            </Button>
          </motion.div>

          {/* Right: Competitor Links */}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
            <Card className="p-6 space-y-5">
              <h3 className="font-heading font-semibold flex items-center gap-2">
                <Link2 className="w-4 h-4 text-primary" /> {t("marketing.competitors_title")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("marketing.competitors_desc")}
              </p>

              {competitors.map((comp, i) => (
                <div key={i} className="space-y-1.5">
                  <Label className="text-xs font-medium">Competitor {i + 1} {i === 0 && <span className="text-destructive">*</span>}</Label>
                  <Input
                    placeholder={
                      i === 0
                        ? "Es: https://instagram.com/competitor1"
                        : i === 1
                        ? "Es: https://youtube.com/@competitor2"
                        : "Es: https://www.competitor3.com"
                    }
                    value={comp}
                    onChange={(e) => {
                      const next = [...competitors];
                      next[i] = e.target.value;
                      setCompetitors(next);
                    }}
                  />
                </div>
              ))}

              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <h4 className="text-xs font-semibold mb-2 flex items-center gap-1.5">
                  <Zap className="w-3 h-3" /> {t("marketing.how_it_works")}
                </h4>
                <ul className="text-xs text-muted-foreground space-y-1.5">
                  <li className="flex items-start gap-1.5">
                    <ChevronRight className="w-3 h-3 mt-0.5 shrink-0" />
                    {t("marketing.how_1")}
                  </li>
                  <li className="flex items-start gap-1.5">
                    <ChevronRight className="w-3 h-3 mt-0.5 shrink-0" />
                    {t("marketing.how_2")}
                  </li>
                  <li className="flex items-start gap-1.5">
                    <ChevronRight className="w-3 h-3 mt-0.5 shrink-0" />
                    {t("marketing.how_3")}
                  </li>
                </ul>
              </div>
            </Card>
          </motion.div>
        </div>
      ) : (
        /* ===== GENERATED PLAN ===== */
        <AnimatePresence>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Top bar */}
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading font-bold text-lg">
                {t("marketing.plan_header", { date: startDate })}
              </h2>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={downloadJSON} className="gap-1.5">
                  <Download className="w-3.5 h-3.5" /> {t("marketing.download_json")}
                </Button>
                <SaveToBrandProject
                  title={`Marketing Plan — ${goal.slice(0, 40)}`}
                  data={{ ...generated, goal, startDate, target, competitors }}
                />
                <Button variant="ghost" size="sm" onClick={() => setGenerated(null)}>
                  {t("marketing.new_plan")}
                </Button>
              </div>
            </div>

            <Tabs defaultValue="competitor" className="space-y-4">
              <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
                <TabsTrigger value="competitor" className="text-xs gap-1"><Shield className="w-3 h-3" /> {t("marketing.tab_competitor")}</TabsTrigger>
                <TabsTrigger value="piano" className="text-xs gap-1"><Calendar className="w-3 h-3" /> {t("marketing.tab_plan")}</TabsTrigger>
                <TabsTrigger value="budget" className="text-xs gap-1"><PieChart className="w-3 h-3" /> {t("marketing.tab_budget")}</TabsTrigger>
                <TabsTrigger value="kpi" className="text-xs gap-1"><BarChart3 className="w-3 h-3" /> {t("marketing.tab_kpi")}</TabsTrigger>
                <TabsTrigger value="funnel" className="text-xs gap-1"><TrendingUp className="w-3 h-3" /> {t("marketing.tab_funnel")}</TabsTrigger>
                <TabsTrigger value="rischi" className="text-xs gap-1"><AlertTriangle className="w-3 h-3" /> {t("marketing.tab_risks")}</TabsTrigger>
              </TabsList>

              {/* ===== COMPETITOR TAB ===== */}
              <TabsContent value="competitor" className="space-y-4">
                <Card className="p-5">
                  <h3 className="font-heading font-semibold mb-1">🎯 {t("marketing.positioning")}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{generated.posizionamento}</p>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {generated.analisi_competitor?.map((comp, i) => (
                    <Card key={i} className="p-5 space-y-3">
                      <h4 className="font-semibold text-sm flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-primary-foreground" style={{ background: COLORS[i] }}>
                          {i + 1}
                        </div>
                        {comp.nome}
                      </h4>
                      <div className="space-y-2 text-xs">
                        <div className="p-2.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                          <span className="font-semibold text-emerald-600">{t("marketing.strengths")}:</span>
                          <p className="text-muted-foreground mt-0.5">{comp.punti_forza}</p>
                        </div>
                        <div className="p-2.5 rounded bg-destructive/10 border border-destructive/20">
                          <span className="font-semibold text-destructive">❌ {t("marketing.weaknesses")}:</span>
                          <p className="text-muted-foreground mt-0.5">{comp.punti_deboli}</p>
                        </div>
                        <div className="p-2.5 rounded bg-muted/50 border">
                          <span className="font-semibold">🧠 {t("marketing.key_strategy")}:</span>
                          <p className="text-muted-foreground mt-0.5">{comp.strategia_chiave}</p>
                        </div>
                        <div className="p-2.5 rounded bg-primary/5 border border-primary/20">
                          <span className="font-semibold text-primary">🔥 {t("marketing.what_to_copy")}:</span>
                          <p className="text-muted-foreground mt-0.5">{comp.cosa_copiare}</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>

                {generated.hook_formulas?.length > 0 && (
                  <Card className="p-5">
                    <h3 className="font-heading font-semibold mb-3">🎣 {t("marketing.hook_formulas")}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {generated.hook_formulas.map((h, i) => (
                        <div key={i} className="p-3 rounded-lg bg-muted/50 border text-sm flex items-start gap-2">
                          <span className="text-primary font-bold shrink-0">#{i + 1}</span>
                          <span className="text-muted-foreground">{h}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </TabsContent>

              {/* ===== PIANO 3 MESI TAB ===== */}
              <TabsContent value="piano" className="space-y-4">
                {[generated.piano_mese_1, generated.piano_mese_2, generated.piano_mese_3].map((month, mi) => (
                  <Card key={mi} className="p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold text-primary-foreground"
                        style={{ background: COLORS[mi] }}
                      >
                        M{mi + 1}
                      </div>
                      <div>
                        <h3 className="font-heading font-semibold text-sm">{month?.titolo}</h3>
                        <p className="text-xs text-muted-foreground">{month?.obiettivo}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold">{t("marketing.main_actions")}</h4>
                      <ul className="space-y-1">
                        {month?.azioni?.map((a, ai) => (
                          <li key={ai} className="text-xs text-muted-foreground flex items-start gap-1.5">
                            <ChevronRight className="w-3 h-3 mt-0.5 shrink-0 text-primary" />
                            {a}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {month?.contenuti_settimana?.length > 0 && (
                      <div>
                        <h4 className="text-xs font-semibold mb-2">{t("marketing.content_calendar")}</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                          {month.contenuti_settimana.map((w) => (
                            <div key={w.settimana} className="p-3 rounded-lg bg-muted/50 border space-y-1">
                              <div className="text-xs font-semibold">{t("marketing.week")} {w.settimana}</div>
                              <div className="text-[10px] uppercase tracking-wider text-primary font-medium">{w.tipo}</div>
                              <p className="text-xs text-muted-foreground">{w.descrizione}</p>
                              {w.hook && (
                                <p className="text-[11px] italic text-primary/80">🎣 "{w.hook}"</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                ))}
              </TabsContent>

              {/* ===== BUDGET TAB ===== */}
              <TabsContent value="budget">
                <Card className="p-5">
                  <h3 className="font-heading font-semibold mb-4">💰 {t("marketing.budget_allocation")}</h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RePieChart>
                          <Pie
                            data={generated.budget_allocation?.map((b, i) => ({
                              name: b.voce,
                              value: b.percentuale,
                              fill: COLORS[i % COLORS.length],
                            }))}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            outerRadius={100}
                            label={({ name, value }) => `${name} ${value}%`}
                          >
                            {generated.budget_allocation?.map((_, i) => (
                              <Cell key={i} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <ReTooltip />
                        </RePieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2">
                      {generated.budget_allocation?.map((b, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                            <span className="text-sm font-medium">{b.voce}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-semibold">{b.importo}</span>
                            <span className="text-xs text-muted-foreground ml-2">({b.percentuale}%)</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              </TabsContent>

              {/* ===== KPI TAB ===== */}
              <TabsContent value="kpi">
                <Card className="p-5 space-y-4">
                  <h3 className="font-heading font-semibold">📊 {t("marketing.kpi_targets")}</h3>

                  {generated.kpis_target?.length > 0 && (
                    <>
                      <div className="h-[350px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={generated.kpis_target.map((k) => ({
                              kpi: k.kpi,
                              [t("marketing.current_label")]: parseFloat(k.attuale.replace(/[^\d.]/g, "")) || 0,
                              [t("marketing.target_m1")]: parseFloat(k.target_mese1.replace(/[^\d.]/g, "")) || 0,
                              [t("marketing.target_m2")]: parseFloat(k.target_mese2.replace(/[^\d.]/g, "")) || 0,
                              [t("marketing.target_m3")]: parseFloat(k.target_mese3.replace(/[^\d.]/g, "")) || 0,
                            }))}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="kpi" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 10 }} />
                            <ReTooltip />
                            <Legend />
                            <Bar dataKey={t("marketing.current_label")} fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
                            <Bar dataKey={t("marketing.target_m1")} fill={COLORS[0]} radius={[4, 4, 0, 0]} />
                            <Bar dataKey={t("marketing.target_m2")} fill={COLORS[2]} radius={[4, 4, 0, 0]} />
                            <Bar dataKey={t("marketing.target_m3")} fill={COLORS[3]} radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left p-2 font-semibold">KPI</th>
                              <th className="text-center p-2 font-semibold">{t("marketing.current_label")}</th>
                              <th className="text-center p-2 font-semibold">{t("marketing.target_m1")}</th>
                              <th className="text-center p-2 font-semibold">{t("marketing.target_m2")}</th>
                              <th className="text-center p-2 font-semibold">{t("marketing.target_m3")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {generated.kpis_target.map((k, i) => (
                              <tr key={i} className="border-b last:border-0">
                                <td className="p-2 font-medium">{k.kpi}</td>
                                <td className="p-2 text-center text-muted-foreground">{k.attuale}</td>
                                <td className="p-2 text-center">{k.target_mese1}</td>
                                <td className="p-2 text-center">{k.target_mese2}</td>
                                <td className="p-2 text-center font-semibold text-primary">{k.target_mese3}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </Card>
              </TabsContent>

              {/* ===== FUNNEL TAB ===== */}
              <TabsContent value="funnel">
                <Card className="p-5 space-y-4">
                  <h3 className="font-heading font-semibold">🔄 {t("marketing.conversion_funnel")}</h3>
                  <div className="space-y-3">
                    {[
                      { label: t("marketing.top_awareness"), content: generated.funnel_conversione?.top, color: COLORS[0], width: "100%" },
                      { label: t("marketing.mid_consideration"), content: generated.funnel_conversione?.middle, color: COLORS[2], width: "75%" },
                      { label: t("marketing.bot_conversion"), content: generated.funnel_conversione?.bottom, color: COLORS[3], width: "50%" },
                    ].map((step, i) => (
                      <div key={i} className="flex items-start gap-4">
                        <div
                          className="rounded-lg p-4 text-primary-foreground shrink-0"
                          style={{ background: step.color, width: step.width, minWidth: 200 }}
                        >
                          <h4 className="text-xs font-bold mb-1">{step.label}</h4>
                          <p className="text-xs opacity-90">{step.content}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </TabsContent>

              {/* ===== RISCHI TAB ===== */}
              <TabsContent value="rischi">
                <Card className="p-5 space-y-3">
                  <h3 className="font-heading font-semibold">{t("marketing.risks_title")}</h3>
                  {generated.rischi_e_contromisure?.map((r, i) => (
                    <div key={i} className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/20 text-xs">
                        <span className="font-semibold text-destructive">{t("marketing.risk")}</span>
                        <p className="text-muted-foreground mt-0.5">{r.rischio}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-xs">
                        <span className="font-semibold text-emerald-600">{t("marketing.countermeasure")}</span>
                        <p className="text-muted-foreground mt-0.5">{r.contromisura}</p>
                      </div>
                    </div>
                  ))}
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
