import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useId } from "react";
import { playerSchema } from "../../../../packages/shared/src";
import { CreatableLookup } from "../components/creatable-lookup";
import { Field, Modal, ModalActions } from "../components/common";
import { ImageSelect } from "../components/image-select";
import { act, send } from "../lib";
export function PlayerEditor({
  player,
  departments,
  branches,
  onClose,
}: {
  player: any;
  departments: any[];
  branches: any[];
  onClose: () => void;
}) {
  const formId = useId();
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(playerSchema),
    defaultValues: {
      firstName: player?.firstName ?? "",
      lastName: player?.lastName ?? "",
      displayName: player?.displayName ?? "",
      departmentId: player?.departmentId ?? null,
      branchId: player?.branchId ?? null,
      notes: player?.notes ?? "",
      pictureId: player?.pictureId ?? null,
      archived: player?.archived ?? false,
    },
  });
  return (
    <Modal
      title={player ? "Edit player" : "Add player"}
      onClose={onClose}
      className="player-editor-modal"
      footer={
        <ModalActions
          onCancel={onClose}
          form={formId}
          submitLabel="Save player"
          busy={isSubmitting}
        />
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit(async (values) => {
          if (
            await act(
              () =>
                send(
                  player ? `/players/${player.id}` : "/players",
                  values,
                  player ? "PUT" : "POST",
                ),
              "Player saved",
            )
          )
            onClose();
        })}
      >
        <div className="form-grid">
          <Field label="First name">
            <input autoFocus {...register("firstName")} />
          </Field>
          <Field label="Last name">
            <input {...register("lastName")} />
          </Field>
        </div>
        <Field label="Display name">
          <input {...register("displayName")} />
        </Field>
        <CreatableLookup
          label="Department"
          endpoint="/departments"
          items={departments}
          value={watch("departmentId")}
          onChange={(id) => setValue("departmentId", id)}
        />
        <CreatableLookup
          label="Branch"
          endpoint="/branches"
          items={branches}
          value={watch("branchId")}
          onChange={(id) => setValue("branchId", id)}
        />
        <details className="setup-details">
          <summary>Photo and notes (optional)</summary>
          <ImageSelect
            value={watch("pictureId")}
            onChange={(id) => setValue("pictureId", id)}
          />
          <Field label="Notes">
            <textarea {...register("notes")} />
          </Field>
        </details>
        {!!Object.keys(errors).length && (
          <div role="alert" className="error-text">
            {Object.values(errors).map((e, i) => (
              <p key={i}>{String(e?.message)}</p>
            ))}
          </div>
        )}
      </form>
    </Modal>
  );
}
