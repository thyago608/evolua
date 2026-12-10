"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, label, [role='button'], [role='menuitem']";

/** Linha da tabela de pacientes: clicar em qualquer ponto abre o paciente. */
const STAGGER_MS = 35;
const MAX_STAGGER_MS = 350;

export function PatientRow({
  href,
  index = 0,
  highlighted = false,
  inactive = false,
  children,
}: {
  href: string;
  index?: number;
  /** Destaca a linha (ex.: paciente recém-criado) e rola até ela. */
  highlighted?: boolean;
  /** Paciente inativo: linha esmaecida. */
  inactive?: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const rowRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    if (!highlighted) return;
    rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    // Limpa o ?novo= da URL sem refazer a renderização, para o destaque não
    // repetir ao recarregar a página.
    const url = new URL(window.location.href);
    url.searchParams.delete("novo");
    window.history.replaceState(window.history.state, "", url);
  }, [highlighted]);

  function handleClick(event: MouseEvent<HTMLTableRowElement>) {
    const target = event.target as HTMLElement;
    // Diálogos abertos pela linha são renderizados em portal: o clique
    // propaga pela árvore React, mas não está dentro da <tr> no DOM.
    if (!event.currentTarget.contains(target)) return;
    // Botões e links de ação mantêm o próprio comportamento.
    if (target.closest(INTERACTIVE_SELECTOR)) return;
    // Não navega se o usuário estiver selecionando texto.
    if (window.getSelection()?.toString()) return;

    if (event.metaKey || event.ctrlKey) {
      window.open(href, "_blank", "noopener");
      return;
    }
    router.push(href);
  }

  return (
    <TableRow
      ref={rowRef}
      className={cn(
        "cursor-pointer hover:bg-muted/60 motion-reduce:animate-none",
        inactive && "text-muted-foreground [&_td>*]:opacity-60",
        highlighted
          ? "animate-row-highlight outline outline-[3px] -outline-offset-[3px] outline-transparent"
          : "duration-300 animate-in fade-in slide-in-from-bottom-1 fill-mode-both"
      )}
      style={
        highlighted
          ? undefined
          : { animationDelay: `${Math.min(index * STAGGER_MS, MAX_STAGGER_MS)}ms` }
      }
      onClick={handleClick}
    >
      {children}
    </TableRow>
  );
}
