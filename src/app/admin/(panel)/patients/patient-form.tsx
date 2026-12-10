"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, Loader2, RotateCcw, UserPlus, X } from "lucide-react";
import {
  createPatientAction,
  reactivatePatientAction,
  type PatientFormState,
} from "./actions";
import { formatCPF, isValidCPF, onlyDigits } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PATIENT_BRANCH_LABEL, type PatientBranch } from "@/lib/patient-branches";

export type PatientFormDefaults = {
  name: string;
  branch: PatientBranch;
  cpf: string | null;
  birthDate: string | null;
  planStartDate: string | null;
  planEndDate: string | null;
};

type PatientFormProps =
  | { mode: "create" }
  | {
      mode: "reactivate";
      patientId: string;
      defaults: PatientFormDefaults;
      inactivatedLabel: string | null;
    };

const EMPTY_DEFAULTS: PatientFormDefaults = {
  name: "",
  branch: "acompanhamento",
  cpf: null,
  birthDate: null,
  planStartDate: null,
  planEndDate: null,
};

export function PatientForm(props: PatientFormProps) {
  const reactivating = props.mode === "reactivate";
  const defaults = reactivating ? props.defaults : EMPTY_DEFAULTS;
  const backHref = reactivating ? `/admin/patients/${props.patientId}` : "/admin";

  const [state, formAction, pending] = useActionState<PatientFormState, FormData>(
    reactivating ? reactivatePatientAction : createPatientAction,
    {}
  );

  const [cpf, setCpf] = useState(defaults.cpf ? formatCPF(defaults.cpf) : "");
  const [branch, setBranch] = useState<PatientBranch>(defaults.branch);
  const cpfDigits = onlyDigits(cpf);
  const cpfValid = cpfDigits.length === 11 && isValidCPF(cpf);
  const cpfShowError = cpfDigits.length === 11 && !cpfValid;

  const fe = state.fieldErrors ?? {};

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-6">
        <Button asChild variant="link" className="px-0">
          <Link href={backHref}>
            {reactivating ? "← Voltar ao paciente" : "← Voltar ao painel"}
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">
            {reactivating ? "Reativar paciente" : "Novo paciente"}
          </h1>
          {reactivating && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-500/30 dark:text-amber-400">
              <RotateCcw className="size-3" />
              Reativação
            </span>
          )}
        </div>
        <p className="text-muted-foreground">
          {reactivating
            ? "Revise os dados do paciente. Ao reativar, o ciclo de pesquisas volta a contar e você pode gerar um novo link."
            : "Cadastre o paciente para depois gerar o link da pesquisa."}
        </p>
      </div>

      {reactivating && props.inactivatedLabel && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-sm text-amber-900 duration-300 animate-in fade-in slide-in-from-top-1 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <RotateCcw className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>{defaults.name}</strong> está inativo desde{" "}
            {props.inactivatedLabel}. Os dados abaixo foram preenchidos com o
            último cadastro e podem ser editados.
          </p>
        </div>
      )}

      <Card className={reactivating ? "border-amber-300/60 dark:border-amber-500/30" : undefined}>
        <CardHeader>
          <CardTitle>Dados do paciente</CardTitle>
          <CardDescription>
            CPF e nascimento podem ser preenchidos depois. A vigência é
            obrigatória apenas em Acompanhamento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {reactivating && (
              <input type="hidden" name="patientId" value={props.patientId} />
            )}
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo</Label>
              <Input
                id="name"
                name="name"
                defaultValue={defaults.name}
                placeholder="Digite o nome completo"
                required
              />
              {fe.name && <FieldError>{fe.name}</FieldError>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="branch">Ramo</Label>
              <input type="hidden" name="branch" value={branch} />
              <Select
                value={branch}
                onValueChange={(value) => setBranch(value as PatientBranch)}
              >
                <SelectTrigger id="branch">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(PATIENT_BRANCH_LABEL) as [
                    PatientBranch,
                    string,
                  ][]).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {branch === "novo"
                  ? "Pacientes novos não precisam de vigência."
                  : branch === "segmento"
                    ? "Segmento é a etapa inicial, sem compromisso de vigência."
                    : "Acompanhamento exige início e fim da vigência."}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="cpf">
                CPF{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <div className="relative">
                <Input
                  id="cpf"
                  name="cpf"
                  value={cpf}
                  onChange={(e) => setCpf(formatCPF(e.target.value))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  className="pr-9"
                />
                {cpfDigits.length === 11 && (
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 duration-200 animate-in zoom-in-50">
                    {cpfValid ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <X className="h-4 w-4 text-destructive" />
                    )}
                  </span>
                )}
              </div>
              {(cpfShowError || fe.cpf) && (
                <FieldError>{fe.cpf ?? "CPF inválido."}</FieldError>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="birthDate">
                Data de nascimento{" "}
                <span className="font-normal text-muted-foreground">
                  (opcional)
                </span>
              </Label>
              <Input
                id="birthDate"
                name="birthDate"
                type="date"
                defaultValue={defaults.birthDate ?? ""}
              />
              {fe.birthDate && <FieldError>{fe.birthDate}</FieldError>}
            </div>

            {branch === "acompanhamento" && (
              <div className="space-y-2 duration-300 animate-in fade-in slide-in-from-top-1">
                <Label>Vigência do plano</Label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="planStartDate"
                      className="text-xs font-normal text-muted-foreground"
                    >
                      Início
                    </Label>
                    <Input
                      id="planStartDate"
                      name="planStartDate"
                      type="date"
                      defaultValue={defaults.planStartDate ?? ""}
                      required
                    />
                    {fe.planStartDate && <FieldError>{fe.planStartDate}</FieldError>}
                  </div>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="planEndDate"
                      className="text-xs font-normal text-muted-foreground"
                    >
                      Fim
                    </Label>
                    <Input
                      id="planEndDate"
                      name="planEndDate"
                      type="date"
                      defaultValue={defaults.planEndDate ?? ""}
                      required
                    />
                    {fe.planEndDate && <FieldError>{fe.planEndDate}</FieldError>}
                  </div>
                </div>
              </div>
            )}

            {state.error && (
              <div className="space-y-1 duration-200 animate-in fade-in slide-in-from-top-1">
                <p className="text-sm text-destructive">{state.error}</p>
                {state.reactivateHref && (
                  <Link
                    href={state.reactivateHref}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    <RotateCcw className="size-3.5" />
                    Reativar este paciente
                  </Link>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <Loader2 className="animate-spin" />
                ) : reactivating ? (
                  <RotateCcw />
                ) : (
                  <UserPlus />
                )}
                {pending
                  ? reactivating
                    ? "Reativando..."
                    : "Salvando..."
                  : reactivating
                    ? "Reativar paciente"
                    : "Cadastrar paciente"}
              </Button>
              <Button asChild variant="outline" type="button">
                <Link href={backHref}>Cancelar</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-destructive duration-200 animate-in fade-in slide-in-from-top-1">
      {children}
    </p>
  );
}
