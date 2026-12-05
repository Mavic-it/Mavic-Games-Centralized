import {
  Archive,
  CheckCircle2,
  HardDrive,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import {
  Badge,
  Empty,
  ErrorBox,
  Loading,
  SearchBox,
} from "../components/common";
import { ConfirmationDialog } from "../components/confirmation-dialog";
import { Pagination, useTablePage } from "../components/pagination";
import { Button } from "../components/ui/button";
import { act, date, send, useData } from "../lib";
import { SettingsCard } from "./settings-ui";

export function BackupSettings() {
  const { data: backups, error, isLoading } = useData("/backups");
  const [search, setSearch] = useState(""),
    [busy, setBusy] = useState<string | null>(null);
  const [verified, setVerified] = useState<Record<string, boolean>>({}),
    [restore, setRestore] = useState<any>(null);
  const sorted = [...(backups ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const filtered = sorted.filter((b) =>
    `${b.name} ${date(b.createdAt)}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const paging = useTablePage<any>(filtered, search);
  return (
    <div className="settings-backup-layout">
      <SettingsCard
        icon={HardDrive}
        title="Keep a recovery copy"
        description="Save players, games, scores, media and preferences together."
      >
        <div className="settings-backup-summary">
          <div>
            <span>
              {sorted.length ? "Latest backup" : "Ready for your first backup"}
            </span>
            <strong>
              {sorted.length
                ? date(sorted[0].createdAt)
                : "Back up before your event"}
            </strong>
            <small>Backups are saved on this computer.</small>
          </div>
          <Button
            disabled={!!busy || isLoading || !!error}
            onClick={async () => {
              setBusy("create");
              if (await act(() => send("/backups", {}), "Backup created")) {
                setSearch("");
                paging.onPage(1);
              }
              setBusy(null);
            }}
          >
            <Plus size={16} />
            {busy === "create" ? "Creating backup…" : "Create backup"}
          </Button>
        </div>
        <div className="settings-backup-guide">
          <ShieldCheck size={18} />
          <p>
            Check a backup before restoring it. GameHub creates a recovery
            backup before replacing your current records.
          </p>
        </div>
      </SettingsCard>
      <section className="panel settings-backup-history">
        <div className="settings-section-intro">
          <div>
            <h2>
              Backup history <span>{sorted.length}</span>
            </h2>
            <p>Choose a saved copy to check or restore.</p>
          </div>
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search backups"
          />
        </div>
        {isLoading ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : !filtered.length ? (
          <Empty
            title={search ? "No matching backups" : "No backups yet"}
            text={
              search
                ? "Try another date or backup name."
                : "Create a backup to keep a recovery copy of your event."
            }
          />
        ) : (
          <div className="settings-backup-list">
            {paging.items.map((b) => (
              <article className="settings-backup-entry" key={b.name}>
                <span className="settings-backup-icon">
                  <Archive size={21} />
                </span>
                <div className="settings-backup-info">
                  <strong>{date(b.createdAt)}</strong>
                  <small>
                    {new Date(b.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {b.mediaCount} media{" "}
                    {b.mediaCount === 1 ? "file" : "files"}
                  </small>
                  <details>
                    <summary>Backup file name</summary>
                    <code>{b.name}</code>
                  </details>
                </div>
                <div className="settings-backup-actions">
                  {verified[b.name] && (
                    <Badge tone="mint">
                      <CheckCircle2 size={12} />
                      Verified
                    </Badge>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!!busy}
                    onClick={async () => {
                      setBusy(b.name);
                      if (
                        await act(
                          () => send(`/backups/${b.name}/validate`, {}),
                          "Backup is valid",
                        )
                      )
                        setVerified((v) => ({ ...v, [b.name]: true }));
                      setBusy(null);
                    }}
                  >
                    {busy === b.name ? "Checking…" : "Check backup"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!!busy}
                    onClick={() => setRestore(b)}
                  >
                    Restore
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!isLoading && !error && (
          <Pagination {...paging} label="Backup history" />
        )}
      </section>
      {restore && (
        <ConfirmationDialog
          title="Restore backup?"
          description={`Restore the backup from ${date(restore.createdAt)} at ${new Date(restore.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}? This replaces current records. A recovery backup is created first.`}
          confirmLabel="Restore backup"
          destructive
          requiredPhrase="RESTORE GAMEHUB"
          onClose={() => setRestore(null)}
          onConfirm={() =>
            act(
              () =>
                send(`/backups/${restore.name}/restore`, {
                  confirmation: "RESTORE GAMEHUB",
                }),
              "Backup restored",
            )
          }
        />
      )}
    </div>
  );
}
