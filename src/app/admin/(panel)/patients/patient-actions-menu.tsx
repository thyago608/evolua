"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, MoreHorizontal, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  inactivatePatientAction,
  type InactivatePatientState,
} from "./actions";
import {
  PatientLinkDialog,
  type PatientLinkDialogProps,
} from "./patient-link-dialog";

const MENU_ITEM_CLASS =
  "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-accent focus-visible:bg-accent disabled:pointer-events-none disabled:opacity-50";

export function PatientActionsMenu({
  patientId,
  patientName,
  activeInvite,
  lastInviteCompleted,
  surveyUrl,
  isActive,
}: Omit<PatientLinkDialogProps, "open" | "onOpenChange"> & {
  isActive: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [state, formAction, pending] = useActionState<
    InactivatePatientState,
    FormData
  >(inactivatePatientAction, {});

  useEffect(() => {
    if (state.inactivatedAt) setConfirmOpen(false);
  }, [state.inactivatedAt]);

  function openLinkDialog() {
    setMenuOpen(false);
    setLinkOpen(true);
  }

  function openConfirm() {
    setMenuOpen(false);
    setConfirmOpen(true);
  }

  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Mais ações para ${patientName}`}
            title="Mais ações"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 p-1" role="menu">
          {isActive ? (
            <button
              type="button"
              role="menuitem"
              className={MENU_ITEM_CLASS}
              onClick={openLinkDialog}
            >
              <Copy className="h-4 w-4" />
              Copiar link da pesquisa
            </button>
          ) : (
            <Link
              href={`/admin/patients/${patientId}/reactivate`}
              role="menuitem"
              className={MENU_ITEM_CLASS}
              onClick={() => setMenuOpen(false)}
            >
              <UserCheck className="h-4 w-4" />
              Reativar paciente
            </Link>
          )}
          {isActive && (
            <button
              type="button"
              role="menuitem"
              className={cn(
                MENU_ITEM_CLASS,
                "text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10"
              )}
              onClick={openConfirm}
            >
              <UserX className="h-4 w-4" />
              Desativar paciente
            </button>
          )}
        </PopoverContent>
      </Popover>

      <PatientLinkDialog
        patientId={patientId}
        patientName={patientName}
        activeInvite={activeInvite}
        lastInviteCompleted={lastInviteCompleted}
        surveyUrl={surveyUrl}
        open={linkOpen}
        onOpenChange={setLinkOpen}
      />

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desativar paciente?</DialogTitle>
            <DialogDescription>
              <strong>{patientName}</strong> terá o ciclo de pesquisas pausado:
              links abertos serão expirados e nenhum link novo será gerado até
              que o paciente seja reativado. O histórico de respostas é mantido.
            </DialogDescription>
          </DialogHeader>
          <form action={formAction}>
            <input type="hidden" name="patientId" value={patientId} />
            {state.error && (
              <p className="mb-4 text-sm text-destructive">{state.error}</p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                disabled={pending}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="destructive" disabled={pending}>
                {pending ? "Desativando..." : "Desativar paciente"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
