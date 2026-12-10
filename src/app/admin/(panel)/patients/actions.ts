"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, ne, and } from "drizzle-orm";
import { db } from "@/db";
import { patients } from "@/db/schema";
import {
  patientSchema,
  patientDetailsSchema,
  onlyDigits,
  type PatientInput,
} from "@/lib/validation";
import {
  createInviteForPatient,
  expireOpenInvites,
  markInviteSent,
} from "@/lib/invites";
import { getSession } from "@/lib/auth";
import type { PatientBranch } from "@/lib/patient-branches";

export interface PatientFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  reactivateHref?: string;
}

function readPatientForm(formData: FormData) {
  return patientSchema.safeParse({
    cpf: String(formData.get("cpf") ?? ""),
    name: String(formData.get("name") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
    branch: String(formData.get("branch") ?? "acompanhamento"),
    planStartDate: String(formData.get("planStartDate") ?? ""),
    planEndDate: String(formData.get("planEndDate") ?? ""),
  });
}

function toFieldErrors(issues: { path: (string | number)[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

function patientValues(data: PatientInput) {
  const tracksPlan = data.branch === "acompanhamento";
  return {
    name: data.name,
    birthDate: data.birthDate || null,
    cpf: data.cpf ? onlyDigits(data.cpf) : null,
    branch: data.branch,
    planStartDate: tracksPlan ? data.planStartDate : null,
    planEndDate: tracksPlan ? data.planEndDate : null,
  };
}

async function findPatientByCpf(cpf: string, excludeId?: string) {
  const [existing] = await db
    .select({ id: patients.id, isActive: patients.isActive })
    .from(patients)
    .where(
      excludeId
        ? and(eq(patients.cpf, cpf), ne(patients.id, excludeId))
        : eq(patients.cpf, cpf)
    )
    .limit(1);
  return existing ?? null;
}

function cpfConflict(existing: { id: string; isActive: boolean }): PatientFormState {
  if (!existing.isActive) {
    return {
      error: "Este CPF pertence a um paciente inativo. Reative-o em vez de cadastrar de novo.",
      fieldErrors: { cpf: "CPF de um paciente inativo." },
      reactivateHref: `/admin/patients/${existing.id}/reactivate`,
    };
  }
  return {
    error: "Já existe um paciente com este CPF.",
    fieldErrors: { cpf: "CPF já cadastrado." },
  };
}

export async function createPatientAction(
  _prev: PatientFormState,
  formData: FormData
): Promise<PatientFormState> {
  const parsed = readPatientForm(formData);
  if (!parsed.success) {
    return { error: "Verifique os campos.", fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const values = patientValues(parsed.data);
  if (values.cpf) {
    const existing = await findPatientByCpf(values.cpf);
    if (existing) return cpfConflict(existing);
  }

  let newId: string;
  try {
    const [created] = await db
      .insert(patients)
      .values(values)
      .returning({ id: patients.id });
    newId = created.id;
  } catch {
    return { error: "Erro ao salvar paciente." };
  }

  revalidatePath("/admin");
  // Volta ao painel destacando a linha do paciente recém-criado.
  redirect(`/admin?novo=${newId}`);
}

/** Reativa um paciente inativo, salvando os dados revisados no formulário. */
export async function reactivatePatientAction(
  _prev: PatientFormState,
  formData: FormData
): Promise<PatientFormState> {
  const session = await getSession();
  if (!session) return { error: "Sua sessão expirou. Entre novamente." };

  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return { error: "Paciente inválido." };

  const parsed = readPatientForm(formData);
  if (!parsed.success) {
    return { error: "Verifique os campos.", fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const values = patientValues(parsed.data);
  if (values.cpf) {
    const existing = await findPatientByCpf(values.cpf, patientId);
    if (existing) return cpfConflict(existing);
  }

  const [updated] = await db
    .update(patients)
    .set({ ...values, isActive: true, inactivatedAt: null })
    .where(eq(patients.id, patientId))
    .returning({ id: patients.id });
  if (!updated) return { error: "Paciente não encontrado." };

  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
  redirect(`/admin/patients/${patientId}`);
}

export interface InactivatePatientState {
  error?: string;
  inactivatedAt?: number;
}

/** Inativa o paciente e pausa o ciclo, expirando os links abertos. */
export async function inactivatePatientAction(
  _prev: InactivatePatientState,
  formData: FormData
): Promise<InactivatePatientState> {
  const session = await getSession();
  if (!session) return { error: "Sua sessão expirou. Entre novamente." };

  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return { error: "Paciente inválido." };

  try {
    await expireOpenInvites(patientId);
    await db
      .update(patients)
      .set({ isActive: false, inactivatedAt: new Date() })
      .where(eq(patients.id, patientId));
  } catch {
    return { error: "Não foi possível inativar o paciente." };
  }

  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
  return { inactivatedAt: Date.now() };
}

export interface PatientDetailsState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  savedAt?: number;
}

export interface PatientBranchState {
  error?: string;
  fieldErrors?: Record<string, string>;
  savedAt?: number;
}

export interface DeletePatientState {
  error?: string;
  deletedAt?: number;
}

/** Remove um paciente e seus convites/respostas associados. */
export async function deletePatientAction(
  _prev: DeletePatientState,
  formData: FormData
): Promise<DeletePatientState> {
  const session = await getSession();
  if (!session) return { error: "Sua sessão expirou. Entre novamente." };

  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return { error: "Paciente inválido." };

  try {
    await db.delete(patients).where(eq(patients.id, patientId));
    revalidatePath("/admin");
    return { deletedAt: Date.now() };
  } catch {
    return { error: "Não foi possível excluir o paciente." };
  }
}

/** Preenche/atualiza o CPF e a data de nascimento de um paciente já cadastrado. */
export async function updatePatientDetailsAction(
  _prev: PatientDetailsState,
  formData: FormData
): Promise<PatientDetailsState> {
  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return { error: "Paciente inválido." };

  const raw = {
    cpf: String(formData.get("cpf") ?? ""),
    birthDate: String(formData.get("birthDate") ?? ""),
  };

  const parsed = patientDetailsSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return { error: "Verifique os campos.", fieldErrors };
  }

  const cpf = parsed.data.cpf ? onlyDigits(parsed.data.cpf) : null;

  if (cpf) {
    const [existing] = await db
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.cpf, cpf), ne(patients.id, patientId)))
      .limit(1);
    if (existing) {
      return {
        error: "Já existe outro paciente com este CPF.",
        fieldErrors: { cpf: "CPF já cadastrado." },
      };
    }
  }

  await db
    .update(patients)
    .set({ cpf, birthDate: parsed.data.birthDate || null })
    .where(eq(patients.id, patientId));

  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
  return { ok: true, savedAt: Date.now() };
}

/** Atualiza o ramo atual do paciente e a vigência quando necessária. */
export async function updatePatientBranchAction(
  _prev: PatientBranchState,
  formData: FormData
): Promise<PatientBranchState> {
  const patientId = String(formData.get("patientId") ?? "");
  const branch = String(formData.get("branch") ?? "") as PatientBranch;
  const planStartDate = String(formData.get("planStartDate") ?? "");
  const planEndDate = String(formData.get("planEndDate") ?? "");

  if (!patientId) return { error: "Paciente inválido." };
  if (!['acompanhamento', 'novo', 'segmento'].includes(branch)) {
    return { error: "Ramo inválido." };
  }

  if (branch === "acompanhamento") {
    const fieldErrors: Record<string, string> = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(planStartDate)) {
      fieldErrors.planStartDate = "Informe o início da vigência.";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(planEndDate)) {
      fieldErrors.planEndDate = "Informe o fim da vigência.";
    } else if (planStartDate && planEndDate < planStartDate) {
      fieldErrors.planEndDate = "O fim deve ser igual ou posterior ao início.";
    }
    if (Object.keys(fieldErrors).length) {
      return { error: "Verifique a vigência.", fieldErrors };
    }
  }

  const [currentPatient] = await db
    .select({ branch: patients.branch })
    .from(patients)
    .where(eq(patients.id, patientId))
    .limit(1);
  if (!currentPatient) return { error: "Paciente não encontrado." };

  if (currentPatient.branch !== branch) {
    await expireOpenInvites(patientId);
  }

  await db
    .update(patients)
    .set({
      branch,
      planStartDate: branch === "acompanhamento" ? planStartDate : null,
      planEndDate: branch === "acompanhamento" ? planEndDate : null,
    })
    .where(eq(patients.id, patientId));

  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
  return { savedAt: Date.now() };
}

/** Gera (ou regenera) o link de pesquisa para um paciente. */
export async function generateLinkAction(formData: FormData) {
  const patientId = String(formData.get("patientId") ?? "");
  if (!patientId) return;
  const [patient] = await db
    .select({ isActive: patients.isActive })
    .from(patients)
    .where(eq(patients.id, patientId))
    .limit(1);
  if (!patient?.isActive) return;
  await createInviteForPatient(patientId);
  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
}

/** Marca o convite atual como enviado (envio manual via WhatsApp). */
export async function markSentAction(formData: FormData) {
  const inviteId = String(formData.get("inviteId") ?? "");
  const patientId = String(formData.get("patientId") ?? "");
  if (!inviteId) return;
  await markInviteSent(inviteId);
  revalidatePath(`/admin/patients/${patientId}`);
  revalidatePath("/admin");
}
