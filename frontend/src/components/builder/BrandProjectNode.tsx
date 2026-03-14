import { Handle, Position, NodeResizer } from "@xyflow/react";
import { FolderOpen, Trash2, Layers, Fingerprint } from "lucide-react";
import { memo } from "react";

interface BrandProjectNodeData {
  title: string;
  projectType: "brand-id" | "builder";
  aiResultsPreview?: string;
  createdAt?: string;
  isGrouped?: boolean;
  onDelete: (id: string) => void;
}

function BrandProjectNode({ id, data, selected }: { id: string; selected?: boolean; data: BrandProjectNodeData }) {
  const isBrandId = data.projectType === "brand-id";

  return (
    <div className="min-w-[180px] rounded-xl bg-card shadow-lg">
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/40" handleClassName="!w-2.5 !h-2.5 !bg-primary !border-2 !border-card !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="!w-3 !h-3 !bg-primary !border-2 !border-card" />}

      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-primary/10 text-primary">
            {isBrandId ? <Fingerprint className="w-3 h-3" /> : <Layers className="w-3 h-3" />}
            {isBrandId ? "Brand ID" : "Builder"}
          </div>
          <button onClick={() => data.onDelete(id)} className="p-1 rounded hover:bg-destructive/10 transition-colors">
            <Trash2 className="w-3 h-3 text-destructive" />
          </button>
        </div>
        <div className="flex items-center gap-2 mb-1.5">
          <FolderOpen className="w-4 h-4 text-primary shrink-0" />
          <p className="text-sm font-medium text-foreground truncate">{data.title}</p>
        </div>
        {data.aiResultsPreview && (
          <p className="text-[10px] text-muted-foreground line-clamp-3 leading-relaxed">{data.aiResultsPreview}</p>
        )}
        {data.createdAt && (
          <p className="text-[9px] text-muted-foreground/60 mt-1.5">{data.createdAt}</p>
        )}
      </div>
    </div>
  );
}

export default memo(BrandProjectNode);
