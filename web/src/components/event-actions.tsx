"use client";

import { Pencil, Power } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteEventAction, toggleEventAction } from "@/lib/actions";
import { ConfirmDelete } from "./confirm-delete";
import { CopyEvent } from "./copy-event";
import { button } from "./ui";

export function EventActions({ id, name, active }: { id: string; name: string; active: boolean }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const toggle = active ? "Desactivar" : "Activar";

  return (
    <div className="flex flex-col items-end">
      <div className="inline-flex items-center divide-x divide-slate-200 rounded-md border border-slate-300 bg-white [&>a]:rounded-none [&>button]:rounded-none">
        <Link
          href={`/eventos/${id}/editar`}
          className={button("ghost", "sm")}
          aria-label={`Editar ${name}`}
          title="Editar"
        >
          <Pencil aria-hidden className="size-4" />
        </Link>
        <CopyEvent id={id} name={name} compact />
        <button
          type="button"
          onClick={() =>
            startTransition(async () => setError((await toggleEventAction(id, !active)).message))
          }
          disabled={pending}
          className={`${button("ghost", "sm")} ${active ? "text-green-700!" : "text-slate-400!"}`}
          aria-label={`${toggle} ${name}`}
          title={toggle}
        >
          <Power aria-hidden className="size-4" />
        </button>
        <ConfirmDelete
          title="Eliminar evento"
          label={`Eliminar ${name}`}
          action={deleteEventAction.bind(null, id)}
          warning={
            <>
              <p>
                ¿Eliminar el evento <strong>{name}</strong>?
              </p>
              <p className="mt-2 text-red-800">
                Se borrarán también todas sus sesiones y los registros de asistencia. Esta acción no
                se puede deshacer.
              </p>
            </>
          }
        />
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
