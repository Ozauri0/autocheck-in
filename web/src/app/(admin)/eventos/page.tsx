import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EventActions } from "@/components/event-actions";
import { Alert, Badge, button, card, EmptyState, td, th, thead } from "@/components/ui";
import { api } from "@/lib/api";
import { formatDate, formatDateTime, formatTime } from "@/lib/dates";
import { load } from "@/lib/load";
import { requireUser } from "@/lib/roles";

/** Un evento de un día ocupa fecha y horario; uno de varios, inicio y término. */
function Dates({ start, end }: { start: string; end: string }) {
  const oneDay = formatDate(start) === formatDate(end);
  return (
    <>
      {oneDay ? formatDate(start) : formatDateTime(start)}
      <br />
      <span className="text-slate-500">
        {oneDay ? `${formatTime(start)} – ${formatTime(end)}` : formatDateTime(end)}
      </span>
    </>
  );
}

export const metadata: Metadata = { title: "Eventos" };

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ inactivos?: string }>;
}) {
  const isAdmin = (await requireUser()) === "admin";
  const showInactive = (await searchParams).inactivos !== "0";
  const { data: events, error } = await load(() => api.listEvents(showInactive));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-navy">{isAdmin ? "Eventos" : "Mis eventos"}</h1>
        <div className={isAdmin ? "flex flex-wrap items-center gap-3" : "hidden"}>
          <Link
            href={showInactive ? "/eventos?inactivos=0" : "/eventos"}
            role="switch"
            aria-checked={showInactive}
            className="inline-flex items-center gap-2 text-sm"
          >
            <span
              aria-hidden
              className={`flex h-5 w-9 rounded-full p-0.5 ${showInactive ? "justify-end bg-accent-strong" : "bg-slate-400"}`}
            >
              <span className="size-4 rounded-full bg-white" />
            </span>
            Mostrar inactivos
          </Link>
          <Link href="/eventos/nuevo" className={button()}>
            <Plus aria-hidden className="size-4" />
            Nuevo evento
          </Link>
        </div>
      </div>

      {error !== undefined ? (
        <Alert>
          {error}{" "}
          <Link href={showInactive ? "/eventos" : "/eventos?inactivos=0"} className="underline">
            Reintentar
          </Link>
        </Alert>
      ) : events.length === 0 && !isAdmin ? (
        <EmptyState title="No tiene eventos asignados">
          Pida a un administrador que le asigne uno.
        </EmptyState>
      ) : events.length === 0 ? (
        <EmptyState title={showInactive ? "Aún no hay eventos" : "No hay eventos activos"}>
          <Link href="/eventos/nuevo" className="text-accent-strong underline">
            Crear un evento
          </Link>
        </EmptyState>
      ) : (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm">
            <caption className="sr-only">Listado de eventos</caption>
            <thead className={thead}>
              <tr>
                <th className={th}>Nombre</th>
                <th className={th}>Fecha</th>
                <th className={th}>Estado</th>
                <th className={`${th} text-right`}>Sesiones</th>
                <th className={`${th} text-right`}>Check-ins</th>
                {isAdmin && <th className={`${th} text-right!`}>Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((e) => (
                <tr key={e.id}>
                  <td className={`${td} min-w-56`}>
                    <Link
                      href={`/eventos/${e.id}`}
                      className="font-medium text-accent-strong hover:underline"
                    >
                      {e.name}
                    </Link>
                    {e.location && <p className="mt-0.5 text-xs text-slate-500">{e.location}</p>}
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    <Dates start={e.startDate} end={e.endDate} />
                  </td>
                  <td className={td}>
                    <Badge tone={e.active ? "green" : "gray"}>
                      {e.active ? "Activo" : "Inactivo"}
                    </Badge>
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{e.sessionCount}</td>
                  <td className={`${td} text-right tabular-nums`}>{e.checkinCount}</td>
                  {isAdmin && (
                    <td className={`${td} whitespace-nowrap`}>
                      <EventActions id={e.id} name={e.name} active={e.active} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
