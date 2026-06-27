"use client";

import { cn } from "@/lib/utils";
import { initials, colorFor } from "@/lib/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type ActiveUser = { userId: string; name: string; editing: boolean; isSelf: boolean };

export function PresenceAvatars({ active }: { active: ActiveUser[] }) {
  const others = active.filter((u) => !u.isSelf);
  if (others.length === 0) return null;

  const shown = others.slice(0, 4);
  const extra = others.length - shown.length;

  return (
    <div className="flex items-center -space-x-2">
      {shown.map((u) => (
        <Tooltip key={u.userId}>
          <TooltipTrigger
            render={
              <span
                className={cn(
                  "relative flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-2 ring-background",
                  colorFor(u.userId),
                )}
              />
            }
          >
            {initials(u.name)}
            {u.editing && (
              <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500 ring-2 ring-background" />
            )}
          </TooltipTrigger>
          <TooltipContent>
            {u.name} {u.editing ? "is editing" : "is viewing"}
          </TooltipContent>
        </Tooltip>
      ))}
      {extra > 0 && (
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-[11px] font-semibold ring-2 ring-background">
          +{extra}
        </span>
      )}
    </div>
  );
}
