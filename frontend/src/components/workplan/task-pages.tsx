import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/app-shell";
import { getApi } from "@/lib/api/client";

import { TaskForm } from "./task-form";

function dakarToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());
}

/** « Confier une tâche » : page entière, à qui l'utilisateur peut confier (règle du lot 31). */
export async function NewTaskContent({ base }: { base: string }) {
  const api = await getApi();
  const { data } = await api.GET("/api/v1/agronomy/tasks/context/");
  if (!data?.can_manage) redirect(base);
  const today = dakarToday();
  const people = data.team.filter((t) => t.assignable).map((t) => t.person);
  return (
    <>
      <PageHeader
        back={{ href: base, label: "Programme" }}
        title="Confier une tâche"
        description={
          data.is_console
            ? "À n'importe quel agronome de l'équipe. Il la retrouve dans son calendrier, avec des rappels."
            : "Aux agronomes que vous encadrez. Les tâches des agronomes principaux sont confiées par la console."
        }
      />
      {people.length ? (
        <TaskForm team={people} base={base} defaultStart={today < "2027-01-02" ? "2027-01-04" : today} />
      ) : (
        <p className="rounded-2xl bg-canvas p-6 text-[14px] text-muted shadow-card">
          Aucun agronome à qui confier une tâche pour l&apos;instant : vous encadrez les agronomes simples de
          l&apos;équipe, et il n&apos;y en a pas encore.
        </p>
      )}
    </>
  );
}

export async function EditTaskContent({ base, id }: { base: string; id: string }) {
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const api = await getApi();
  const [{ data: context }, { data: task }] = await Promise.all([
    api.GET("/api/v1/agronomy/tasks/context/"),
    api.GET("/api/v1/agronomy/tasks/{id}/", { params: { path: { id } } }),
  ]);
  if (!task) notFound();
  const allowed = context?.team.find((t) => t.person.id === task.assignee.id)?.assignable;
  if (!context || !allowed) redirect(`${base}/${id}`);
  return (
    <>
      <PageHeader back={{ href: `${base}/${id}`, label: "Retour à la tâche" }} title="Modifier la tâche" />
      <TaskForm
        task={task}
        base={base}
        team={context.team.filter((t) => t.assignable).map((t) => t.person)}
        defaultStart={task.start_on}
      />
    </>
  );
}
