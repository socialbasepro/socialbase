import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Send, FileText, Loader2, Bot, User, Paperclip, Image, Film, File, X as XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const cleanMarkdown = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*/g, "").trim())
    .replace(/#{1,6}\s+/g, "")
    .replace(/\*\*(.+?)\*\*/g, (_, g) => g.toUpperCase())
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/__(.+?)__/g, (_, g) => g.toUpperCase())
    .replace(/_(.+?)_/g, "$1")
    .replace(/^[-•]\s+/gm, "· ")
    .replace(/`([^`]+)`/g, "$1");

type Message = { role: "user" | "assistant"; content: string; attachments?: { name: string; type: string }[] };

interface AiChatPanelProps {
  open: boolean;
  onClose: () => void;
  onAnalyze: (chatMessage?: string) => void;
  onIntegrate: () => void;
  loading: boolean;
  messages: Message[];
  canIntegrate: boolean;
  canvasContext: string;
}

export default function AiChatPanel({
  open,
  onClose,
  onAnalyze,
  onIntegrate,
  loading,
  messages,
  canIntegrate,
  canvasContext,
}: AiChatPanelProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<{ name: string; type: string }[]>([]);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (input.trim()) {
      onAnalyze(input.trim());
      setInput("");
      setAttachments([]);
    }
  };

  const handleFileSelect = (accept: string) => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = accept;
      fileInputRef.current.click();
    }
    setShowAttachMenu(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      const newAttachments = Array.from(files).map(f => ({ name: f.name, type: f.type }));
      setAttachments(prev => [...prev, ...newAttachments]);
    }
    e.target.value = "";
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 400, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: "spring", damping: 30, stiffness: 300 }}
          className="h-full flex flex-col overflow-hidden shrink-0"
          style={{
            background: 'rgba(13, 13, 13, 0.92)',
            backdropFilter: 'blur(24px) saturate(150%)',
            borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 shrink-0" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center" style={{ background: 'rgba(139, 92, 246, 0.15)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-heading font-bold text-white/90">Socialbase AI</p>
                <p className="text-[10px] text-white/30">Analisi strategica in tempo reale</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {canIntegrate && (
                <Button size="sm" variant="outline" onClick={onIntegrate} className="gap-1 text-xs h-7 rounded-lg border-white/10 text-white/60 hover:text-white hover:bg-white/5">
                  <FileText className="w-3 h-3" /> Integra
                </Button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-white/5 transition-colors text-white/30 hover:text-white/70"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center h-full text-center space-y-3 py-12">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(139, 92, 246, 0.08)', border: '1px solid rgba(139, 92, 246, 0.1)' }}>
                  <Bot className="w-7 h-7 text-primary/60" />
                </div>
                <p className="text-sm font-heading font-semibold text-white/70">Socialbase AI</p>
                <p className="text-xs text-white/30 max-w-[260px] leading-relaxed">
                  {canvasContext
                    ? "Scrivi una domanda o premi Invio per analizzare tutti gli elementi sul canvas."
                    : "Aggiungi elementi al canvas, poi torna qui per l'analisi AI."}
                </p>
                {canvasContext && (
                  <Button size="sm" onClick={() => onAnalyze()} className="gap-1.5 mt-2 rounded-xl bg-primary/80 hover:bg-primary border-0">
                    <Sparkles className="w-3.5 h-3.5" /> Analizza canvas
                  </Button>
                )}
              </div>
            )}

            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                {msg.role === "assistant" && (
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-1" style={{ background: 'rgba(139, 92, 246, 0.1)' }}>
                    <Bot className="w-3 h-3 text-primary/70" />
                  </div>
                )}
                <div className="flex flex-col gap-1 max-w-[300px]">
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {msg.attachments.map((att, j) => (
                        <span key={j} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 text-[10px] text-white/40 border border-white/5">
                          <Paperclip className="w-2.5 h-2.5" /> {att.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <div
                    className={`rounded-2xl px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "rounded-br-sm text-white/90"
                        : "rounded-bl-sm text-white/70"
                    }`}
                    style={msg.role === "user" 
                      ? { background: 'rgba(139, 92, 246, 0.2)', border: '1px solid rgba(139, 92, 246, 0.15)' }
                      : { background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.05)' }
                    }
                  >
                    {msg.role === "assistant" ? cleanMarkdown(msg.content) : msg.content}
                  </div>
                </div>
                {msg.role === "user" && (
                  <div className="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center shrink-0 mt-1">
                    <User className="w-3 h-3 text-white/30" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-2">
                <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0" style={{ background: 'rgba(139, 92, 246, 0.1)' }}>
                  <Bot className="w-3 h-3 text-primary/70" />
                </div>
                <div className="rounded-2xl rounded-bl-sm px-4 py-3" style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <div className="flex gap-1.5">
                    <span className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 bg-white/20 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Attachments preview */}
          {attachments.length > 0 && (
            <div className="px-3 pt-2 flex flex-wrap gap-1.5">
              {attachments.map((att, i) => (
                <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-white/40 border border-white/5" style={{ background: 'rgba(255, 255, 255, 0.03)' }}>
                  <Paperclip className="w-3 h-3" />
                  <span className="max-w-[100px] truncate">{att.name}</span>
                  <button onClick={() => removeAttachment(i)} className="ml-0.5 hover:text-white/70">
                    <XIcon className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Input area */}
          <div className="p-3 shrink-0" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)' }}>
            <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} multiple />
            <div className="relative">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Chiedi a Socialbase AI..."
                rows={2}
                className="w-full min-h-[60px] max-h-[120px] resize-none text-sm rounded-xl pr-24 pb-3 builder-input"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
              />
              <div className="absolute bottom-2 right-2 flex items-center gap-1">
                <div className="relative">
                  <button
                    onClick={() => setShowAttachMenu(!showAttachMenu)}
                    className="p-1.5 rounded-lg hover:bg-white/5 transition-colors text-white/25 hover:text-white/60"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <AnimatePresence>
                    {showAttachMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        className="absolute bottom-full right-0 mb-2 builder-panel p-1.5 min-w-[160px] z-50"
                      >
                        <button
                          onClick={() => handleFileSelect("image/*")}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-white/5 transition-colors text-white/60"
                        >
                          <Image className="w-3.5 h-3.5 text-primary/60" /> Foto
                        </button>
                        <button
                          onClick={() => handleFileSelect("video/*")}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-white/5 transition-colors text-white/60"
                        >
                          <Film className="w-3.5 h-3.5 text-primary/60" /> Video
                        </button>
                        <button
                          onClick={() => handleFileSelect(".pdf,.doc,.docx,.txt")}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs hover:bg-white/5 transition-colors text-white/60"
                        >
                          <File className="w-3.5 h-3.5 text-primary/60" /> Documento
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <Button
                  size="icon"
                  className="h-8 w-8 rounded-xl shrink-0 bg-primary/80 hover:bg-primary border-0"
                  onClick={handleSend}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
