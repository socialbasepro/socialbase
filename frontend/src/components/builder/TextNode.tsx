import { Handle, Position, NodeResizer } from "@xyflow/react";
import { MessageSquare, Pencil, Check } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

function TextNode({ id, data, selected }: { id: string; selected?: boolean; data: { text: string; isGrouped?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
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
    <div className={`min-w-[160px] builder-node ${selected ? "selected" : ""}`} data-testid={`text-node-${id}`}>
      <NodeResizer minWidth={140} minHeight={60} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      <div className="builder-node-header px-3 py-2 rounded-t-[11px] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <MessageSquare className="w-3 h-3 text-amber-400/70" />
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">Note</span>
        </div>
        <div className="flex items-center gap-1">
          {!editing && (
            <button onClick={() => { setEditText(data.text); setEditing(true); }} className="p-1 rounded hover:bg-white/5 transition-colors">
              <Pencil className="w-3 h-3 text-white/30 hover:text-white/60" />
            </button>
          )}
          {editing && (
            <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
              <Check className="w-3 h-3 text-primary" />
            </button>
          )}
          <NodeDeleteButton id={id} onDelete={data.onDelete} />
        </div>
      </div>
      <div className="px-3 py-2.5">
        {editing ? (
          <textarea
            ref={textareaRef}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSave(); } if (e.key === "Escape") setEditing(false); }}
            className="w-full text-xs text-white/80 bg-white/4 rounded-lg p-2 resize-none border border-white/8 focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/30"
            rows={3}
          />
        ) : (
          <p className="text-xs text-white/65 whitespace-pre-wrap line-clamp-6 cursor-pointer leading-relaxed" onDoubleClick={() => { setEditText(data.text); setEditing(true); }}>{data.text}</p>
        )}
      </div>
    </div>
  );
}

export default memo(TextNode);
