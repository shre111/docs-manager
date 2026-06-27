"use client";

import { initials } from "@/lib/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type ActiveUser = { clientId: number; name: string; color: string };

export function PresenceAvatars({ active }: { active: ActiveUser[] }) {
  if (active.length === 0) return null;

  const shown = active.slice(0, 4);
  const extra = active.length - shown.length;

  return (
    <div className="flex items-center -space-x-2">
      {shown.map((u) => (
        <Tooltip key={u.clientId}>
          <TooltipTrigger
            render={
              <span
                style={{ backgroundColor: u.color }}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-2 ring-background"
              />
            }
          >
            {initials(u.name)}
          </TooltipTrigger>
          <TooltipContent>{u.name} is here</TooltipContent>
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
