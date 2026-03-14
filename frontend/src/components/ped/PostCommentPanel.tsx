import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { ConfirmDeleteDialog } from "@/components/ui/confirm-delete-dialog";

type Comment = {
  id: string;
  slot_id: string;
  user_id: string;
  email: string;
  comment: string;
  created_at: string;
};

type Props = {
  slotId: string;
};

export default function PostCommentPanel({ slotId }: Props) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [comment, setComment] = useState<Comment | null>(null);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [sending, setSending] = useState(false);

  const loadComment = useCallback(async () => {
    const { data } = await supabase
      .from("post_comments")
      .select("*")
      .eq("slot_id", slotId)
      .order("created_at", { ascending: false })
      .limit(1);
    const c = (data as Comment[])?.[0] || null;
    setComment(c);
    if (c) setText(c.comment);
  }, [slotId]);

  useEffect(() => { loadComment(); }, [loadComment]);

  const saveComment = async () => {
    if (!user || !text.trim()) return;
    setSending(true);
    if (comment) {
      const { error } = await supabase
        .from("post_comments")
        .update({ comment: text.trim() } as any)
        .eq("id", comment.id);
      if (error) {
        toast({ title: "Errore", description: error.message, variant: "destructive" });
      } else {
        setEditing(false);
        await loadComment();
      }
    } else {
      const { error } = await supabase.from("post_comments").insert({
        slot_id: slotId,
        user_id: user.id,
        email: user.email || "",
        comment: text.trim(),
      } as any);
      if (error) {
        toast({ title: "Errore", description: error.message, variant: "destructive" });
      } else {
        await loadComment();
      }
    }
    setSending(false);
  };

  const deleteComment = async () => {
    if (!comment) return;
    await supabase.from("post_comments").delete().eq("id", comment.id);
    setComment(null);
    setText("");
    setEditing(false);
  };

  const hasComment = !!comment;
  const isOwner = comment && user?.id === comment.user_id;

  return (
    <div className="flex flex-col justify-center h-full">
      {hasComment && !editing ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 space-y-1 h-full flex flex-col justify-center">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-destructive">{comment.email}</span>
            {isOwner && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setEditing(true)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <ConfirmDeleteDialog
                  onConfirm={deleteComment}
                  trigger={
                    <button className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  }
                />
              </div>
            )}
          </div>
          <p className="text-xs text-destructive font-medium">{comment.comment}</p>
          <span className="text-[10px] text-muted-foreground">
            {new Date(comment.created_at).toLocaleString("it-IT", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      ) : (
        <div className="flex gap-2 h-full">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Lascia un commento..."
            rows={2}
            className="resize-none text-xs min-h-0 h-full flex-1"
          />
          <Button
            size="icon"
            variant="outline"
            className="shrink-0 w-10 h-full"
            disabled={!text.trim() || sending}
            onClick={saveComment}
          >
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
