import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { patients } from "@/db/schema";
import { formatDateBR } from "@/lib/dates";
import { PatientForm } from "../../patient-form";

export const dynamic = "force-dynamic";

export default async function ReactivatePatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [patient] = await db
    .select()
    .from(patients)
    .where(eq(patients.id, id))
    .limit(1);

  if (!patient) notFound();
  if (patient.isActive) redirect(`/admin/patients/${id}`);

  return (
    <PatientForm
      mode="reactivate"
      patientId={patient.id}
      inactivatedLabel={patient.inactivatedAt ? formatDateBR(patient.inactivatedAt) : null}
      defaults={{
        name: patient.name,
        branch: patient.branch,
        cpf: patient.cpf,
        birthDate: patient.birthDate,
        planStartDate: patient.planStartDate,
        planEndDate: patient.planEndDate,
      }}
    />
  );
}
