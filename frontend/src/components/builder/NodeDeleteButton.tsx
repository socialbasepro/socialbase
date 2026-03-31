import { Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function NodeDeleteButton({ id, onDelete, size = "md" }: { id: string; onDelete: (id: string) => void; size?: "sm" | "md" }) {
  const [confirm, setConfirm] = useState(false);
  const sm = size === "sm";

  if (confirm) {
    return (
      <div className={cn(
        "flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-1.5 py-1 animate-in zoom-in-95 duration-150",
        sm && "px-1 py-0.5"
      )} data-testid={`delete-confirm-${id}`}>
        <span className={cn("text-red-400 font-bold whitespace-nowrap", sm ? "text-[10px]" : "text-xs")}>
          Elimina?
        </span>
        <button
          onClick={() => onDelete(id)}
          className={cn(
            "rounded-md bg-red-500/80 text-white font-bold hover:bg-red-500 transition-colors",
            sm ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs"
          )}
          data-testid={`confirm-yes-${id}`}
        >
          Si
        </button>
        <button
          onClick={() => setConfirm(false)}
          className={cn(
            "rounded-md bg-white/8 text-white/50 font-medium hover:bg-white/12 transition-colors",
            sm ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs"
          )}
          data-testid={`confirm-no-${id}`}
        >
          No
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirm(true)}
      className={cn("p-1 rounded hover:bg-red-500/10 transition-colors", sm && "p-0.5")}
      data-testid={`delete-btn-${id}`}
    >
      <Trash2 className={cn("text-white/20 hover:text-red-400", sm ? "w-3 h-3" : "w-3.5 h-3.5")} />
    </button>
  );
}
