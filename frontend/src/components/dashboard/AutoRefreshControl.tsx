import { ChevronDown, CheckCircle2, Clock } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type AutoRefreshHours = 6 | 12 | 24;

const OPTIONS: AutoRefreshHours[] = [6, 12, 24];

export default function AutoRefreshControl({
  value,
  onChange,
  language,
  className,
}: {
  value: AutoRefreshHours;
  onChange: (value: AutoRefreshHours) => void;
  language: string;
  className?: string;
}) {
  const label = language === "en" ? "Auto refresh" : "Refresh auto";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn("gap-2", className)}>
          <Clock className="w-4 h-4" />
          <span className="text-xs sm:text-sm">
            {label}: {value}h
          </span>
          <ChevronDown className="w-3 h-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {OPTIONS.map((h) => (
          <DropdownMenuItem
            key={h}
            onClick={() => onChange(h)}
            className="flex items-center gap-2"
          >
            <span>{h}h</span>
            {value === h && <CheckCircle2 className="w-4 h-4 ml-auto text-success" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
