import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Box, Pencil, Check, GripVertical } from "lucide-react";
import { memo, useState, useRef, useEffect } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

function GroupNode({ id, data, selected }: { id: string; selected?: boolean; data: { label: string; color?: string; isHovered?: boolean; onDelete: (id: string) => void; onUpdate?: (id: string, newData: any) => void } }) {
  const [editing, setEditing] = useState(false);
  const [editLabel, setEditLabel] = useState(data.label);
  const inputRef = useRef<HTMLInputElement>(null);

  const colors = [
    { id: "green", border: "rgba(139, 92, 246, 0.25)", header: "rgba(139, 92, 246, 0.08)", text: "text-primary", hoverBorder: "rgba(139, 92, 246, 0.5)", dotColor: "#8b5cf6" },
    { id: "blue", border: "rgba(59, 130, 246, 0.25)", header: "rgba(59, 130, 246, 0.08)", text: "text-blue-400", hoverBorder: "rgba(59, 130, 246, 0.5)", dotColor: "#3b82f6" },
    { id: "purple", border: "rgba(168, 85, 247, 0.25)", header: "rgba(168, 85, 247, 0.08)", text: "text-purple-400", hoverBorder: "rgba(168, 85, 247, 0.5)", dotColor: "#a855f7" },
    { id: "orange", border: "rgba(249, 115, 22, 0.25)", header: "rgba(249, 115, 22, 0.08)", text: "text-orange-400", hoverBorder: "rgba(249, 115, 22, 0.5)", dotColor: "#f97316" },
    { id: "pink", border: "rgba(236, 72, 153, 0.25)", header: "rgba(236, 72, 153, 0.08)", text: "text-pink-400", hoverBorder: "rgba(236, 72, 153, 0.5)", dotColor: "#ec4899" },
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
        minWidth={400}
        minHeight={240}
        isVisible={selected}
        lineClassName="!border-primary/30"
        handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm"
      />
      <div
        className="w-full h-full rounded-xl flex flex-col transition-all duration-200"
        style={{
          background: 'rgba(18, 18, 18, 0.35)',
          backdropFilter: 'blur(12px)',
          border: `1px dashed ${isHovered ? currentColor.hoverBorder : currentColor.border}`,
          boxShadow: isHovered ? `0 0 24px ${currentColor.border}` : 'none',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-2.5 rounded-t-xl gap-3"
          style={{ background: currentColor.header }}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <GripVertical className="w-3.5 h-3.5 text-white/20 shrink-0 cursor-grab" />
            <Box className={`w-3.5 h-3.5 ${currentColor.text} shrink-0 opacity-60`} />
            {editing ? (
              <input
                ref={inputRef}
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleSave(); if (e.key === "Escape") setEditing(false); }}
                className="flex-1 text-xs font-medium bg-transparent border-b border-white/15 focus:outline-none focus:border-primary px-0 py-0.5 min-w-[80px] text-white/80"
              />
            ) : (
              <span className={`text-xs font-semibold ${currentColor.text} truncate opacity-70`}>{data.label}</span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {editing ? (
              <button onClick={handleSave} className="p-1.5 rounded hover:bg-white/5 transition-colors">
                <Check className="w-3.5 h-3.5 text-primary" />
              </button>
            ) : (
              <button onClick={() => { setEditLabel(data.label); setEditing(true); }} className="p-1.5 rounded hover:bg-white/5 transition-colors">
                <Pencil className="w-3.5 h-3.5 text-white/25" />
              </button>
            )}
            {/* Color picker */}
            <div className="flex items-center gap-1 mx-1">
              {colors.map((c) => (
                <button
                  key={c.id}
                  onClick={() => data.onUpdate?.(id, { color: c.id })}
                  className={`w-3 h-3 rounded-full border transition-all ${
                    data.color === c.id || (!data.color && c.id === "green")
                      ? "scale-125 ring-1 ring-offset-1 ring-offset-[#0d0d0d] ring-white/20"
                      : "hover:scale-110 opacity-50 hover:opacity-100"
                  }`}
                  style={{ background: c.dotColor, borderColor: 'rgba(255,255,255,0.1)' }}
                />
              ))}
            </div>
            <NodeDeleteButton id={id} onDelete={data.onDelete} size="sm" />
          </div>
        </div>
        {/* Drop zone */}
        <div className="flex-1 flex items-center justify-center p-4 pointer-events-none">
          {isHovered ? (
            <p className={`text-xs ${currentColor.text} font-medium select-none animate-pulse opacity-70`}>Rilascia qui</p>
          ) : (
            <p className="text-[10px] text-white/15 select-none">Trascina elementi qui dentro</p>
          )}
        </div>
      </div>
      <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />
      <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />
    </>
  );
}

export default memo(GroupNode);
