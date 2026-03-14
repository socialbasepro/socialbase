import { Handle, Position, NodeResizer } from "@xyflow/react";
import { MessageSquare, Trash2, Pencil, Check } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";

function TextNode({ id, data, selected }: { id: string; selected?: boolean; data: { text: string; isGrouped?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(data.text);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editing]);

  const handleSave = () => {
    if (editText.trim()) {
      data.onUpdate?.(id, { text: editText.trim() });
    }
    setEditing(false);
  };

  return (
    <div className="min-w-[160px] rounded-xl bg-card shadow-lg">
      <NodeResizer minWidth={140} minHeight={60} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-muted text-muted-foreground">
            <MessageSquare className="w-3 h-3" />
            Brief / Note
          </div>
          <div className="flex items-center gap-1">
            {!editing && (
              <button onClick={() => { setEditText(data.text); setEditing(true); }} className="p-1 rounded hover:bg-muted transition-colors">
                <Pencil className="w-3 h-3 text-muted-foreground" />
              </button>
            )}
            {editing && (
              <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
                <Check className="w-3 h-3 text-primary" />
              </button>
            )}
            {confirmDelete ? (
              <div className="flex items-center gap-1 text-xs">
                <span className="text-destructive font-medium">Sicuro/a?</span>
                <button onClick={() => data.onDelete(id)} className="p-1 rounded hover:bg-destructive/10 text-destructive font-semibold">✓</button>
                <button onClick={() => setConfirmDelete(false)} className="p-1 rounded hover:bg-muted text-muted-foreground">✗</button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
                <Trash2 className="w-3 h-3 text-destructive" />
              </button>
            )}
          </div>
        </div>
        {editing ? (
          <textarea
            ref={textareaRef}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSave(); } if (e.key === "Escape") setEditing(false); }}
            className="w-full text-xs text-foreground bg-muted/50 rounded-lg p-2 resize-none border border-border focus:outline-none focus:ring-1 focus:ring-primary"
            rows={3}
          />
        ) : (
          <p className="text-xs text-foreground whitespace-pre-wrap line-clamp-6 cursor-pointer" onDoubleClick={() => { setEditText(data.text); setEditing(true); }}>{data.text}</p>
        )}
      </div>
    </div>
  );
}

export default memo(TextNode);
