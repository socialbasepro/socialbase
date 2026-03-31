import { Handle, Position, NodeResizer } from "@xyflow/react";
import { Image } from "lucide-react";
import { memo } from "react";
import { NodeDeleteButton } from "./NodeDeleteButton";

function ImageNode({ id, data, selected }: { id: string; selected?: boolean; data: { url: string; fileName?: string; isGrouped?: boolean; onDelete: (id: string) => void } }) {
  return (
    <div className={`min-w-[120px] builder-node overflow-hidden ${selected ? "selected" : ""}`} data-testid={`image-node-${id}`}>
      <NodeResizer minWidth={100} minHeight={60} isVisible={selected} lineClassName="!border-primary/30" handleClassName="!w-2 !h-2 !bg-primary !border-2 !border-[#0d0d0d] !rounded-sm" />
      {!data.isGrouped && <Handle type="target" position={Position.Left} className="builder-handle builder-handle-input" />}
      {!data.isGrouped && <Handle type="source" position={Position.Right} className="builder-handle builder-handle-output" />}

      <div className="builder-node-header px-3 py-2 rounded-t-[11px] flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Image className="w-3 h-3 text-emerald-400/70" />
          <span className="text-[10px] font-semibold text-white/50 uppercase tracking-wider">Immagine</span>
        </div>
        <NodeDeleteButton id={id} onDelete={data.onDelete} />
      </div>
      <div className="p-2">
        <img src={data.url} alt={data.fileName || "Immagine"} className="w-full rounded-lg object-cover max-h-[200px] opacity-90" />
        {data.fileName && (
          <p className="text-[10px] text-white/30 mt-1.5 truncate px-1">{data.fileName}</p>
        )}
      </div>
    </div>
  );
}

export default memo(ImageNode);
