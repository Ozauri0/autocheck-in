"use client";

import { useState } from "react";
import { deleteParticipantsAction } from "@/lib/actions";
import { formatTimestamp } from "@/lib/dates";
import type { BulkSelection, CheckinRow } from "@/lib/types";
import { ConfirmDelete } from "./confirm-delete";
import { ParticipantActions } from "./participant-actions";
import { Badge, card, td, th, thead } from "./ui";

const link = "font-medium text-accent-strong underline";
/** Columnas que en pantallas angostas pasan a la celda del asistente. */
const wide = "max-md:hidden";

export function AttendeesTable({
  eventId,
  items,
  total,
  sessionId,
  q,
  canEdit,
}: {
  eventId: string;
  items: CheckinRow[];
  total: number;
  sessionId: string;
  q: string;
  canEdit: boolean;
}) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  // Todos los que cumplen el filtro, también los de otras páginas.
  const [everything, setEverything] = useState(false);

  // Tras borrar, la lista cambia: solo cuenta lo que sigue a la vista.
  const selected = items.filter((c) => everything || picked.has(c.id)).map((c) => c.id);
  const pageSelected = selected.length === items.length;
  const count = everything ? total : selected.length;

  function clear() {
    setPicked(new Set());
    setEverything(false);
  }

  function toggle(id: string) {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setEverything(false);
    setPicked(next);
  }

  function togglePage() {
    if (pageSelected) clear();
    else setPicked(new Set(items.map((c) => c.id)));
  }

  async function remove() {
    const selection: BulkSelection = everything
      ? { all: true, sessionId, q }
      : { ids: selected };
    const result = await deleteParticipantsAction(eventId, selection);
    if (result.ok) clear();
    return result;
  }

  const checkbox = "size-5 accent-accent-strong";

  return (
    <div className="space-y-3">
      {canEdit && (
        <div className={`${card} flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 text-sm`}>
          <label className="flex items-center gap-2 py-1">
            <input
              type="checkbox"
              className={checkbox}
              checked={pageSelected}
              ref={(el) => {
                if (el) el.indeterminate = !pageSelected && selected.length > 0;
              }}
              onChange={togglePage}
            />
            {count
              ? `${count} ${count === 1 ? "seleccionado" : "seleccionados"}`
              : "Seleccionar todos"}
          </label>
          {pageSelected && !everything && total > items.length && (
            <button type="button" onClick={() => setEverything(true)} className={link}>
              Seleccionar los {total}
            </button>
          )}
          {count > 0 && (
            <>
              <button type="button" onClick={clear} className={link}>
                Quitar selección
              </button>
              <div className="ml-auto">
                <ConfirmDelete
                  title="Eliminar participantes"
                  label="Eliminar seleccionados"
                  showLabel
                  action={remove}
                  warning={
                    <p>
                      Se eliminarán <strong>{count}</strong>{" "}
                      {count === 1 ? "registro" : "registros"} de asistencia, junto con sus
                      duplicados. No se puede deshacer.
                    </p>
                  }
                />
              </div>
            </>
          )}
        </div>
      )}

      <div className={`${card} overflow-hidden`}>
        <table className="w-full text-sm">
          <caption className="sr-only">Registros de asistencia</caption>
          <thead className={thead}>
            <tr>
              {canEdit && (
                <th className="w-10 pl-4">
                  <span className="sr-only">Selección</span>
                </th>
              )}
              <th className={th}>Asistente</th>
              <th className={`${th} ${wide}`}>Sesión</th>
              <th className={`${th} ${wide}`}>Fecha y hora</th>
              <th className={`${th} ${wide}`}>Estado</th>
              {canEdit && <th className={`${th} text-right!`}>Acciones</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((c) => {
              const who = c.attendee.name || c.raw;
              const device = c.deviceName || c.deviceId;
              const status = c.duplicate ? (
                <Badge tone="amber">Duplicado</Badge>
              ) : (
                <Badge tone="green">Válido</Badge>
              );
              return (
                <tr key={c.id} className={selected.includes(c.id) ? "bg-sky-50" : undefined}>
                  {canEdit && (
                    <td className="w-10 pt-3 pl-4 align-top">
                      <input
                        type="checkbox"
                        className={checkbox}
                        checked={selected.includes(c.id)}
                        onChange={() => toggle(c.id)}
                        aria-label={`Seleccionar ${who}`}
                      />
                    </td>
                  )}
                  <td className={`${td} wrap-anywhere`}>
                    <p className="font-medium text-navy">{who}</p>
                    <p className="text-xs text-slate-500">
                      {[c.attendee.rut, c.attendee.email].filter(Boolean).join(" · ")}
                    </p>
                    <div className="mt-1 space-y-1 text-xs text-slate-600 md:hidden">
                      <p>
                        {c.sessionName} · {formatTimestamp(c.scannedAt)}
                      </p>
                      {status}
                    </div>
                  </td>
                  <td className={`${td} ${wide}`}>
                    {c.sessionName || "—"}
                    {device && <p className="text-xs text-slate-500">{device}</p>}
                  </td>
                  <td className={`${td} ${wide} whitespace-nowrap tabular-nums`}>
                    {formatTimestamp(c.scannedAt)}
                  </td>
                  <td className={`${td} ${wide}`}>{status}</td>
                  {canEdit && (
                    <td className={`${td} w-px whitespace-nowrap`}>
                      <ParticipantActions checkin={c} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
