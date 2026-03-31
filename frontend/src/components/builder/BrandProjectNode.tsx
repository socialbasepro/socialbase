import { Handle, Position, NodeResizer } from "@xyflow/react";
import { FolderOpen, Layers } from "lucide-react";
import { memo } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

interface BrandProjectNodeData {
  title: string;
  projectType: string;
  aiResultsPreview?: string;
  createdAt?: string;
  isGrouped?: boolean;
  onDelete: (id: string) => void;
}

function BrandProjectNode({ id, data, selected }: { id: string; selected?: boolean; data: BrandProjectNodeData }) {
  return (
    <div className={`min-w-[180px] builder-node ${selected ? "selected" : ""}`} data-testid={`brand-project-node-${id}`}>
      <NodeResizer minWidth={160} minHeight={80} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      <div className="builder-node-header px-3 py-2 rounded-t-[11px] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Layers className="w-3 h-3 text-violet-400/70" />
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">Progetto</span>
        </div>
        <NodeDeleteButton id={id} onDelete={data.onDelete} />
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2 mb-1.5">
          <FolderOpen className="w-4 h-4 text-primary/60 shrink-0" />
          <p className="text-sm font-medium text-white/80 truncate">{data.title}</p>
        </div>
        {data.aiResultsPreview && (
          <p className="text-[10px] text-white/35 line-clamp-3 leading-relaxed">{data.aiResultsPreview}</p>
        )}
        {data.createdAt && (
          <p className="text-[9px] text-white/20 mt-1.5">{data.createdAt}</p>
        )}
      </div>
    </div>
  );
}

export default memo(BrandProjectNode);
