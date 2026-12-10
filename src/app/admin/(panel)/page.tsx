import Link from "next/link";
import { and, count, desc, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { patients, invites, responses, forms } from "@/db/schema";
import { formatDateBR } from "@/lib/dates";
import { buildSurveyUrl } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserPlus, AlertTriangle } from "lucide-react";
import { PatientActionsMenu } from "./patients/patient-actions-menu";
import { CopyProfileLinkButton } from "./copy-profile-link-button";
import { PatientSearchControls } from "./patient-search-controls";
import { PatientRow } from "./patient-row";
import {
  PATIENT_BRANCHES,
  PATIENT_BRANCH_LABEL,
  type PatientBranch,
} from "@/lib/patient-branches";

export const dynamic = "force-dynamic";
const PATIENTS_PER_PAGE = 10;

type PatientRow = {
  id: string;
  name: string;
  phone: string | null;
  branch: PatientBranch;
  createdAt: Date;
  latestInviteStatus: string | null;
  lastResponseAt: Date | null;
  latestResponseId: string | null;
  responseCount: number;
  unseenCount: number;
  needsResend: boolean;
  activeInvite: { id: string; status: "pending" | "sent"; dueAt: Date } | null;
  surveyUrl: string | null;
  isActive: boolean;
};

async function getDashboardData(
  requestedPage: number,
  branchFilter: PatientBranch | null,
  searchQuery: string
) {
  const now = new Date();
  const patientFilter = and(
    branchFilter ? eq(patients.branch, branchFilter) : undefined,
    searchQuery ? ilike(patients.name, `%${escapeLike(searchQuery)}%`) : undefined
  );

  const patientCountQuery = db.select({ total: count() }).from(patients);
  if (patientFilter) patientCountQuery.where(patientFilter);

  const [patientCountResult, allInvites, allResponses, activeForms] =
    await Promise.all([
      patientCountQuery,
      db.select().from(invites).orderBy(desc(invites.createdAt)),
      db.select().from(responses),
      db.select().from(forms).where(eq(forms.isActive, true)),
    ]);

  const totalPatients = patientCountResult[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalPatients / PATIENTS_PER_PAGE));
  const currentPage = Math.min(Math.max(requestedPage, 1), totalPages);
  const patientQuery = db
    .select()
    .from(patients)
    .orderBy(desc(patients.createdAt));
  if (patientFilter) patientQuery.where(patientFilter);
  const allPatients = await patientQuery
    .limit(PATIENTS_PER_PAGE)
    .offset((currentPage - 1) * PATIENTS_PER_PAGE);

  const latestInviteByPatientBranch = new Map<
    string,
    (typeof allInvites)[number]
  >();
  for (const inv of allInvites) {
    // allInvites já vem ordenado desc por createdAt
    const key = `${inv.patientId}:${inv.branch}`;
    if (!latestInviteByPatientBranch.has(key)) {
      latestInviteByPatientBranch.set(key, inv);
    }
  }

  const respCount = new Map<string, number>();
  const unseenCount = new Map<string, number>();
  const lastResponseAt = new Map<string, Date>();
  const latestResponseId = new Map<string, string>();
  for (const r of allResponses) {
    respCount.set(r.patientId, (respCount.get(r.patientId) ?? 0) + 1);
    const submittedAt = new Date(r.submittedAt);
    const previous = lastResponseAt.get(r.patientId);
    if (!previous || submittedAt > previous) {
      lastResponseAt.set(r.patientId, submittedAt);
      latestResponseId.set(r.patientId, r.id);
    }
    if (!r.seen) {
      unseenCount.set(r.patientId, (unseenCount.get(r.patientId) ?? 0) + 1);
    }
  }

  const rows: PatientRow[] = allPatients.map((p) => {
    const inv = latestInviteByPatientBranch.get(`${p.id}:${p.branch}`) ?? null;
    const needsResend =
      p.isActive &&
      !!inv &&
      inv.status === "completed" &&
      inv.dueAt !== null &&
      new Date(inv.dueAt) <= now;

    const activeInvite =
      inv && (inv.status === "pending" || inv.status === "sent")
        ? { id: inv.id, status: inv.status, dueAt: new Date(inv.dueAt) }
        : null;

    const surveyUrl = inv && activeInvite ? buildSurveyUrl(inv.token) : null;

    return {
      id: p.id,
      name: p.name,
      phone: p.phone,
      branch: p.branch,
      createdAt: p.createdAt,
      latestInviteStatus: inv?.status ?? null,
      lastResponseAt: lastResponseAt.get(p.id) ?? null,
      latestResponseId: latestResponseId.get(p.id) ?? null,
      responseCount: respCount.get(p.id) ?? 0,
      unseenCount: unseenCount.get(p.id) ?? 0,
      needsResend,
      activeInvite,
      surveyUrl,
      isActive: p.isActive,
    };
  });

  return {
    rows,
    totalPatients,
    totalPages,
    currentPage,
    missingFormBranches: (["acompanhamento", "novo", "segmento"] as const).filter(
      (branch) => !activeForms.some((form) => form.branch === branch)
    ),
    totalUnseen: allResponses.filter((r) => !r.seen).length,
    needsResendCount: rows.filter((r) => r.needsResend).length,
  };
}

