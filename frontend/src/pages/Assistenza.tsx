import { useState } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Send, CheckCircle, LifeBuoy, Mail, MessageSquare } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { callBackendApi } from "@/lib/supabaseProxy";
import { useToast } from "@/hooks/use-toast";

const CATEGORIES = [
  { value: "bug", label: "Bug / Errore tecnico" },
  { value: "account", label: "Problema account" },
  { value: "billing", label: "Pagamenti / Fatturazione" },
  { value: "feature", label: "Richiesta funzionalità" },
  { value: "other", label: "Altro" },
];

export default function Assistenza() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim() || !category) {
      toast({ title: "Compila tutti i campi", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      await callBackendApi("/api/support/ticket", {
        email: user?.email || "",
        name: user?.user_metadata?.full_name || user?.email || "",
        subject: subject.trim(),
        category,
        message: message.trim(),
      });
      setSent(true);
      toast({ title: "Ticket inviato con successo!" });
    } catch (e: any) {
      toast({ title: "Errore invio", description: e.message, variant: "destructive" });
    }
    setSending(false);
  };

  if (sent) {
    return (
      <div className="max-w-lg mx-auto py-20" data-testid="ticket-success">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
          <Card className="p-8 text-center space-y-4 border-green-500/30">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto" />
            <h2 className="text-xl font-heading font-bold">Ticket inviato!</h2>
            <p className="text-muted-foreground text-sm">
              Abbiamo ricevuto la tua richiesta. Ti risponderemo il prima possibile via email.
            </p>
            <Button onClick={() => { setSent(false); setSubject(""); setMessage(""); setCategory(""); }} variant="outline" className="mt-4">
              Invia un altro ticket
            </Button>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6" data-testid="assistenza-page">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
          <LifeBuoy className="w-5 h-5 text-blue-500" />
        </div>
        <div>
          <h1 className="text-xl font-heading font-bold" data-testid="assistenza-title">Assistenza</h1>
          <p className="text-muted-foreground text-sm">Apri un ticket e ti risponderemo il prima possibile</p>
        </div>
      </div>

      {/* Contact info */}
      <Card className="p-4 flex items-center gap-3 bg-muted/30 border-muted">
        <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
        <p className="text-sm text-muted-foreground">
          Le richieste vengono inviate a <span className="font-medium text-foreground">socialbasehq@gmail.com</span>
        </p>
      </Card>

      {/* Ticket Form */}
      <Card className="p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-border/50">
          <MessageSquare className="w-4 h-4 text-primary" />
          <h3 className="font-medium text-sm">Nuovo Ticket</h3>
        </div>

        <div className="space-y-4">
          <div>
            <Label htmlFor="category">Categoria</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="mt-1" data-testid="ticket-category">
                <SelectValue placeholder="Seleziona categoria..." />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map(c => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="subject">Oggetto</Label>
            <Input
              id="subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Descrivi brevemente il problema..."
              className="mt-1"
              data-testid="ticket-subject"
            />
          </div>

          <div>
            <Label htmlFor="message">Messaggio</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Descrivi il problema in dettaglio. Includi eventuali screenshot o passaggi per riprodurre il problema..."
              className="mt-1 min-h-[160px]"
              data-testid="ticket-message"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              Da: <span className="font-medium">{user?.email || "—"}</span>
            </p>
            <Button
              onClick={handleSubmit}
              disabled={sending || !subject.trim() || !message.trim() || !category}
              className="gap-2"
              data-testid="submit-ticket-btn"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Invia Ticket
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
