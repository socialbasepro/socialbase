import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Box, Trash2, Pencil, Check, GripVertical } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";

function GroupNode({ id, data, selected }: { id: string; selected?: boolean; data: { label: string; color?: string; isHovered?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editLabel, setEditLabel] = useState(data.label);
  const inputRef = useRef<HTMLInputElement>(null);

  const colors = [
    { id: "green", bg: "bg-primary/5", border: "border-primary/30", header: "bg-primary/10", text: "text-primary", hoverBorder: "border-primary", hoverShadow: "shadow-[0_0_20px_hsl(var(--primary)/0.3)]" },
    { id: "blue", bg: "bg-blue-500/5", border: "border-blue-500/30", header: "bg-blue-500/10", text: "text-blue-500", hoverBorder: "border-blue-500", hoverShadow: "shadow-[0_0_20px_rgba(59,130,246,0.3)]" },
    { id: "purple", bg: "bg-purple-500/5", border: "border-purple-500/30", header: "bg-purple-500/10", text: "text-purple-500", hoverBorder: "border-purple-500", hoverShadow: "shadow-[0_0_20px_rgba(168,85,247,0.3)]" },
    { id: "orange", bg: "bg-orange-500/5", border: "border-orange-500/30", header: "bg-orange-500/10", text: "text-orange-500", hoverBorder: "border-orange-500", hoverShadow: "shadow-[0_0_20px_rgba(249,115,22,0.3)]" },
    { id: "pink", bg: "bg-pink-500/5", border: "border-pink-500/30", header: "bg-pink-500/10", text: "text-pink-500", hoverBorder: "border-pink-500", hoverShadow: "shadow-[0_0_20px_rgba(236,72,153,0.3)]" },
  ];

  const currentColor = colors.find((c) => c.id === data.color) || colors[0];
  const isHovered = data.isHovered;

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleSave = () => {
    if (editLabel.trim()) {
      data.onUpdate?.(id, { label: editLabel.trim() });
    }
    setEditing(false);
  };

  return (
    <>
      <NodeResizer
        minWidth={280}
        minHeight={200}
        isVisible={selected}
        lineClassName="!border-primary/40"
        handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm"
      />
      <div className={`w-full h-full rounded-2xl ${currentColor.bg} border-2 border-dashed flex flex-col transition-all duration-200 ${
        isHovered
          ? `${currentColor.hoverBorder} ${currentColor.hoverShadow} !border-solid scale-[1.01]`
          : currentColor.border
      }`}>
        {/* Header */}
        <div className={`flex items-center justify-between px-3 py-2 rounded-t-2xl ${currentColor.header}`}>
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <GripVertical className={`w-3.5 h-3.5 ${currentColor.text} opacity-50 shrink-0 cursor-grab`} />
            <Box className={`w-3.5 h-3.5 ${currentColor.text} shrink-0`} />
            {editing ? (
              <input
                ref={inputRef}
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
                className="flex-1 text-xs font-medium bg-transparent border-b border-foreground/20 focus:outline-none focus:border-primary px-0 py-0.5 min-w-0"
              />
            ) : (
              <span className={`text-xs font-semibold ${currentColor.text} truncate`}>{data.label}</span>
            )}
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {editing ? (
              <button onClick={handleSave} className="p-1 rounded hover:bg-primary/10 transition-colors">
                <Check className="w-3 h-3 text-primary" />
              </button>
            ) : (
              <button onClick={() => { setEditLabel(data.label); setEditing(true); }} className="p-1 rounded hover:bg-foreground/10 transition-colors">
                <Pencil className="w-3 h-3 text-muted-foreground" />
              </button>
            )}
            {/* Color picker */}
            <div className="flex items-center gap-0.5 mx-1">
              {colors.map((c) => (
                <button
                  key={c.id}
                  onClick={() => data.onUpdate?.(id, { color: c.id })}
                  className={`w-3 h-3 rounded-full border transition-all ${
                    data.color === c.id || (!data.color && c.id === "green")
                      ? "scale-125 ring-1 ring-offset-1 ring-foreground/30"
                      : "hover:scale-110"
                  } ${c.header} ${c.border}`}
                />
              ))}
            </div>
            {confirmDelete ? (
              <div className="flex items-center gap-0.5 text-xs">
                <button onClick={() => data.onDelete(id)} className="p-1 rounded hover:bg-destructive/10 text-destructive font-semibold text-[10px]">✓</button>
                <button onClick={() => setConfirmDelete(false)} className="p-1 rounded hover:bg-muted text-muted-foreground text-[10px]">✗</button>
              </div>
            ) : (
              <button onClick={() => setConfirmDelete(true)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
                <Trash2 className="w-3 h-3 text-destructive" />
              </button>
            )}
          </div>
        </div>
        {/* Drop zone label */}
        <div className="flex-1 flex items-center justify-center p-4 pointer-events-none">
          {isHovered ? (
            <p className="text-xs text-primary font-medium select-none animate-pulse">Rilascia qui ✦</p>
          ) : (
            <p className="text-[10px] text-muted-foreground/40 select-none">Trascina elementi qui dentro</p>
          )}
        </div>
      </div>
      <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />
      <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />
    </>
  );
}

export default memo(GroupNode);
