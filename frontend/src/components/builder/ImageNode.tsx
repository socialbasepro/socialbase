import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Image, Trash2 } from "lucide-react";
import { memo, useState } from "react";

function ImageNode({ id, data, selected }: { id: string; selected?: boolean; data: { url: string; fileName?: string; isGrouped?: boolean; onDelete: (id: string) => void } }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="min-w-[120px] rounded-xl bg-card shadow-lg">
      <NodeResizer minWidth={100} minHeight={60} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-accent/10 text-accent-foreground">
            <Image className="w-3 h-3" />
            Immagine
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
        <img src={data.url} alt={data.fileName || "Immagine"} className="w-full rounded-lg object-cover max-h-[200px]" />
        {data.fileName && (
          <p className="text-[10px] text-muted-foreground mt-1.5 truncate">{data.fileName}</p>
        )}
      </div>
    </div>
  );
}

export default memo(ImageNode);
