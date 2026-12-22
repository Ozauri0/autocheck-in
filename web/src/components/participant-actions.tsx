"use client";

import { Pencil } from "lucide-react";
import { useActionState, useState } from "react";
import { deleteParticipantAction, saveParticipantAction } from "@/lib/actions";
import type { FormState } from "@/lib/forms";
import type { CheckinRow } from "@/lib/types";
import { ConfirmDelete } from "./confirm-delete";
import { Modal } from "./modal";
import { Alert, button, Field, fieldProps } from "./ui";

export function ParticipantActions({ checkin }: { checkin: CheckinRow }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const who = checkin.attendee.name || checkin.raw;

  return (
    <div className="flex justify-end gap-1">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={button("ghost", "sm")}
        aria-label={`Editar ${who}`}
        title="Editar participante"
      >
        <Pencil aria-hidden className="size-4" />
      </button>
      <ConfirmDelete
        title="Eliminar participante"
        label={`Eliminar ${who}`}
        action={() => deleteParticipantAction(checkin.id, all)}
        warning={
          <div className="space-y-3">
            <p>
              ¿Eliminar el registro de <strong>{who}</strong>? No se puede deshacer.
            </p>
            <fieldset className="space-y-1">
              <legend className="sr-only">Alcance</legend>
              <label className="flex items-center gap-2">
                <input type="radio" checked={!all} onChange={() => setAll(false)} />
                {checkin.duplicate
                  ? "Solo este registro duplicado"
                  : `Solo de la sesión «${checkin.sessionName}»`}
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={all} onChange={() => setAll(true)} />
                De todo el evento (todas sus sesiones)
              </label>
            </fieldset>
          </div>
        }
      />
      {open && (
        <Modal title="Editar participante" onClose={() => setOpen(false)}>
          <EditForm checkin={checkin} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </div>
  );
}

function EditForm({ checkin, onDone }: { checkin: CheckinRow; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, form) => {
    const result = await saveParticipantAction(prev, form);
    if (result.ok) onDone();
    return result;
  }, {});
  const { errors = {}, values } = state;
  const { name, rut, email } = checkin.attendee;

  return (
    <form action={action} noValidate className="space-y-4 text-sm">
      <input type="hidden" name="id" value={checkin.id} />
      {state.message && <Alert>{state.message}</Alert>}
      <p>El cambio se aplica a todos los registros de esta persona en el evento.</p>
      <Field label="Nombre *" name="name" error={errors.name}>
        <input {...fieldProps("name", errors.name)} required defaultValue={values?.name ?? name} />
      </Field>
      <Field label="RUT" name="rut">
        <input {...fieldProps("rut")} defaultValue={values?.rut ?? rut} />
      </Field>
      <Field label="Email" name="email">
        <input {...fieldProps("email")} defaultValue={values?.email ?? email} />
      </Field>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className={button("secondary")}>
          Cancelar
        </button>
        <button type="submit" disabled={pending} className={button()}>
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}
