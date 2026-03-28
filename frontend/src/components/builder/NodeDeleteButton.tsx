import { Trash2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Inline delete button with a bold, highly visible confirmation step.
 * Replaces the tiny "Sicuro/a? ✓ ✗" pattern used across builder nodes.
 */
export function NodeDeleteButton({ id, onDelete, size = "md" }: { id: string; onDelete: (id: string) => void; size?: "sm" | "md" }) {
  const [confirm, setConfirm] = useState(false);
  const sm = size === "sm";

  if (confirm) {
    return (
      <div className={cn(
        "flex items-center gap-1 rounded-lg border-2 border-destructive/60 bg-destructive/15 px-1.5 py-1 animate-in zoom-in-95 duration-150",
        sm && "px-1 py-0.5"
      )} data-testid={`delete-confirm-${id}`}>
        <span className={cn("text-destructive font-bold whitespace-nowrap", sm ? "text-[10px]" : "text-xs")}>
          Elimina?
        </span>
        <button
          onClick={() => onDelete(id)}
          className={cn(
            "rounded-md bg-destructive text-destructive-foreground font-bold hover:bg-destructive/90 transition-colors",
            sm ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-xs"
          )}
          data-testid={`confirm-yes-${id}`}
        >
          Si
        </button>
        <button
          onClick={() => setConfirm(false)}
          className={cn(
            "rounded-md bg-muted text-muted-foreground font-medium hover:bg-muted/80 transition-colors",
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
      className={cn("p-1 rounded hover:bg-destructive/10 transition-colors", sm && "p-0.5")}
      data-testid={`delete-btn-${id}`}
    >
      <Trash2 className={cn("text-destructive/60 hover:text-destructive", sm ? "w-3 h-3" : "w-3.5 h-3.5")} />
    </button>
  );
}
