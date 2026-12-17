"use client";

import { useActionState, useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

import { type DeviceActionState, deviceAction } from "./actions";

export type DeviceRow = {
  id: string;
  ownerName: string;
  label: string;
  status: string;
};

function Manage({ device }: { device: DeviceRow }) {
  const [state, action, pending] = useActionState<DeviceActionState, FormData>(
    deviceAction,
    { status: "idle" },
  );
  const blocked = device.status !== "active";
  const hidden = (op: string) => (
    <>
      <input type="hidden" name="device_id" value={device.id} />
      <input type="hidden" name="op" value={op} />
    </>
  );

  if (state.status === "done") {
    return (
      <div className="space-y-4 px-6 py-5">
        <p className="text-[14.5px]">{state.message}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 px-6 py-5">
      {state.status === "error" ? <Alert>{state.message}</Alert> : null}
      {blocked ? (
        <div className="space-y-2">
          <p className="text-[14px] text-muted">
            Cet appareil est bloqué. Réactivez-le seulement s&apos;il est
            retrouvé et de nouveau entre les mains de {device.ownerName}.
          </p>
          <form action={action}>
            {hidden("reactivate")}
            <Button type="submit" size="sm" disabled={pending}>
              Réactiver l&apos;appareil
            </Button>
          </form>
        </div>
      ) : (
        <form action={action} className="space-y-4">
          {hidden("revoke")}
          <fieldset className="space-y-2">
            <legend className="text-[13px] font-semibold">Pourquoi ?</legend>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                type="radio"
                name="reason"
                value="lost"
                defaultChecked
                className="mt-1"
              />
              <span>Perdu ou volé</span>
            </label>
            <label className="flex items-start gap-2 text-[14px]">
              <input
                type="radio"
                name="reason"
                value="revoked"
                className="mt-1"
              />
              <span>Retiré (départ de la personne, téléphone remplacé)</span>
            </label>
          </fieldset>
          <label className="flex items-start gap-2 text-[14px]">
            <input
              type="checkbox"
              name="close_sessions"
              defaultChecked
              className="mt-1"
            />
            <span>
              Fermer aussi toutes les sessions de {device.ownerName} (Web OS et
              app). Elle devra se reconnecter sur son nouvel appareil.
            </span>
          </label>
          <p className="rounded-lg bg-warning-bg px-3 py-2 text-[13px] text-[#8a5a00]">
            À sa prochaine connexion, le téléphone efface toutes les données du
            compte qu&apos;il garde, y compris les saisies pas encore envoyées.
          </p>
          <Button type="submit" variant="danger" size="sm" disabled={pending}>
            Bloquer cet appareil
          </Button>
        </form>
      )}
      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-[13px] font-semibold">Sessions</p>
        <p className="text-[13px] text-muted">
          Déconnecte {device.ownerName} de tous ses appareils, sans bloquer
          celui-ci (mot de passe compromis, départ).
        </p>
        <form action={action}>
          {hidden("close_sessions")}
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            disabled={pending}
          >
            Fermer toutes les sessions
          </Button>
        </form>
      </div>
    </div>
  );
}

export function ManageDeviceDialog({ device }: { device: DeviceRow }) {
  const [open, setOpen] = useState(false);
  const [round, setRound] = useState(0);
  const close = () => {
    setOpen(false);
    setRound((r) => r + 1);
  };
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Gérer
      </Button>
      <Modal
        open={open}
        onClose={close}
        title={device.label}
        description={device.ownerName}
      >
        <Manage key={round} device={device} />
      </Modal>
    </>
  );
}