function StatusBadge({ row }: { row: PatientRow }) {
  if (!row.isActive) {
    return <Badge variant="outline" className="border-dashed text-muted-foreground">Inativo</Badge>;
  }
  if (row.needsResend) {
    return <Badge variant="warning">Reenvio pendente</Badge>;
  }
  switch (row.latestInviteStatus) {
    case null:
      return <Badge variant="outline">Sem link</Badge>;
    case "pending":
      return <Badge variant="secondary">Link gerado</Badge>;
    case "sent":
      return <Badge variant="default">Aguardando resposta</Badge>;
    case "completed":
      return <Badge variant="success">Respondido</Badge>;
    default:
      return <Badge variant="outline">—</Badge>;
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string | string[];
    branch?: string | string[];
    q?: string | string[];
    novo?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const parsedPage = Number.parseInt(rawPage ?? "1", 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const rawBranch = Array.isArray(params.branch)
    ? params.branch[0]
    : params.branch;
  const branchFilter = PATIENT_BRANCHES.includes(rawBranch as PatientBranch)
    ? (rawBranch as PatientBranch)
    : null;
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const searchQuery = (rawSearch ?? "").trim().slice(0, 120);
  const highlightedId = Array.isArray(params.novo) ? params.novo[0] : params.novo;
  const {
    rows,
    totalPatients,
    totalPages,
    currentPage,
    missingFormBranches,
    totalUnseen,
    needsResendCount,
  } = await getDashboardData(requestedPage, branchFilter, searchQuery);

  const pageHref = (page: number, branch = branchFilter) =>
    `/admin?page=${page}${branch ? `&branch=${branch}` : ""}${
      searchQuery ? `&q=${encodeURIComponent(searchQuery)}` : ""
    }`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Painel</h1>
          <p className="text-muted-foreground">
            {totalPatients} paciente(s) cadastrado(s).
          </p>
        </div>
        <Button asChild>
          <Link href="/admin/patients/new">
            <UserPlus className="h-4 w-4" />
            Novo paciente
          </Link>
        </Button>
      </div>

      {missingFormBranches.length > 0 && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-center gap-3 py-4 text-amber-800">
            <AlertTriangle className="h-5 w-5" />
            <span>
              Falta um formulário ativo para: {" "}
              <Link href="/admin/forms" className="font-medium underline">
                {missingFormBranches
                  .map((branch) => PATIENT_BRANCH_LABEL[branch])
                  .join(", ")}
              </Link>{" "}
              . Ative-o antes de gerar links.
            </span>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pacientes</CardDescription>
            <CardTitle className="text-3xl">{totalPatients}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Respostas novas</CardDescription>
            <CardTitle className="text-3xl">{totalUnseen}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Reenvios pendentes</CardDescription>
            <CardTitle className="text-3xl">{needsResendCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pacientes</CardTitle>
          <PatientSearchControls
            initialQuery={searchQuery}
            initialBranch={branchFilter}
          />
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              {searchQuery || branchFilter
                ? "Nenhum paciente encontrado para os filtros selecionados."
                : "Nenhum paciente ainda. Comece cadastrando um."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Paciente</TableHead>
                  <TableHead>Ramo</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Última resposta</TableHead>
                  <TableHead className="text-center">Respostas</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <PatientRow key={row.id} href={`/admin/patients/${row.id}`} index={index} highlighted={row.id === highlightedId} inactive={!row.isActive}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        <CopyProfileLinkButton
                          patientId={row.id}
                          latestResponseId={row.latestResponseId}
                        />
                        <Link
                          href={`/admin/patients/${row.id}`}
                          className="underline-offset-4 transition-colors hover:text-primary hover:underline"
                        >
                          {row.name}
                        </Link>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {PATIENT_BRANCH_LABEL[row.branch]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge row={row} />
                    </TableCell>
                    <TableCell>{formatDateBR(row.lastResponseAt)}</TableCell>
                    <TableCell className="text-center">
                      {row.responseCount}
                      {row.unseenCount > 0 && (
                        <Badge variant="destructive" className="ml-2">
                          {row.unseenCount} nova(s)
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <PatientActionsMenu
                          patientId={row.id}
                          patientName={row.name}
                          activeInvite={row.activeInvite}
                          lastInviteCompleted={row.latestInviteStatus === "completed"}
                          surveyUrl={row.surveyUrl}
                          isActive={row.isActive}
                        />
                      </div>
                    </TableCell>
                  </PatientRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {totalPatients > PATIENTS_PER_PAGE && (
          <div className="flex flex-col gap-3 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Página {currentPage} de {totalPages}
            </p>
            <div className="flex items-center gap-1">
              {currentPage > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={pageHref(currentPage - 1)}>Anterior</Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Anterior
                </Button>
              )}
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (page) => (
                  <Button
                    key={page}
                    asChild={page !== currentPage}
                    variant={page === currentPage ? "default" : "outline"}
                    size="sm"
                    disabled={page === currentPage}
                  >
                    {page === currentPage ? <span>{page}</span> : <Link href={pageHref(page)}>{page}</Link>}
                  </Button>
                )
              )}
              {currentPage < totalPages ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={pageHref(currentPage + 1)}>Próxima</Link>
                </Button>
              ) : (
                <Button variant="outline" size="sm" disabled>
                  Próxima
                </Button>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
