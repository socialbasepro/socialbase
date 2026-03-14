import { Handle, Position } from "@xyflow/react";
import { Sparkles, Trash2 } from "lucide-react";
import { memo, useState } from "react";

function AiResponseNode({ id, data }: { id: string; data: { response: string; isGrouped?: boolean; onDelete: (id: string) => void } }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  let content: React.ReactNode;
  try {
    const parsed = JSON.parse(data.response);
    content = (
      <div className="space-y-2">
        {Object.entries(parsed).map(([key, value]) => (
          <div key={key}>
            <p className="text-[10px] font-semibold text-primary uppercase tracking-wider">{key.replace(/_/g, " ")}</p>
            <p className="text-xs text-foreground">
              {Array.isArray(value) ? (value as string[]).join(", ") : String(value)}
            </p>
          </div>
        ))}
      </div>
    );
  } catch {
    content = <p className="text-xs text-foreground whitespace-pre-wrap">{data.response}</p>;
  }

  return (
    <div className="min-w-[280px] max-w-[400px] rounded-xl bg-card shadow-lg">
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-success !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-success !border-2 !border-card" />}

      <div className="p-3">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-success/10 text-success">
            <Sparkles className="w-3 h-3" />
            Risposta AI
          </div>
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
        <div className="max-h-[300px] overflow-y-auto">{content}</div>
      </div>
    </div>
  );
}

export default memo(AiResponseNode);
