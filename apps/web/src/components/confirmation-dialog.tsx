import { Archive, Trash2 } from "lucide-react";
import { useState } from "react";
import { Field, Modal } from "./common";
import { Button } from "./ui/button";
export function ConfirmationDialog({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
  destructive = false,
  requiredPhrase,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<boolean>;
  onClose: () => void;
  destructive?: boolean;
  requiredPhrase?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [phrase, setPhrase] = useState("");
  const Icon = destructive ? Trash2 : Archive;
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
      className="confirmation-modal"
      footer={
        <div className="modal-actions">
          <Button
            type="button"
            disabled={busy}
            variant="outline"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy || (!!requiredPhrase && phrase !== requiredPhrase)}
            variant={destructive ? "destructive" : "default"}
            onClick={async () => {
              setBusy(true);
              try {
                if (await onConfirm()) onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Saving…" : confirmLabel}
          </Button>
        </div>
      }
    >
      <div className={`confirmation-symbol ${destructive ? "danger" : ""}`}>
        <Icon size={26} />
      </div>
      <p className="confirmation-description">{description}</p>
      {requiredPhrase && (
        <Field label={`Type ${requiredPhrase} to confirm`}>
          <input
            autoComplete="off"
            spellCheck={false}
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            disabled={busy}
          />
        </Field>
      )}
    </Modal>
  );
}
