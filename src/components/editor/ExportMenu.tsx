"use client";

import { Download, FileDown, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ExportMenu({ docId }: { docId: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Export document" />}
      >
        <Download className="h-4 w-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            window.location.href = `/api/documents/${docId}/export?format=md`;
          }}
        >
          <FileDown className="h-4 w-4" /> Download Markdown
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => window.open(`/documents/${docId}/print`, "_blank")}>
          <Printer className="h-4 w-4" /> Export as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
