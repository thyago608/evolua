"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { responseAnchorId } from "@/lib/response-anchor";

export function CopyProfileLinkButton({
  patientId,
  latestResponseId,
}: {
  patientId: string;
  latestResponseId: string | null;
}) {
  const [copied, setCopied] = useState(false);

  async function copyProfileLink() {
    const hash = latestResponseId ? `#${responseAnchorId(latestResponseId)}` : "";
    const url = `${window.location.origin}/admin/patients/${patientId}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  const label = copied
    ? "Link copiado!"
    : latestResponseId
      ? "Copiar link do perfil (última resposta)"
      : "Copiar link do perfil";

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip open={copied ? true : undefined}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={copyProfileLink}
            aria-label={label}
            className={cn(
              "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-all duration-200 ease-out",
              "hover:bg-accent hover:text-foreground active:scale-90",
              "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              copied && "bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15 hover:text-emerald-600"
            )}
          >
            {copied ? (
              <Check key="check" className="size-4 animate-in zoom-in-50 spin-in-12 duration-200" />
            ) : (
              <Copy key="copy" className="size-4 animate-in fade-in zoom-in-75 duration-200" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
