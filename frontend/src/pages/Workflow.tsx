import { useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/hooks/useWorkspace";
import { supabase } from "@/integrations/supabase/client";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { it, enUS } from "date-fns/locale";
import {
  Plus, ChevronDown, ChevronRight, Calendar, Link2, Flag, User,
  CheckCircle2, Clock, Circle, Pencil, Trash2, ExternalLink, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";

import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface WorkflowTask {
  id: string;
  client_id: string;
  user_id: string;
  created_by: string;
  assigned_to_email: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  link_url: string | null;
  created_at: string;
  due_date: string | null;
  completed_at: string | null;
  updated_at: string;
}

const statusConfig: Record<string, { label: { it: string; en: string }; icon: typeof Circle; color: string }> = {
  todo: { label: { it: "Da fare", en: "To do" }, icon: Circle, color: "text-muted-foreground" },
  in_progress: { label: { it: "In corso", en: "In progress" }, icon: Clock, color: "text-amber-500" },
  completed: { label: { it: "Completata", en: "Completed" }, icon: CheckCircle2, color: "text-emerald-500" },
};

const priorityConfig: Record<string, { label: { it: string; en: string }; color: string }> = {
  low: { label: { it: "Bassa", en: "Low" }, color: "bg-muted text-muted-foreground" },
  medium: { label: { it: "Media", en: "Medium" }, color: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  high: { label: { it: "Alta", en: "High" }, color: "bg-destructive/15 text-destructive" },
};

export default function Workflow() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const { selectedClient } = useWorkspace();
  const [tasks, setTasks] = useState<WorkflowTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<WorkflowTask | null>(null);
  const [deleteTask, setDeleteTask] = useState<WorkflowTask | null>(null);
  const [filter, setFilter] = useState<string>("all");

  // Form state
  const [form, setForm] = useState({
    title: "", description: "", priority: "medium", assigned_to_email: "",
    link_url: "", due_date: null as Date | null,
  });

  const dateFnsLocale = language === "it" ? it : enUS;

  const fetchTasks = useCallback(async () => {
    if (!user?.id || !selectedClient) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("workflow_tasks")
      .select("*")
      .eq("client_id", selectedClient.id)
      .order("created_at", { ascending: false });
    if (!error && data) setTasks(data as unknown as WorkflowTask[]);
    setLoading(false);
  }, [user?.id, selectedClient]);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const openCreate = () => {
    setEditingTask(null);
    setForm({ title: "", description: "", priority: "medium", assigned_to_email: "", link_url: "", due_date: null });
    setDialogOpen(true);
  };

  const openEdit = (task: WorkflowTask) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || "",
      priority: task.priority,
      assigned_to_email: task.assigned_to_email || "",
      link_url: task.link_url || "",
      due_date: task.due_date ? new Date(task.due_date) : null,
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !user?.id || !selectedClient) return;
    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      priority: form.priority,
      assigned_to_email: form.assigned_to_email.trim() || null,
      link_url: form.link_url.trim() || null,
      due_date: form.due_date ? format(form.due_date, "yyyy-MM-dd") : null,
    };

    if (editingTask) {
      const { error } = await supabase.from("workflow_tasks").update(payload).eq("id", editingTask.id);
      if (error) { toast({ title: "Errore", description: error.message, variant: "destructive" }); return; }
      toast({ title: language === "it" ? "Task aggiornata" : "Task updated" });
    } else {
      const { error } = await supabase.from("workflow_tasks").insert({
        ...payload,
        client_id: selectedClient.id,
        user_id: user.id,
        created_by: user.id,
      });
      if (error) { toast({ title: "Errore", description: error.message, variant: "destructive" }); return; }
      // Send notification
      await supabase.from("notifications").insert({
        user_id: user.id,
        client_id: selectedClient.id,
        type: "task_created",
        title: language === "it" ? "Nuova task creata" : "New task created",
        body: payload.title,
      });
      toast({ title: language === "it" ? "Task creata!" : "Task created!" });
      // Send email notification if task is assigned to someone
      if (payload.assigned_to_email) {
        try {
          const { callBackendApi } = await import("@/lib/supabaseProxy");
          await callBackendApi("/api/email/collaborator-invite", {
            recipient_email: payload.assigned_to_email,
            brand_name: selectedClient.name,
            role: "task",
            inviter_name: user.user_metadata?.full_name || user.email || "Team",
            app_url: window.location.origin + "/workflow",
          });
        } catch { /* email is best-effort */ }
      }
    }
    setDialogOpen(false);
    fetchTasks();
  };

  const handleStatusChange = async (task: WorkflowTask, newStatus: string) => {
    const updates: Record<string, unknown> = { status: newStatus };
    if (newStatus === "completed") updates.completed_at = new Date().toISOString();
    else updates.completed_at = null;

    await supabase.from("workflow_tasks").update(updates).eq("id", task.id);

    if (newStatus === "completed") {
      await supabase.from("notifications").insert({
        user_id: task.user_id,
        client_id: task.client_id,
        type: "task_completed",
        title: language === "it" ? "Task completata" : "Task completed",
        body: task.title,
      });
    }
    fetchTasks();
  };

  const handleDelete = async () => {
    if (!deleteTask) return;
    await supabase.from("workflow_tasks").delete().eq("id", deleteTask.id);
    setDeleteTask(null);
    toast({ title: language === "it" ? "Task eliminata" : "Task deleted" });
    fetchTasks();
  };

  const filtered = filter === "all" ? tasks : tasks.filter(t => t.status === filter);

  if (!selectedClient) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <p className="text-muted-foreground">{language === "it" ? "Seleziona un brand per vedere le task" : "Select a brand to view tasks"}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Workflow</h1>
          <p className="text-sm text-muted-foreground">
            {language === "it" ? "Gestisci le task di produzione per questo brand" : "Manage production tasks for this brand"}
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          {language === "it" ? "Nuova Task" : "New Task"}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {["all", "todo", "in_progress", "completed"].map(s => (
          <Button
            key={s}
            variant={filter === s ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(s)}
            className="text-xs"
          >
            {s === "all" ? (language === "it" ? "Tutte" : "All") : statusConfig[s]?.label[language]}
          </Button>
        ))}
      </div>

      {/* Task list */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-16 bg-muted/40 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16">
          <Circle className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-muted-foreground">{language === "it" ? "Nessuna task trovata" : "No tasks found"}</p>
        </div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {filtered.map(task => {
              const isOpen = expandedId === task.id;
              const sc = statusConfig[task.status] || statusConfig.todo;
              const pc = priorityConfig[task.priority] || priorityConfig.medium;
              const StatusIcon = sc.icon;

              return (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  className="rounded-xl border border-border bg-card overflow-hidden"
                >
                  {/* Accordion header */}
                  <button
                    onClick={() => setExpandedId(isOpen ? null : task.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    <StatusIcon className={cn("w-5 h-5 shrink-0", sc.color)} />
                    <span className={cn("flex-1 text-sm font-medium truncate", task.status === "completed" && "line-through text-muted-foreground")}>
                      {task.title}
                    </span>
                    <Badge variant="outline" className={cn("text-[10px] shrink-0", pc.color)}>
                      {pc.label[language]}
                    </Badge>
                    {task.due_date && (
                      <span className="text-xs text-muted-foreground shrink-0 hidden sm:inline">
                        <Calendar className="w-3 h-3 inline mr-1" />
                        {format(new Date(task.due_date), "dd MMM", { locale: dateFnsLocale })}
                      </span>
                    )}
                    {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
                  </button>

                  {/* Expanded content */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-1 space-y-4 border-t border-border/50">
                          {/* Description */}
                          {task.description && (
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{task.description}</p>
                          )}

                          {/* Meta info */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            {task.assigned_to_email && (
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <User className="w-3.5 h-3.5" />
                                <span>{language === "it" ? "Assegnata a" : "Assigned to"}: <span className="text-foreground">{task.assigned_to_email}</span></span>
                              </div>
                            )}
                            {task.link_url && (
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Link2 className="w-3.5 h-3.5" />
                                <a href={task.link_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                                  {language === "it" ? "Link al lavoro" : "Work link"} <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Calendar className="w-3.5 h-3.5" />
                              <span>{language === "it" ? "Creata" : "Created"}: {format(new Date(task.created_at), "dd MMM yyyy", { locale: dateFnsLocale })}</span>
                            </div>
                            {task.due_date && (
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Flag className="w-3.5 h-3.5" />
                                <span>{language === "it" ? "Consegna" : "Due"}: <span className="text-foreground font-medium">{format(new Date(task.due_date), "dd MMM yyyy", { locale: dateFnsLocale })}</span></span>
                              </div>
                            )}
                            {task.completed_at && (
                              <div className="flex items-center gap-2 text-emerald-500">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{language === "it" ? "Completata il" : "Completed on"} {format(new Date(task.completed_at), "dd MMM yyyy", { locale: dateFnsLocale })}</span>
                              </div>
                            )}
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-2 flex-wrap pt-1">
                            <Select value={task.status} onValueChange={(v) => handleStatusChange(task, v)}>
                              <SelectTrigger className="w-auto h-8 text-xs gap-1">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {Object.entries(statusConfig).map(([key, val]) => (
                                  <SelectItem key={key} value={key}>{val.label[language]}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(task)} className="h-8 text-xs gap-1">
                              <Pencil className="w-3.5 h-3.5" /> {language === "it" ? "Modifica" : "Edit"}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setDeleteTask(task)} className="h-8 text-xs gap-1 text-destructive hover:text-destructive">
                              <Trash2 className="w-3.5 h-3.5" /> {language === "it" ? "Elimina" : "Delete"}
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Create/Edit dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingTask
                ? (language === "it" ? "Modifica Task" : "Edit Task")
                : (language === "it" ? "Nuova Task" : "New Task")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{language === "it" ? "Titolo" : "Title"} *</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder={language === "it" ? "Es. Shooting prodotti batch 1" : "E.g. Product shooting batch 1"} />
            </div>
            <div>
              <Label>{language === "it" ? "Descrizione" : "Description"}</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} placeholder={language === "it" ? "Dettagli sulla task..." : "Task details..."} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{language === "it" ? "Priorità" : "Priority"}</Label>
                <Select value={form.priority} onValueChange={v => setForm(f => ({ ...f, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(priorityConfig).map(([k, v]) => (
                      <SelectItem key={k} value={k}>{v.label[language]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{language === "it" ? "Data consegna" : "Due date"}</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-10", !form.due_date && "text-muted-foreground")}>
                      <Calendar className="w-4 h-4 mr-2" />
                      {form.due_date ? format(form.due_date, "dd MMM yyyy", { locale: dateFnsLocale }) : (language === "it" ? "Seleziona" : "Select")}
                      {form.due_date && (
                        <X className="w-3 h-3 ml-auto" onClick={e => { e.stopPropagation(); setForm(f => ({ ...f, due_date: null })); }} />
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={form.due_date || undefined}
                      onSelect={d => setForm(f => ({ ...f, due_date: d || null }))}
                      locale={dateFnsLocale}
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
            <div>
              <Label>{language === "it" ? "Assegnata a (email)" : "Assigned to (email)"}</Label>
              <Input type="email" value={form.assigned_to_email} onChange={e => setForm(f => ({ ...f, assigned_to_email: e.target.value }))} placeholder="collaboratore@email.com" />
            </div>
            <div>
              <Label>{language === "it" ? "Link al lavoro" : "Work link"}</Label>
              <Input value={form.link_url} onChange={e => setForm(f => ({ ...f, link_url: e.target.value }))} placeholder="https://..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>{language === "it" ? "Annulla" : "Cancel"}</Button>
            <Button onClick={handleSave} disabled={!form.title.trim()}>
              {editingTask ? (language === "it" ? "Salva" : "Save") : (language === "it" ? "Crea Task" : "Create Task")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTask} onOpenChange={(o) => !o && setDeleteTask(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{language === "it" ? "Eliminare questa task?" : "Delete this task?"}</AlertDialogTitle>
            <AlertDialogDescription>{language === "it" ? "Questa azione non può essere annullata." : "This action cannot be undone."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeleteTask(null)}>{language === "it" ? "Annulla" : "Cancel"}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {language === "it" ? "Elimina" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
